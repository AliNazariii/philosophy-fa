// Extract the educational data only. No upstream JavaScript is executed or shipped.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = 'https://noesisphilosophy.org/';
const project = fileURLToPath(new URL('../', import.meta.url));
const cache = process.env.NOESIS_CACHE;
const output = resolve(project, 'data/source.json');

async function source(name) {
  if (cache) return readFile(resolve(cache, name), 'utf8');
  const response = await fetch(new URL(name, base), { signal: AbortSignal.timeout(40000) });
  if (!response.ok) throw new Error(`Failed to fetch ${name}: ${response.status}`);
  return response.text();
}

// The publisher stores lessons in JavaScript object literals, plus a shorthand
// g("term-id") in the map. This parser accepts only data and that shorthand.
function literal(file, marker) {
  const at = file.indexOf(marker);
  if (at < 0) throw new Error('Missing data object: ' + marker);
  let pos = file.indexOf('{', at + marker.length);
  const tokens = /\s+|\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|[a-zA-Z_$][\w$]*|-?\d+(?:\.\d+)?|[{}\[\]():,]/y;
  function next() {
    while (pos < file.length) {
      tokens.lastIndex = pos;
      const token = tokens.exec(file)?.[0];
      if (!token) throw new Error(marker + ': unexpected input at ' + file.slice(pos, pos + 45));
      pos += token.length;
      if (!/^\s|^\/\*|^\/\//.test(token)) return token;
    }
    throw new Error(marker + ': unexpected end');
  }
  function string(s) {
    if (s[0] === '"') return JSON.parse(s.replace(/\\'/g, "'"));
    return s.slice(1, -1).replace(/\\(['"\\nrt])/g, (_, key) => ({n:'\n',r:'\r',t:'\t'})[key] ?? key);
  }
  function expect(x) { if (next() !== x) throw new Error(marker + ': expected ' + x); }
  function parse(tok) {
    if (tok === '{' || tok === '[') {
      const object = tok === '{';
      const end = object ? '}' : ']';
      const out = object ? Object.create(null) : [];
      let first = next();
      while (first !== end) {
        if (object) {
          const key = /^["']/.test(first) ? string(first) : first;
          expect(':'); out[key] = parse(next());
        } else out.push(parse(first));
        const separator = next();
        if (separator === end) break;
        if (separator !== ',') throw new Error(marker + ': expected comma near ' + file.slice(pos-25,pos+30));
        first = next();
      }
      return out;
    }
    if (/^["']/.test(tok)) return string(tok);
    if (tok === 'g') { expect('('); const term = string(next()); expect(')'); return {term}; }
    if (tok === 'true' || tok === 'false') return tok === 'true';
    if (tok === 'null') return null;
    if (/^-?\d/.test(tok)) return Number(tok);
    throw new Error('Unexpected expression: ' + tok);
  }
  return parse(next());
}

const fileMap = {
  site: ['site-data.js','const SITE ='],
  conceptQuestions: ['concept-quizzes.js','window.CONCEPT_QUIZZES ='],
  sectionQuestions: ['section-quizzes.js','window.SECTION_QUIZZES ='],
  themeQuestions: ['quizzes-data.js','const THEMED_QUIZZES ='],
  details: ['text-details.js','window.TEXT_DETAILS ='],
  tree: ['graph.js','var TREE ='],
};
const extracted = Object.fromEntries(await Promise.all(Object.entries(fileMap).map(async ([key,[name,marker]]) =>
  [key,literal(await source(name),marker)])));
const { site, conceptQuestions, sectionQuestions, themeQuestions, details, tree } = extracted;

const slug = text => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const unique = values => [...new Set(values)];
const list = v => v == null ? [] : Array.isArray(v) ? v : [v];
function firstSentence(text) {
  // Periods in names such as A. J. Ayer are not sentence boundaries.
  const masked = text.replace(/\b(?:[A-Z]\.\s+){2,}(?=[A-Z][a-z])/g, initials => initials.replaceAll('.', '·'));
  const sentence = masked.match(/^.*?[.!?](?=\s|$)/s)?.[0];
  return sentence ? text.slice(0, sentence.length) : text;
}
const branchTags = new Map(site.categories.map(name => [name.toLowerCase(), slug(name)]));
branchTags.set('ethics', slug('Ethics & Meta-Ethics'));
const blocksFor = (type, values) => list(values).filter(Boolean).map(text => ({type,text}));
function section(title, values, type = 'paragraph') {
  const blocks = blocksFor(type,values);
  return blocks.length ? [{type:'heading',text:title}, ...blocks] : [];
}

const branches = site.curriculum.map(b => ({
  id: slug(b.branch), title: b.branch, summary: b.intro,
  quizId: 'branch:' + slug(b.branch),
  units: b.units.map(u => {
    const id = slug(b.branch) + '__' + slug(u.title);
    if (!sectionQuestions[id]) throw new Error('Missing section quiz ' + id);
    return {id,title:u.title,summary:u.blurb,items:u.items,quizId:'section:' + id};
  })
}));

function relatedId(href) {
  const url = new URL(href, base);
  if (url.origin !== new URL(base).origin) return null;
  const page = url.pathname.replace(/^\//,'').replace(/\.html$/,'');
  if (page === 'glossary' && url.hash) return 'concept:' + url.hash.slice(1);
  if (page === 'timeline' && url.hash) return 'era:' + url.hash.slice(1);
  if (['thinker','concept','debate','work'].includes(page) && url.searchParams.has('id')) {
    return (page === 'work' ? 'text' : page) + ':' + url.searchParams.get('id');
  }
  if (/^(?:lesson|text)-/.test(page)) return page.replace('-',':');
  return null;
}
const relations = {thinkers:'thinker', lessons:'lesson', terms:'concept', texts:'text', debates:'debate'};
function baseItem(raw, kind, url) {
  const id = kind + ':' + raw.id;
  const links = Object.entries(relations).flatMap(([k,type]) => (raw[k] || []).map(k => type + ':' + k));
  if (raw.authorId) links.push('thinker:' + raw.authorId);
  const branchIds = unique([
    ...branches.filter(b => b.units.some(u => u.items.includes(id))).map(b => b.id),
    ...[...list(raw.category), ...list(raw.branches)].map(slug).filter(k => branches.some(b => b.id === k)),
    ...list(raw.tags).map(t => branchTags.get(t.toLowerCase())).filter(Boolean),
  ]);
  return {
    id, kind, title: raw.name || raw.term || raw.title || raw.era,
    summary: raw.summary || raw.question || raw.definition || raw.blurb || '',
    blocks: [], related: unique(links), sourceUrl: new URL(url,base).href, refs: [],
    tags: raw.tags || [], branchIds,
    ...(kind !== 'era' && raw.era && {eraId:'era:' + raw.era}),
    ...((raw.dates || raw.span || raw.date) && {dates:raw.dates || raw.span || raw.date}),
    quizIds: [],
  };
}

const entity = s => s.replace(/&(#x[0-9a-f]+|#\d+|amp|nbsp|lt|gt|quot|apos);/gi, (_,k) =>
  k[0] === '#' ? String.fromCodePoint(k[1].toLowerCase() === 'x' ? parseInt(k.slice(2),16) : Number(k.slice(1))) :
  ({amp:'&',nbsp:' ',lt:'<',gt:'>',quot:'"',apos:"'"})[k.toLowerCase()]);
const strip = s => entity(s.replace(/<br\s*\/?\s*>/gi,' · ').replace(/<[^>]*>/g,'')).replace(/\s+/g,' ').trim();
function readArticle(item, html) {
  const start = html.search(/<\/h1>/i);
  let body = html.slice(start + '</h1>'.length).split(/<footer\b|<div id="related"|<h2>Check your understanding<\/h2>/i)[0];
  body = body.replace(/<!--[\s\S]*?-->/g,'').replace(/<nav\b[\s\S]*?<\/nav>/gi,'');
  for (const a of body.matchAll(/<a\s[^>]*?href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const link = relatedId(a[1]);
    if (link) item.related.push(link);
    else if (/^https?:/i.test(a[1]) && !item.refs.some(r => r.url === a[1])) item.refs.push({title:strip(a[2]),url:a[1]});
  }
  const matches = body.matchAll(/(<\/?blockquote\b[^>]*>)|<(h2|h3|h4|p|li)\b[^>]*>([\s\S]*?)<\/\2>/gi);
  let quote = false;
  for (const [,boundary,tag,rich] of matches) {
    if (boundary) { quote = !boundary.startsWith('</'); continue; }
    const text = strip(rich);
    const type = quote ? 'quote' : tag === 'li' ? 'bullet' : /^h/.test(tag) ? 'heading' : 'paragraph';
    if (text) item.blocks.push({type,text});
  }
  if (!item.blocks.length) throw new Error('No article text for ' + item.id);
}

const quizzes = [];
function addQuiz(id,kind,title,summary,questions,extra={}) {
  if (!questions.length) throw new Error('No questions in ' + id);
  quizzes.push({id,kind,title,summary,...extra,questions: questions.map((q,i) => {
    const correct = q.options.findIndex(o => o.correct);
    if (correct < 0 || q.options.filter(o => o.correct).length !== 1) throw new Error('Invalid answer ' + q.prompt);
    return {id:q.id || id + ':' + (i+1),prompt:q.prompt,options:q.options.map(o => o.text),correct,explanation:q.explanation};
  })});
}
for (const [kind,groups] of [['section',sectionQuestions],['theme',themeQuestions]]) {
  for (const [key,q] of Object.entries(groups)) addQuiz(kind+':'+key,kind,q.title,q.blurb,q.questions);
}
const items = [];
for (const g of site.glossary) {
  const item = baseItem(g,'concept','concept?id='+g.id);
  item.summary = firstSentence(g.definition);
  item.blocks = [...section('The idea', [g.definition,...list(g.idea)]), ...section('An example', g.example)];
  const quizId = 'concept:' + g.id;
  const q = [...list(g.quiz),...list(conceptQuestions[g.id])];
  if (!q.length) throw new Error('Missing questions for ' + g.id);
  addQuiz(quizId,'concept',g.term,'',q);
  item.quizIds = [quizId];
  items.push(item);
}

for (const g of site.thinkers) {
  const item = baseItem(g,'thinker','thinker?id='+g.id);
  item.blocks = [...blocksFor('paragraph',g.bio),...section('Known for',g.knownFor,'bullet')];
  items.push(item);
}
for (const d of site.debates) {
  const item = baseItem(d,'debate','debate?id='+d.id);
  item.blocks = [...blocksFor('paragraph',d.intro),...d.positions.flatMap(p => [
    {type:'heading',text:p.name},{type:'paragraph',text:p.summary},...blocksFor('bullet',p.arguments)
  ]),...section('Why it matters', d.whyItMatters)];
  items.push(item);
}
for (const era of site.timeline) items.push(baseItem(era,'era','timeline#'+era.id));

const sitemap = await source('sitemap.xml');
for (const group of [site.lessons,site.texts]) {
  for (const row of group) {
    const isLesson = group === site.lessons;
    const item = baseItem(row, isLesson ? 'lesson' : 'text', row.url.replace(/\.html(?=\?|$)/,''));
    if (row.sourceName && row.sourceUrl) item.refs.push({title:row.sourceName,url:row.sourceUrl});
    if (/^(?:lesson|text)-/.test(row.url)) {
      if (!sitemap.includes('/'+row.url+'</loc>')) throw new Error('Article missing from sitemap: '+row.url);
      const html = await source(row.url.replace(/\.html$/,''));
      readArticle(item,html);
      const quiz = html.match(/data-quiz="([^"]+)"\s+data-questions="([^"]+)"/);
      if (quiz) {
        item.quizIds.push('section:' + quiz[1]);
        item.inlineQuestionIds = quiz[2].split(',');
      }
    } else {
      const t = {...row,...details[row.id]};
      if (!details[row.id]) throw new Error('Missing work commentary: '+row.id);
      item.blocks = [
        ...blocksFor('paragraph',[t.original,t.author].filter(Boolean).join(' · ')),
        ...section('At a glance',list(t.atGlance).map(v => v.label + ': ' + v.value),'bullet'),
        ...section('Context',t.context), ...section('Author & composition', t.composition),
        ...section('Structure',list(t.structure).map(v => v.part + ' — ' + v.text)),
        ...section('Summary',t.overview), ...section('Central argument',t.argument),
        ...section('Key ideas',list(t.keyIdeas).map(v => v.term + ' — ' + v.text)),
        ...section('From the original text',t.excerpt,'quote'),
        ...section('On quoting this text', t.noSourceNote), ...section('Criticisms & debates',t.criticisms),
        ...section('Legacy',t.significance), ...section('Study guide',t.studyGuide,'bullet'), ...section('How to cite',t.cite),
      ];
    }
    items.push(item);
  }
}

const itemById = new Map(items.map(item => [item.id,item]));
function mapNode(node,path) {
  const itemId = node.term ? 'concept:' + node.term : node.href ? relatedId(node.href) : null;
  const target = itemById.get(itemId);
  if (itemId && !target) throw new Error('Missing map target: '+itemId);
  const title = node.label || target?.title;
  if (!title) throw new Error('Untitled map entry');
  const id = [path,slug(title)].filter(Boolean).join('/');
  return {id,title,summary:node.blurb || target?.summary || '',
    ...(itemId && {itemId}),...(node.cat && {branchId:slug(node.cat)}),
    children:(node.children || []).map(child => mapNode(child,id))};
}
const map = mapNode(tree,'');
for (const branch of branches) {
  const terms = items.filter(it => it.kind === 'concept' && it.branchIds.includes(branch.id));
  const questions = terms.map(term => {
    // Stable offline distractors. The runtime samples eight and shuffles the choices.
    const ordered = terms.filter(t => t !== term).sort((a,b) => rank(term.id,a.id) - rank(term.id,b.id));
    return {id:'checkpoint:' + branch.id + ':' + term.id, prompt:'Which concept is described here? “'+term.summary+'”',
      explanation: term.title, options:[{text:term.title,correct:true},...ordered.slice(0,3).map(t => ({text:t.title}))]};
  });
  addQuiz(branch.quizId,'branch',branch.title,'Identify the concepts from their descriptions.',questions,{drawCount:8});
}
function rank(a,b) { return createHash('sha256').update(a+'|'+b).digest().readUInt32BE(0); }

const quizIds = new Set(quizzes.map(q => q.id));
for (const item of items) {
  // Original relationships sometimes cite entries that aren't published (such as
  // an unavailable lesson). Preserve all resolvable relationships.
  item.related = unique(item.related).filter(id => itemById.has(id) && id !== item.id);
  for (const id of item.quizIds) if (!quizIds.has(id)) throw new Error('Unknown quiz '+id);
}
for (const branch of branches) for (const unit of branch.units) {
  for (const id of unit.items) if (!itemById.has(id)) throw new Error('Unknown curriculum target '+id);
}
const counts = {
  curriculum:branches.flatMap(b => b.units.flatMap(u => u.items)).length,
  articles:items.length,authors:site.thinkers.length,concepts:site.glossary.length,works:site.texts.length,
  debates:site.debates.length,eras:site.timeline.length,
  authoredQuestions:quizzes.filter(q => q.kind !== 'branch').reduce((n,q) => n + q.questions.length,0),
};
const corpus = {branches,items,quizzes,map,counts};
await mkdir(dirname(output),{recursive:true});
await writeFile(output,JSON.stringify(corpus,null,2)+'\n');
console.log(JSON.stringify(counts));
