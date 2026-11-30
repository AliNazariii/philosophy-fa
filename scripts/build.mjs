import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const base = fileURLToPath(new URL('../', import.meta.url));
const output = join(base, 'dist');
const parse = async name => JSON.parse(await readFile(join(base, name), 'utf8'));
const testing = process.argv.includes('--source');
const original = await parse('data/source.json');
const localized = testing ? original : await parse('data/fa.json');
const byId = values => new Map(values.map(value => [value.id, value]));
const originalItems = byId(original.items);
const items = byId(localized.items);
const quizzes = byId(localized.quizzes);
const originalQuizzes = byId(original.quizzes);

function requireInvariant(condition, message) {
  if (!condition) throw new Error(message);
}

const counts = original.counts;
requireInvariant(items.size === originalItems.size && items.size === localized.items.length, 'Missing or duplicate content IDs.');
requireInvariant(quizzes.size === originalQuizzes.size && quizzes.size === localized.quizzes.length, 'Missing or duplicate quiz IDs.');
requireInvariant(localized.branches.length === original.branches.length, 'Missing branches.');

for (const entry of localized.items) {
  const source = originalItems.get(entry.id);
  requireInvariant(source && entry.kind === source.kind && entry.sourceUrl === source.sourceUrl, 'Changed item identity ' + entry.id);
  requireInvariant(entry.title && entry.blocks.length === source.blocks.length, 'Incomplete item ' + entry.id);
  requireInvariant(testing || /[\u0600-\u06ff]/.test(entry.title), 'Untranslated title ' + entry.id);
  for (const id of entry.related || []) requireInvariant(items.has(id), 'Unknown article ' + id);
  for (const id of entry.quizIds || []) requireInvariant(quizzes.has(id), 'Unknown quiz ' + id);
}
for (const quiz of localized.quizzes) {
  const source = originalQuizzes.get(quiz.id);
  requireInvariant(source && quiz.questions.length === source.questions.length, 'Incomplete quiz ' + quiz.id);
  for (const [index, question] of quiz.questions.entries()) {
    const originalQuestion = source.questions[index];
    requireInvariant(question.id === originalQuestion.id && question.correct === originalQuestion.correct &&
      question.options.length === originalQuestion.options.length && question.options[question.correct],
    'Changed answer or missing option ' + quiz.id + ' / ' + question.id);
  }
}
for (const branch of localized.branches) {
  requireInvariant(quizzes.has(branch.quizId), 'Unknown branch quiz ' + branch.quizId);
  for (const unit of branch.units) {
    requireInvariant(quizzes.has(unit.quizId), 'Unknown section quiz ' + unit.quizId);
    for (const id of unit.items) requireInvariant(items.has(id), 'Unknown curriculum item ' + id);
  }
}
function validateMap(node) {
  requireInvariant(node.title && (!node.itemId || items.has(node.itemId)), 'Broken map node ' + node.id);
  for (const child of node.children || []) validateMap(child);
}
validateMap(localized.map);

const filename = id => {
  requireInvariant(/^[a-z0-9:_-]+$/i.test(id), 'Unexpected record ID ' + id);
  return id.replaceAll(':', '--');
};
const writeJson = (path, value) => writeFile(join(output, path), JSON.stringify(value));
await rm(output, { recursive: true, force: true });
await Promise.all(['data/entries', 'data/quizzes'].map(directory => mkdir(join(output, directory), { recursive: true })));
await Promise.all(['index.html', 'app.js', 'map.js', 'styles.css', 'assets'].map(name =>
  cp(join(base, name), join(output, name), { recursive: true })));
await writeFile(join(output, '.nojekyll'), '');
const directory = {
  items: {}, quizzes: {}, branches: localized.branches, map: localized.map,
  metrics: { curriculum: counts.curriculum, thinkers: counts.authors, questions: counts.authoredQuestions },
};
const writes = [];
for (const item of localized.items) {
  const { id, kind, title, summary, tags, eraId, dates, related, branchIds } = item;
  const source = originalItems.get(id);
  const file = filename(id);
  const linked = (item.quizIds || []).flatMap(quizId => {
    const quiz = quizzes.get(quizId);
    if (quiz.kind === 'concept') return quiz.questions;
    return quiz.questions.filter(question => item.inlineQuestionIds?.includes(question.id));
  });
  const entry = { id, kind, title, summary, tags, eraId, dates, file, originalTitle: source.title, branchIds };
  if (kind === 'era') entry.related = related;
  if (kind === 'text') {
    entry.authorId = related.find(id => id.startsWith('thinker:'));
    entry.primary = new URL(source.sourceUrl).pathname.startsWith('/text-') || source.blocks.some(block => block.type === 'quote');
  }
  if (kind === 'thinker') {
    const year = Number(source.dates?.match(/\d+/)?.[0] ?? 9999);
    entry.birthYear = /BCE/i.test(source.dates || '') ? -year : year;
  }
  if (kind === 'debate') {
    entry.positionCount = source.blocks.filter(block => block.type === 'heading' && block.text !== 'Why it matters').length;
  }
  directory.items[id] = entry;
  writes.push(writeJson('data/entries/' + file + '.json', {
    ...item, inlineQuestions: linked,
  }));
}
for (const quiz of localized.quizzes) {
  const file = filename(quiz.id);
  directory.quizzes[quiz.id] = {
    id: quiz.id, title: quiz.title, summary: quiz.summary, kind: quiz.kind,
    questionCount: quiz.drawCount || quiz.questions.length, file, originalTitle: originalQuizzes.get(quiz.id).title,
  };
  writes.push(writeJson('data/quizzes/' + file + '.json', quiz));
}
await Promise.all([...writes, writeJson('data/index.json', directory)]);
console.log('Built ' + items.size + ' entries, ' + quizzes.size + ' quizzes and the concept map in dist/.');
