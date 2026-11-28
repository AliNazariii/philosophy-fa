const app = document.querySelector('#app');
const index = fetch(new URL('./data/index.json', import.meta.url)).then(readJson);
const progressKey = 'philosophy-fa-progress-1';
const number = new Intl.NumberFormat('fa-IR');
const names = {
  lesson: 'درس', concept: 'مفهوم', thinker: 'فیلسوف', text: 'اثر', debate: 'بحث', era: 'دوره',
  section: 'آزمون بخش', branch: 'آزمون شاخه', checkpoint: 'آزمون شاخه',
  theme: 'چالش میان‌شاخه‌ای', themed: 'چالش میان‌شاخه‌ای', challenge: 'چالش میان‌شاخه‌ای',
};
const categories = [
  ['thinker', 'فیلسوف‌ها', 'با اندیشه‌ها، آثار و سنت‌های فکری فیلسوف‌ها آشنا شو.'],
  ['text', 'متن‌های اصلی', 'گزیده‌ها، زمینهٔ تاریخی و استدلال‌های آثار فلسفی را بخوان.'],
  ['concept', 'واژه‌نامه', 'معنای اصطلاح‌ها و پیوندشان با مباحث دیگر را پیدا کن.'],
  ['era', 'خط زمانی', 'دوره‌ها و جریان‌های فلسفه را در امتداد تاریخ مرور کن.'],
  ['debate', 'بحث‌ها', 'استدلال‌های رقیب دربارهٔ پرسش‌های ماندگار فلسفه را مقایسه کن.'],
];
let renderVersion = 0;
let quizSession;
let searchKind = '';
let progress = loadProgress();
let mapDrag;

function readJson(response) {
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response.json();
}

function loadProgress() {
  try {
    const value = JSON.parse(localStorage.getItem(progressKey));
    if (value?.read && value?.quizzes) return value;
  } catch {
    // The app also works in browsers with local storage disabled.
  }
  return { read: {}, quizzes: {} };
}

function saveProgress() {
  try { localStorage.setItem(progressKey, JSON.stringify(progress)); } catch { /* session-only */ }
}

function escape(value = '') {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function route(...parts) {
  return '#/' + parts.map(encodeURIComponent).join('/');
}

function itemRoute(id) { return route('read', id); }
function quizRoute(id) { return route('quiz', id); }
function count(value) { return number.format(value); }

function button(label, href, variant = 'primary') {
  return '<a class="button ' + variant + '" href="' + href + '">' + escape(label) + '</a>';
}

function head(title, subtitle = '', trail = '') {
  return '<header class="section-head page-head">' + trail + '<h1>' + escape(title) +
    '</h1>' + (subtitle ? '<p>' + escape(subtitle) + '</p>' : '') + '</header>';
}

function breadcrumb(label, href) {
  return '<nav class="breadcrumbs" aria-label="مسیر"><a href="#/">خانه</a><span aria-hidden="true">/</span><a href="' +
    href + '">' + escape(label) + '</a></nav>';
}

function card(title, summary, href, meta = '') {
  return '<a class="card" href="' + href + '">' + (meta ? '<span class="pill">' + escape(meta) + '</span>' : '') +
    '<h3>' + escape(title) + '</h3>' + (summary ? '<p>' + escape(summary) + '</p>' : '') + '</a>';
}

function itemRows(items) {
  return '<ul class="list">' + items.filter(Boolean).map(item =>
    '<li><a class="list-item" href="' + itemRoute(item.id) + '"><div><strong>' + escape(item.title) + '</strong>' +
    (item.summary ? '<span>' + escape(item.summary) + '</span>' : '') + '</div><span class="pill">' +
    escape(progress.read[item.id] ? 'خوانده‌شده' : names[item.kind] || '') + '</span></a></li>').join('') + '</ul>';
}

function wrap(inner) { return '<div class="container page-content">' + inner + '</div>'; }

function home(data) {
  const stats = [[data.branches.length, 'شاخه'], [data.metrics.curriculum, 'درس و مفهوم'],
    [data.metrics.thinkers, 'فیلسوف'], [data.metrics.questions, 'پرسش']];
  return wrap('<section class="hero"><div class="hero-copy"><h1>نقشهٔ <em>فلسفه</em></h1>' +
    '<p>از یک پرسش شروع کن. پیوند میان اندیشه‌ها را دنبال کن، استدلال فیلسوف‌ها را بخوان و با آزمون‌ها فهمت را محک بزن.</p>' +
    '<div class="hero-actions">' + button('مسیر یادگیری', '#/lessons') + button('کاوش در نقشه', '#/map', 'secondary') +
    '</div></div><div class="hero-art">' + mapGraphic(data.map, [], true) + '</div></section>' +
    '<div class="metrics" aria-label="محتوای سایت">' + stats.map(([value, label]) =>
      '<div><strong>' + count(value) + '</strong><span>' + label + '</span></div>').join('') + '</div>' +
    '<section class="home-section"><header class="section-head"><h2>شاخه‌های فلسفه</h2></header>' +
    '<div class="card-grid">' + data.branches.map(branch => branchCard(branch)).join('') + '</div></section>' +
    '<section class="home-section"><header class="section-head"><h2>راه‌های دیگر برای کاوش</h2></header>' +
    '<div class="card-grid">' + [
      ['کتابخانه', 'فیلسوف‌ها، متن‌های اصلی، بحث‌ها و خط زمانی.', '#/reference'],
      ['آزمون‌ها', 'پرسش‌های هر شاخه و چالش‌های میان‌شاخه‌ای.', '#/quizzes'],
      ['پیشرفت', 'درس‌های خوانده‌شده و نتیجهٔ آزمون‌هایت.', '#/progress'],
    ].map(entry => card(...entry)).join('') + '</div></section>');
}

function curriculumIDs(branch) {
  return [...new Set(branch.units.flatMap(unit => unit.items))];
}

function branchCard(branch) {
  const items = curriculumIDs(branch);
  const completed = items.filter(id => progress.read[id]).length;
  return card(branch.title, branch.summary, route('lessons', branch.id),
    count(completed) + ' از ' + count(items.length) + ' مطالعه‌شده');
}

function lessons(data, id) {
  const branch = data.branches.find(value => value.id === id);
  if (id && !branch) return missing();
  if (!branch) return wrap(head('مسیرهای یادگیری', 'از مفاهیم پایه شروع کن و در هر شاخه به پرسش‌های تخصصی‌تر برس.') +
    '<div class="card-grid">' + data.branches.map(value => branchCard(value)).join('') + '</div>');
  const content = branch.units.map(unit =>
    '<section class="panel unit"><h2>' + escape(unit.title) + '</h2><p>' + escape(unit.summary) + '</p>' +
    itemRows(unit.items.map(item => data.items[item])) +
    (data.quizzes[unit.quizId] ? button('آزمون این بخش', quizRoute(unit.quizId), 'secondary') : '') + '</section>').join('');
  return wrap(head(branch.title, branch.summary, breadcrumb('مسیرهای یادگیری', '#/lessons')) +
    (data.quizzes[branch.quizId] ? '<div class="hero-actions">' +
      button('آزمون کل شاخه', quizRoute(branch.quizId), 'secondary') + '</div>' : '') + content);
}

function mapGraphic(tree, path, compact = false) {
  if (!tree) return '';
  const selected = path.reduce((node, id) => node?.children?.[id], tree) || tree;
  const children = selected.children || [];
  const radius = compact ? 32 : 34;
  const nodes = children.length <= 8 ? children : children.slice(0, 8);
  const positions = nodes.map((_node, index) => {
    const angle = -Math.PI / 2 + 2 * Math.PI * index / nodes.length;
    return [50 + radius * Math.cos(angle), 50 + radius * Math.sin(angle)];
  });
  const lines = positions.map(([x, y]) => '<line x1="50" y1="50" x2="' + x + '" y2="' + y + '"/>').join('');
  const links = nodes.map((node, index) => {
    const [x, y] = positions[index];
    const css = '--node-x:' + x + '%;--node-y:' + y + '%;--node-color:' + index;
    return '<a class="map-node tone-' + index % 5 + '" style="' + css + '" href="' +
      route('map', ...path, String(index)) + '">' + escape(node.title) + '</a>';
  }).join('');
  return '<div class="map-stage' + (compact ? ' compact' : '') + '" aria-label="نقشهٔ مفاهیم">' +
    '<div class="map-canvas">' +
    '<svg class="map-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' +
    '<ellipse cx="50" cy="50" rx="34" ry="34"/><ellipse cx="50" cy="50" rx="24" ry="24"/>' + lines + '</svg>' +
    '<a class="map-node is-root" href="' + (compact ? '#/map' : path.length ? route('map', ...path.slice(0, -1)) : '#/map') +
    '">' + escape(path.length ? selected.title : 'فلسفه') + '</a>' + links + '</div></div>';
}

function mapPage(data, segments) {
  const path = segments.map(Number);
  const crumbs = [{ title: 'فلسفه', href: '#/map' }];
  let current = data.map;
  for (const [index, part] of path.entries()) {
    current = Number.isInteger(part) && part >= 0 ? current?.children?.[part] : undefined;
    if (!current) return missing();
    crumbs.push({ title: current.title, href: route('map', ...path.slice(0, index + 1)) });
  }
  const trail = '<nav class="breadcrumbs" aria-label="مسیر">' + crumbs.map(crumb =>
    '<a href="' + crumb.href + '">' + escape(crumb.title) + '</a>').join('<span aria-hidden="true">/</span>') + '</nav>';
  const children = current.children || [];
  return wrap(head(path.length ? current.title : 'نقشهٔ مفاهیم',
    path.length ? current.summary : 'روی یک شاخه بزن تا مفاهیم و پرسش‌های آن باز شوند.', path.length ? trail : '') +
    (children.length ? '<div class="hero-art map-page-art">' + mapGraphic(data.map, path) +
      '<button class="button secondary map-reset" type="button" data-map-reset>بازگشت به مرکز</button></div>' : '') +
    (current.itemId && data.items[current.itemId] ? '<div class="hero-actions">' + button('خواندن مطلب', itemRoute(current.itemId)) + '</div>' : '') +
    (current.branchId ? '<div class="hero-actions">' + button('درس‌های شاخه', route('lessons', current.branchId)) + '</div>' : '') +
    (children.length ? '<div class="card-grid map-neighbors">' + children.map((node, index) =>
      card(node.title, node.summary, route('map', ...path, index))).join('') + '</div>' : ''));
}

function reference(data, kind) {
  const category = categories.find(([id]) => id === kind);
  const trail = breadcrumb('کتابخانه', '#/reference');
  if (kind && !category) return missing();
  if (category) {
    const entries = Object.values(data.items).filter(item => item.kind === kind);
    const body = kind === 'thinker' ? Object.values(data.items).filter(item => item.kind === 'era').map(era =>
      '<section class="panel unit"><h2>' + escape(era.title) + '</h2>' +
      itemRows(entries.filter(item => item.eraId === era.id)) + '</section>').join('') : itemRows(entries);
    return wrap(head(category[1], category[2], trail) + body);
  }
  return wrap(head('کتابخانهٔ فلسفه', 'مفاهیم، فیلسوف‌ها و آثار را به‌هم پیوند بده.') +
    '<div class="card-grid">' + categories.map(([id, title, description]) => card(title, description,
      route('reference', id), count(Object.values(data.items).filter(item => item.kind === id).length) + ' مدخل')).join('') + '</div>');
}

function safeUrl(value) {
  try {
    const parsed = new URL(value);
    return ['http:', 'https:'].includes(parsed.protocol) ? escape(parsed.href) : '';
  } catch { return ''; }
}

function renderBlocks(blocks) {
  let list = [];
  const pieces = [];
  function flush() {
    if (!list.length) return;
    pieces.push('<ul>' + list.map(line => '<li>' + escape(line) + '</li>').join('') + '</ul>');
    list = [];
  }
  for (const block of blocks || []) {
    if (block.type === 'bullet') { list.push(block.text); continue; }
    flush();
    const tag = { heading: 'h2', quote: 'blockquote', paragraph: 'p' }[block.type] || 'p';
    pieces.push('<' + tag + '>' + escape(block.text) + '</' + tag + '>');
  }
  flush();
  return pieces.join('');
}

async function article(data, id) {
  const meta = data.items[id];
  if (!meta) return missing();
  const detail = await fetch(new URL('./data/entries/' + encodeURIComponent(meta.file) + '.json', import.meta.url)).then(readJson);
  const back = ['lesson', 'concept'].includes(meta.kind) ? ['مسیرهای یادگیری', '#/lessons'] : ['کتابخانه', '#/reference'];
  const eraThinkers = meta.kind === 'era' ? Object.values(data.items).filter(item => item.eraId === id && item.kind === 'thinker') : [];
  const neighbors = (detail.related || []).map(key => data.items[key]).filter(Boolean);
  const tasks = (detail.quizIds || []).filter(key => data.quizzes[key] && data.quizzes[key].kind !== 'concept');
  const links = (detail.refs || []).filter(ref => safeUrl(ref.url));
  return wrap('<article class="article">' + head(detail.title, detail.summary, breadcrumb(...back)) +
    (detail.dates ? '<p class="pill">' + escape(detail.dates) + '</p>' : '') +
    '<div class="article-body">' + renderBlocks(detail.blocks) + '</div>' +
    (eraThinkers.length ? '<section><h2>فیلسوف‌های این دوره</h2>' + itemRows(eraThinkers) + '</section>' : '') +
    (detail.inlineQuestions?.length ? '<section class="inline-quiz"><h2>فهمت را محک بزن</h2>' +
      detail.inlineQuestions.map(inlineQuestion).join('') + '</section>' : '') +
    '<div class="hero-actions"><button class="button secondary" data-mark="' + escape(id) + '" aria-pressed="' +
    Boolean(progress.read[id]) + '">' + (progress.read[id] ? 'خوانده شد ✓' : 'علامت‌گذاری به‌عنوان خوانده‌شده') + '</button>' +
    tasks.map(key => button('تمرین این درس', quizRoute(key))).join('') + '</div>' +
    (neighbors.length ? '<section><h2>مطالب مرتبط</h2>' + itemRows(neighbors) + '</section>' : '') +
    '<footer class="article-source"><h2>منابع</h2>' +
    (safeUrl(detail.sourceUrl) ? '<p><a href="' + safeUrl(detail.sourceUrl) + '">متن مبنا در Noesis</a></p>' : '') +
    (links.length ? '<ul>' + links.map(ref => '<li><a dir="auto" href="' + safeUrl(ref.url) + '">' +
      escape(ref.title) + '</a></li>').join('') + '</ul>' : '') + '</footer></article>');
}

function shuffled(values) {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

function shuffledOptions(question) {
  const order = shuffled(question.options.map((_, index) => index));
  return { ...question, options: order.map(index => question.options[index]), correct: order.indexOf(question.correct) };
}

function inlineQuestion(question) {
  const shown = shuffledOptions(question);
  return '<div class="panel inline-question" data-correct="' + shown.correct + '"><h3>' + escape(shown.prompt) +
    '</h3><div class="quiz-options">' + shown.options.map((option, index) => '<button class="quiz-option" data-inline-answer="' +
      index + '">' + escape(option) + '</button>').join('') + '</div><div class="notice quiz-feedback" hidden tabindex="-1">' +
    '<strong></strong>' + (shown.explanation ? '<p>' + escape(shown.explanation) + '</p>' : '') + '</div></div>';
}

function quizzes(data) {
  const order = [
    ['آزمون‌های بخش‌ها', ['section']], ['آزمون‌های هر شاخه', ['branch', 'checkpoint']],
    ['چالش‌های میان‌شاخه‌ای', ['theme', 'themed', 'challenge']],
  ];
  const used = order.flatMap(([, types]) => types);
  const all = Object.values(data.quizzes);
  const groups = order.map(([label, types]) => [label, all.filter(value => types.includes(value.kind))]);
  const more = all.filter(value => !used.includes(value.kind) && !['item', 'inline', 'lesson', 'concept'].includes(value.kind));
  if (more.length) groups.push(['آزمون‌های دیگر', more]);
  return wrap(head('آزمون‌ها', 'به پرسش‌ها جواب بده و توضیح پاسخ‌ها را همان‌جا ببین.') +
    groups.filter(([, items]) => items.length).map(([title, items]) =>
      '<section class="home-section"><header class="section-head"><h2>' + title + '</h2></header><div class="card-grid">' +
      items.map(quiz => card(quiz.title, quiz.summary, quizRoute(quiz.id),
        progress.quizzes[quiz.id] ? 'بهترین امتیاز ' + count(progress.quizzes[quiz.id].best) + ' از ' + count(quiz.questionCount) :
          count(quiz.questionCount) + ' پرسش')).join('') + '</div></section>').join(''));
}

async function quizPage(data, id, version) {
  if (!data.quizzes[id]) return missing();
  if (quizSession?.data.id !== id) {
    const record = await fetch(new URL('./data/quizzes/' + encodeURIComponent(data.quizzes[id].file) + '.json', import.meta.url)).then(readJson);
    if (version !== renderVersion) return '';
    quizSession = startQuiz(record);
  }
  return quizMarkup(quizSession);
}

function startQuiz(record) {
  const questions = record.drawCount ? shuffled(record.questions).slice(0, record.drawCount) : record.questions;
  return { record, data: { ...record, questions: questions.map(shuffledOptions) }, offset: 0, answers: [], done: false };
}

function quizMarkup(session) {
  const quiz = session.data;
  const total = quiz.questions.length;
  const trail = breadcrumb('آزمون‌ها', '#/quizzes');
  if (!total) return wrap(head(quiz.title, 'پرسشی برای این آزمون ثبت نشده.', trail));
  if (session.done) {
    const score = session.answers.filter((answer, index) => answer === quiz.questions[index].correct).length;
    return wrap(head(quiz.title, '', trail) + '<section class="panel quiz-card"><h2>نتیجهٔ آزمون</h2>' +
      '<p class="quiz-score">' + count(score) + ' از ' + count(total) + '</p><div class="hero-actions">' +
      '<button class="button primary" data-quiz-restart>تکرار آزمون</button>' + button('پیشرفت من', '#/progress', 'secondary') +
      '</div></section>');
  }
  const step = session.offset;
  const point = quiz.questions[step];
  const selected = session.answers[step];
  const checked = selected !== undefined;
  const options = point.options.map((answer, index) => {
    const status = checked && index === point.correct ? ' correct' : checked && selected === index ? ' wrong' : '';
    return '<button class="quiz-option' + status + '" data-quiz-answer="' + index + '"' +
      (checked ? ' disabled' : '') + '><span class="option-label" aria-hidden="true">' + count(index + 1) + '</span>' +
      (status ? '<span class="visually-hidden">' + (status === ' correct' ? 'پاسخ درست: ' : 'پاسخ نادرست: ') + '</span>' : '') +
      '<span>' + escape(answer) + '</span></button>';
  }).join('');
  const feedback = checked ? '<div class="notice quiz-feedback" tabindex="-1"><strong>' +
    (selected === point.correct ? 'درست پاسخ دادی.' : 'این گزینه نادرست بود.') + '</strong>' +
    (point.explanation ? '<p>' + escape(point.explanation) + '</p>' : '') + '</div>' +
    '<button class="button primary" data-quiz-next>' + (step + 1 === total ? 'دیدن نتیجه' : 'پرسش بعدی') + '</button>' : '';
  return wrap(head(quiz.title, '', trail) + '<section class="panel quiz-card">' +
    '<p class="pill">پرسش ' + count(step + 1) + ' از ' + count(total) + '</p>' +
    '<progress class="progress-bar" value="' + step + '" max="' + total + '" aria-label="پیشرفت آزمون"></progress>' +
    '<h2 tabindex="-1">' + escape(point.prompt) + '</h2><div class="quiz-options">' + options + '</div>' + feedback + '</section>');
}

function progressPage(data) {
  const ids = [...new Set(data.branches.flatMap(curriculumIDs))];
  const done = ids.filter(id => progress.read[id]).length;
  const branches = data.branches.map(branch => {
    const ids = curriculumIDs(branch);
    const visited = ids.filter(id => progress.read[id]).length;
    return '<a href="' + route('lessons', branch.id) + '" class="card"><h3>' + escape(branch.title) + '</h3>' +
      '<p>' + count(visited) + ' از ' + count(ids.length) + ' مطالعه‌شده</p>' +
      '<progress class="progress-bar" max="' + Math.max(1, ids.length) + '" value="' + visited + '" aria-label="' + escape(branch.title) +
      '"></progress></a>';
  }).join('');
  const attempts = Object.entries(progress.quizzes).filter(([id]) => data.quizzes[id]).sort((a, b) => b[1].at - a[1].at);
  return wrap(head('پیشرفت من', 'نتیجه‌ها روی همین مرورگر ذخیره می‌شوند.') +
    '<div class="metrics progress-metrics"><div><strong>' + count(done) + '</strong><span>از ' + count(ids.length) +
    ' درس و مفهوم</span></div><div><strong>' + count(attempts.length) + '</strong><span>آزمون انجام‌شده</span></div></div>' +
    '<div class="card-grid">' + branches + '</div><section class="home-section"><h2>نتیجهٔ آزمون‌ها</h2>' +
    (attempts.length ? '<div class="card-grid">' + attempts.map(([id, result]) => card(data.quizzes[id].title, '', quizRoute(id),
      'بهترین امتیاز ' + count(result.best) + ' از ' + count(data.quizzes[id].questionCount))).join('') +
      '</div>' : '<p>با کامل کردن اولین آزمون، نتیجه‌اش اینجا دیده می‌شود.</p>') + '</section>');
}

function normalize(value) {
  return String(value || '').toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '')
    .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[\u200c\u200dـ]/g, '').replace(/\s+/g, ' ').trim();
}

function searchPage() {
  return wrap(head('جست‌وجو', 'با نام فارسی یا انگلیسیِ فیلسوف، درس یا مفهوم جست‌وجو کن.') +
    '<form class="toolbar search-tools" role="search" data-search-form><label class="visually-hidden" for="query">عبارت جست‌وجو</label>' +
    '<input class="search-input" maxlength="160" type="search" id="query" autocomplete="off" placeholder="مثلاً کانت، عدالت یا اختیار">' +
    '<button type="submit" class="button primary">جست‌وجو</button></form>' +
    '<div class="toolbar chips" aria-label="نوع نتیجه">' + [['', 'همه'], ['lesson', 'درس'], ...categories.map(([id]) => [id, names[id]])]
      .map(([id, label]) => '<button class="chip" data-kind="' + id + '" aria-pressed="' + (id === searchKind) + '">' +
        escape(label) + '</button>').join('') + '</div>' +
    '<p id="search-count" role="status"></p><div id="search-results"></div>');
}

function refreshSearch(data, query) {
  const terms = normalize(query).split(' ').filter(Boolean);
  const matching = Object.values(data.items).filter(item => !searchKind || item.kind === searchKind).flatMap(item => {
    const title = normalize(item.title + ' ' + (item.originalTitle || ''));
    const text = normalize(item.summary + ' ' + (item.tags || []).join(' '));
    if (!terms.every(term => title.includes(term) || text.includes(term))) return [];
    return [[item, terms.filter(term => title.includes(term)).length]];
  }).sort((a, b) => b[1] - a[1]);
  const pinned = matching.slice(0, 70).map(([item]) => item);
  app.querySelector('#search-count').textContent = terms.length || searchKind ?
    (matching.length ? count(matching.length) + ' نتیجه' + (matching.length > 70 ? '، نمایش ۷۰ نتیجهٔ اول' : '') :
      'نتیجه‌ای پیدا نشد. عبارت کوتاه‌تری را امتحان کن.') : 'نام یا موضوعی را برای جست‌وجو وارد کن.';
  app.querySelector('#search-results').innerHTML = terms.length || searchKind ? itemRows(pinned) : '';
}

function missing() {
  return wrap(head('این صفحه پیدا نشد') + button('بازگشت به خانه', '#/'));
}

const navigation = { home, lessons, map: mapPage, reference, read: article, quizzes, quiz: quizPage,
  progress: progressPage, search: searchPage };

async function renderRoute() {
  const version = ++renderVersion;
  try {
    const data = await index;
    if (version !== renderVersion) return;
    const [page = 'home', ...segments] = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean)
      .map(decodeURIComponent);
    if (page !== 'quiz') quizSession = undefined;
    const renderPage = Object.hasOwn(navigation, page) ? navigation[page] : missing;
    const markup = await renderPage(data, page === 'map' ? segments : segments[0], version);
    if (version !== renderVersion) return;
    app.innerHTML = markup;
    if (page === 'search') {
      const query = app.querySelector('#query');
      query.value = segments[0] || '';
      refreshSearch(data, query.value);
    }
    const title = app.querySelector('h1')?.textContent;
    document.title = page === 'home' || !title ? 'نقشهٔ فلسفه' : title + ' | نقشهٔ فلسفه';
    document.querySelectorAll('.nav-link[data-route]').forEach(link => {
      const active = link.dataset.route === ({ read: 'reference', quiz: 'quizzes' }[page] || page);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    window.scrollTo(0, 0);
  } catch (error) {
    if (version !== renderVersion) return;
    console.error(error);
    app.innerHTML = wrap(head('بارگذاری کامل نشد') + '<p class="notice">صفحه را دوباره بارگذاری کن.</p>');
  }
}

app.addEventListener('click', async event => {
  const target = event.target.closest('button');
  if (!target) return;
  if (target.hasAttribute('data-map-reset')) {
    const layer = target.closest('.map-page-art').querySelector('.map-canvas');
    moveMap(layer, 0, 0);
    return;
  }
  if (target.hasAttribute('data-kind')) {
    searchKind = target.dataset.kind;
    app.querySelectorAll('[data-kind]').forEach(button =>
      button.setAttribute('aria-pressed', String(button.dataset.kind === searchKind)));
    const search = app.querySelector('#query');
    if (search) refreshSearch(await index, search.value);
    return;
  }
  if (target.dataset.mark) {
    const id = target.dataset.mark;
    if (progress.read[id]) delete progress.read[id];
    else progress.read[id] = Date.now();
    saveProgress();
    target.setAttribute('aria-pressed', String(Boolean(progress.read[id])));
    target.textContent = progress.read[id] ? 'خوانده شد ✓' : 'علامت‌گذاری به‌عنوان خوانده‌شده';
    return;
  }
  if (target.hasAttribute('data-inline-answer')) {
    const group = target.closest('.inline-question');
    const correct = Number(group.dataset.correct);
    const selected = Number(target.dataset.inlineAnswer);
    group.querySelectorAll('[data-inline-answer]').forEach(answer => {
      answer.disabled = true;
      if (Number(answer.dataset.inlineAnswer) === correct) {
        answer.classList.add('correct');
        answer.setAttribute('aria-label', 'پاسخ درست: ' + answer.textContent);
      }
    });
    if (selected !== correct) {
      target.classList.add('wrong');
      target.setAttribute('aria-label', 'پاسخ نادرست: ' + target.textContent);
    }
    const feedback = group.querySelector('.quiz-feedback');
    feedback.querySelector('strong').textContent = selected === correct ? 'درست پاسخ دادی.' : 'این گزینه نادرست بود.';
    feedback.hidden = false;
    feedback.focus({ preventScroll: true });
    return;
  }
  if (!quizSession) return;
  const { data, answers, offset } = quizSession;
  if (target.hasAttribute('data-quiz-answer') && answers[offset] === undefined) {
    answers[offset] = Number(target.dataset.quizAnswer);
    app.innerHTML = quizMarkup(quizSession);
    app.querySelector('.quiz-feedback')?.focus({ preventScroll: true });
  } else if (target.hasAttribute('data-quiz-next') && answers[offset] !== undefined) {
    if (offset + 1 === data.questions.length) {
      const score = answers.filter((answer, index) => answer === data.questions[index].correct).length;
      progress.quizzes[data.id] = { best: Math.max(progress.quizzes[data.id]?.best || 0, score), last: score, at: Date.now() };
      saveProgress();
      quizSession.done = true;
    } else quizSession.offset += 1;
    app.innerHTML = quizMarkup(quizSession);
    app.querySelector('.quiz-card h2')?.focus({ preventScroll: true });
  } else if (target.hasAttribute('data-quiz-restart')) {
    quizSession = startQuiz(quizSession.record);
    app.innerHTML = quizMarkup(quizSession);
    app.querySelector('.quiz-card h2')?.focus({ preventScroll: true });
  }
});

app.addEventListener('input', async event => {
  if (event.target.id === 'query') refreshSearch(await index, event.target.value);
});

app.addEventListener('submit', event => {
  if (!event.target.hasAttribute('data-search-form')) return;
  event.preventDefault();
  const value = app.querySelector('#query').value.trim();
  location.hash = value ? route('search', value) : '#/search';
});

function moveMap(layer, x, y) {
  layer.dataset.x = x;
  layer.dataset.y = y;
  layer.style.transform = 'translate(' + x + 'px, ' + y + 'px)';
}

app.addEventListener('pointerdown', event => {
  const stage = event.target.closest('.map-page-art .map-stage');
  if (!stage || event.button !== 0 || event.target.closest('a, button')) return;
  const layer = stage.querySelector('.map-canvas');
  stage.setPointerCapture(event.pointerId);
  stage.classList.add('is-panning');
  mapDrag = { stage, layer, id: event.pointerId, x: event.clientX, y: event.clientY,
    baseX: Number(layer.dataset.x || 0), baseY: Number(layer.dataset.y || 0) };
});

app.addEventListener('pointermove', event => {
  if (mapDrag?.id !== event.pointerId) return;
  const clamp = (size, value) => Math.round(Math.max(-size, Math.min(size, value)));
  moveMap(mapDrag.layer, clamp(mapDrag.stage.clientWidth * .5, mapDrag.baseX + event.clientX - mapDrag.x),
    clamp(mapDrag.stage.clientHeight * .5, mapDrag.baseY + event.clientY - mapDrag.y));
});

function endMapDrag(event) {
  if (mapDrag?.id !== event.pointerId) return;
  mapDrag.stage.classList.remove('is-panning');
  mapDrag = undefined;
}
app.addEventListener('pointerup', endMapDrag);
app.addEventListener('pointercancel', endMapDrag);
app.addEventListener('lostpointercapture', endMapDrag);

window.addEventListener('hashchange', renderRoute);
renderRoute();
