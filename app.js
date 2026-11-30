import { mapPath, mountMap } from './map.js?v=2';

const app = document.querySelector('#app');
const index = fetch(new URL('./data/index.json?v=2', import.meta.url)).then(readJson);
const progressKey = 'philosophy-fa-progress-1';
const number = new Intl.NumberFormat('fa-IR');
const persianOrder = new Intl.Collator('fa-IR');
const names = {
  lesson: 'درس', concept: 'اصطلاح', thinker: 'متفکر', text: 'متن کلیدی', debate: 'بحث', quiz: 'آزمون',
  section: 'بخش', branch: 'آزمون شاخه', theme: 'میان‌شاخه‌ای',
};
const referenceCards = [
  ['text', 'متن‌های کلیدی', 'منابع دست‌اول همراه با زمینه، خلاصه، استدلال اصلی و گزیده‌هایی به قلم نویسنده.', 'اصل آثار را بخوان'],
  ['thinker', 'متفکران', 'فیلسوف‌ها، دلیل شهرتشان، ایده‌هایی که شکل دادند و منابعی برای مطالعهٔ بیشتر.', 'با متفکران آشنا شو'],
  ['concept', 'واژه‌نامه', 'تعریف روشن و سادهٔ اصطلاحات کلیدی، هر کدام همراه با یک مثال.', 'معنی یک اصطلاح را پیدا کن'],
  ['era', 'خط زمانی', 'مروری تعاملی بر دوره‌های فلسفه، از پیشاسقراطیان تا امروز.', 'دوره‌ها را مرور کن'],
  ['debate', 'بحث‌ها', 'پرسش‌های بزرگ و حل‌نشدهٔ فلسفه، همراه با مهم‌ترین دیدگاه‌های رقیب.', 'دیدگاه‌های رقیب را ببین'],
  ['map', 'نقشهٔ مفاهیم', 'نقشه‌ای تعاملی که با انتخاب هر شاخه، ایده‌های زیر آن نمایان می‌شوند.', 'روی نقشه کاوش کن'],
];
const landingBranchSummaries = {
  metaphysics: 'چه چیزهایی وجود دارند و واقعیت در بنیادی‌ترین سطح چگونه است؟ هستی، ذهن، زمان و اختیار.',
  epistemology: 'معرفت چیست، چطور به دستش می‌آوریم و تا کجا می‌شود به شک پاسخ داد؟',
  'ethics-meta-ethics': 'چگونه باید رفتار کنیم و ادعاهای اخلاقی اساساً چه معنایی دارند؟',
  logic: 'اصول استدلال و نتیجه‌گیریِ معتبر.',
  'political-philosophy': 'عدالت، اقتدار، آزادی، حقوق و دولت.',
};
let renderVersion = 0;
let exercise;
let storageAvailable = true;
let progress = loadProgress();
let releaseMap;
let courseOpen;

function readJson(response) {
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response.json();
}

function loadProgress() {
  let saved;
  try {
    saved = localStorage.getItem(progressKey);
  } catch {
    storageAvailable = false;
    return { read: {}, quizzes: {} };
  }
  try {
    const value = JSON.parse(saved);
    if (value?.read && value?.quizzes) return value;
  } catch {
    // Ignore unreadable saved data.
  }
  return { read: {}, quizzes: {} };
}

function saveProgress() {
  try { localStorage.setItem(progressKey, JSON.stringify(progress)); } catch { storageAvailable = false; }
}

function recordLesson(id) {
  if (storageAvailable) progress = loadProgress();
  if (progress.read[id]) return;
  progress.read[id] = Date.now();
  saveProgress();
}

function recordScore(id, score, total) {
  if (storageAvailable) progress = loadProgress();
  const previous = progress.quizzes[id];
  const bestTotal = previous?.bestTotal || total;
  const improved = !previous || score / total >= previous.best / bestTotal;
  progress.quizzes[id] = {
    best: improved ? score : previous.best,
    bestTotal: improved ? total : bestTotal,
    last: score,
    lastTotal: total,
    attempts: (previous?.attempts ?? (previous ? 1 : 0)) + 1,
    legacyAttempts: previous?.legacyAttempts ?? Boolean(previous && previous.attempts === undefined),
    at: Date.now(),
  };
  saveProgress();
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
function ratio(value, total) { return count(value) + ' از ' + count(total); }
function percentage(value, total) { return Math.round(total ? 100 * value / total : 0); }

function button(label, href, variant = 'primary') {
  return '<a class="button ' + variant + '" href="' + href + '">' + escape(label) + '</a>';
}

function head(title, subtitle = '', trail = '') {
  return '<header class="section-head page-head">' + trail + '<h1>' + escape(title) +
    '</h1>' + (subtitle ? '<p>' + escape(subtitle) + '</p>' : '') + '</header>';
}

function eyebrow(label) {
  return '<div class="eyebrow">' + escape(label) + '</div>';
}

function labelTrail(label, href, detail = '') {
  return '<nav class="breadcrumbs" aria-label="مسیر"><a href="' + href + '">' + escape(label) + '</a>' +
    (detail ? '<span aria-hidden="true">·</span><span>' + escape(detail) + '</span>' : '') + '</nav>';
}

function card(title, summary, href, meta = '', action = '') {
  return '<a class="card" href="' + href + '">' + (meta ? '<span class="pill">' + escape(meta) + '</span>' : '') +
    '<h3>' + escape(title) + '</h3>' + (summary ? '<p>' + escape(summary) + '</p>' : '') +
    (action ? '<span class="card-action">' + escape(action) + ' <span aria-hidden="true">←</span></span>' : '') + '</a>';
}

function wrap(inner) { return '<div class="container page-content">' + inner + '</div>'; }

function pageEnd(label = 'بازگشت به خانه', href = '#/') {
  return '<div class="page-end"><a href="' + href + '"><span aria-hidden="true">→</span> ' + escape(label) + '</a></div>';
}

function metrics(entries, label) {
  return '<div class="metrics" aria-label="' + escape(label) + '">' + entries.map(([value, name]) =>
    '<div><strong>' + escape(value) + '</strong><span>' + escape(name) + '</span></div>').join('') + '</div>';
}
function home(data) {
  const stats = [
    [data.metrics.thinkers, 'فیلسوف'],
    [data.metrics.curriculum, 'درس'],
    [data.metrics.questions, 'پرسش آزمون'],
    [Object.values(data.items).filter(item => item.kind === 'text').length, 'متن کلیدی'],
  ];
  const waysIn = [
    ['درس‌ها', 'در هر شاخه، مسیری راهنما از مبانی تا موضوع‌های تخصصی‌تر.', '#/lessons'],
    ['مرجع', 'متن‌ها، فیلسوف‌ها، واژه‌نامه، خط زمانی و بحث‌های بزرگ فلسفه.', '#/reference'],
    ['آزمون‌ها', 'برای هر پاسخ بازخورد فوری بگیر و امتیازت را در پایان ببین.', '#/quizzes'],
    ['خط زمانی', 'دوره‌ها را از پیشاسقراطیان تا امروز دنبال کن.', route('reference', 'era')],
    ['جست‌وجو', 'هر درس، متن، فیلسوف، مفهوم یا بحثی را پیدا کن.', '#/search'],
    ['پیشرفت', 'درس‌های خوانده‌شده و امتیاز آزمون‌هایت را دنبال کن.', '#/progress'],
  ];
  const branches = data.branches.map(branch => {
    const lessons = branch.units.reduce((total, unit) => total + unit.items.length, 0);
    return card(branch.title, landingBranchSummaries[branch.id] || branch.summary,
      route('lessons', branch.id), count(lessons) + ' درس · ' + count(branch.units.length) + ' بخش');
  });
  return wrap(`
    <header class="hero">
      <div class="hero-title">
        <p class="eyebrow">تعاملی‌ترین دانشنامهٔ فلسفه در جهان</p>
        <h1>هر ایدهٔ بزرگ،<br><span>روی نقشه.</span></h1>
      </div>
      <div class="hero-copy">
        <p class="hero-description">
          درس‌های راهنما، متن‌های اصلی، ${count(data.metrics.thinkers)} فیلسوف و نقشه‌ای زنده از مفاهیم،
          از بزرگ‌ترین پرسش‌های هستی تا ظریف‌ترین تمایزها. آزادانه کاوش کن و عمیق‌تر بفهم.
        </p>
        <div class="hero-actions">
          ${button('کاوش در نقشه', '#map')}
          ${button('شروع یادگیری', '#/lessons', 'secondary')}
        </div>
      </div>
    </header>
    <section id="map" class="home-section home-map" aria-labelledby="home-map-title">
      <header class="home-heading">
        <p class="eyebrow">نقشهٔ ایده‌ها</p>
        <h2 id="home-map-title" tabindex="-1">یک نقشهٔ زنده که با هر انتخاب گسترش پیدا می‌کند</h2>
        <p class="home-lead">
          از پنج شاخه شروع کن. روی هر گره بزن تا ایده‌های زیر آن نمایان شوند.
          شاخه‌های باز روی نقشه می‌مانند و کم‌کم شبکهٔ بزرگ‌تری می‌سازند.
          روی گرهٔ باز دوباره بزن تا جمع شود یا نقشه را بکش و بخش‌های دیگرش را ببین.
        </p>
      </header>
      <div class="map-explorer"></div>
    </section>
    <section class="home-section" aria-labelledby="home-branches-title">
      <header class="home-heading">
        <p class="eyebrow">پنج شاخه</p>
        <h2 id="home-branches-title">فلسفه به چه شاخه‌هایی تقسیم می‌شود؟</h2>
      </header>
      <div class="card-grid branch-index">${branches.join('')}</div>
    </section>
    <div class="metrics home-metrics" aria-label="محتوای سایت">
      ${stats.map(([value, label]) =>
        '<div><strong>' + count(value) + '</strong><span>' + label + '</span></div>').join('')}
    </div>
    <section class="home-section" aria-labelledby="home-ways-title">
      <header class="home-heading">
        <p class="eyebrow">از هرجا شروع کن</p>
        <h2 id="home-ways-title">راه‌های شروع</h2>
      </header>
      <div class="card-grid home-ways">${waysIn.map(entry => card(...entry)).join('')}</div>
    </section>`);
}

function curriculumIDs(branch) {
  return [...new Set(branch.units.flatMap(unit => unit.items))];
}

function courseStop(href, title, summary, label, visited = false) {
  return '<li><a class="course-stop" href="' + href + '">' +
    '<span class="course-marker"' + (visited || /^\p{N}/u.test(label) ? ' aria-hidden="true"' : '') + '>' +
    (visited ? '✓' : escape(label)) + '</span>' +
    '<div><strong>' + escape(title) + '</strong><span>' + escape(summary) + '</span></div>' +
    (visited ? '<span class="pill">خوانده‌شده</span>' : '') + '</a></li>';
}

function lessons(data, id) {
  const openBranch = id || data.branches[0].id;
  if (!data.branches.some(branch => branch.id === openBranch)) return missing();
  const completion = ids => ratio(ids.filter(key => progress.read[key]).length, ids.length) + ' خوانده‌شده';
  const content = data.branches.map((branch, branchIndex) => `
    <details class="course-branch" id="branch-${branch.id}" ${
      (id === branch.id || (courseOpen ? courseOpen.has('branch-' + branch.id) : branch.id === openBranch)) ? 'open' : ''}>
      <summary class="course-summary">
        <span class="course-marker" aria-hidden="true">${count(branchIndex + 1)}</span>
        <span class="course-caption"><strong>${escape(branch.title)}</strong><small>${escape(branch.summary)}</small></span>
        <span class="pill">${completion(curriculumIDs(branch))}</span>
      </summary>
      <div class="course-units">
        ${branch.units.map(unit => `
          <details class="course-unit" id="unit-${unit.id}" ${courseOpen?.has('unit-' + unit.id) ? 'open' : ''}>
            <summary class="course-summary">
              <span class="course-caption"><strong>${escape(unit.title)}</strong><small>${escape(unit.summary)}</small></span>
              <span class="pill">${completion(unit.items)}</span>
            </summary>
            <ol class="course-stops">
              ${unit.items.map((key, position) => {
                const item = data.items[key];
                return courseStop(itemRoute(key), item.title, item.summary, count(position + 1), Boolean(progress.read[key]));
              }).join('')}
              ${courseStop(quizRoute(unit.quizId), unit.title + ' · آزمون بخش',
                count(data.quizzes[unit.quizId].questionCount) + ' پرسش دربارهٔ ارتباط مفاهیم بالا.', 'آزمون')}
            </ol>
          </details>`).join('')}
        <ul class="course-stops branch-checkpoint">
          ${courseStop(quizRoute(branch.quizId), checkpointTitle(branch.title),
            'هرچه در این شاخه آموخته‌ای محک بزن.', 'آزمون شاخه')}
        </ul>
      </div>
    </details>`).join('');
  return wrap(head('درس‌ها',
    'یک دورهٔ کامل، شاخه‌به‌شاخه. هر شاخه از مبانی شروع می‌شود و از ایده‌های کلی به مفاهیم خاص‌تر می‌رسد. هر مفهوم درس خودش را دارد. برای شروع روی یکی از درس‌ها بزن. درس‌هایی که خوانده‌ای تیک می‌خورند.') +
    '<div class="course-outline">' + content + '</div>' + pageEnd());
}

function mapPage(_data, path) {
  if (!path) return missing();
  return wrap(head('نقشهٔ مفاهیم',
    'برای باز یا بسته کردن، روی شاخه بزن. می‌توانی چند شاخه را باز بگذاری و نقشه را برای دیدن بخش‌های دیگر بکشی.') +
    '<div class="map-explorer"></div>');
}

function reference(data, kind) {
  if (kind === 'era') return timeline(data);
  if (kind === 'concept') return glossary(data);
  if (['text', 'thinker'].includes(kind)) return referenceByEra(data, kind);
  if (kind === 'debate') return debates(data);
  if (kind === 'map') return mapPage(data, [data.map]);
  if (kind) return missing();
  return wrap(head('هرچه می‌خواهی پیدا کن',
    'متن‌های دست‌اول، فیلسوف‌ها، واژه‌نامه‌ای به زبان ساده، دوره‌های اندیشه و بحث‌های بزرگ فلسفه. هر مدخل به درس‌های مرتبط و نقشهٔ ایده‌ها پیوند دارد.',
    eyebrow('کتابخانهٔ مرجع')) +
    '<div class="card-grid reference-grid">' + referenceCards.map(([id, title, description, action]) =>
      card(title, description, id === 'map' ? '#map' : route('reference', id), '', action)).join('') + '</div>' + pageEnd());
}

function referenceByEra(data, kind) {
  const thinkers = kind === 'thinker';
  const records = Object.values(data.items);
  const content = records.filter(record => record.kind === 'era').map(era => {
    const entries = records.filter(record => record.kind === kind && record.eraId === era.id);
    if (!entries.length) return '';
    if (thinkers) entries.sort((a, b) => a.birthYear - b.birthYear);
    const cards = entries.map(item => {
      const byline = thinkers ? item.dates : [data.items[item.authorId]?.title, item.dates].filter(Boolean).join(' · ');
      const label = thinkers ? '' : item.primary ? 'منبع دست‌اول' : 'تحلیل تفصیلی';
      return '<a class="card reference-entry" href="' + itemRoute(item.id) + '">' +
        (label ? '<span class="pill">' + label + '</span>' : '') + '<h3>' + escape(item.title) + '</h3>' +
        (byline ? '<span class="reference-byline">' + escape(byline) + '</span>' : '') +
        '<p>' + escape(item.summary) + '</p></a>';
    });
    return '<section class="home-section"><header class="subsection-head"><h2>' + escape(era.title) + '</h2>' +
      (thinkers ? '<span>' + escape(era.dates) + '</span>' : '') + '</header>' +
      '<div class="card-grid catalog-grid">' + cards.join('') + '</div></section>';
  }).join('');
  const introduction = thinkers
    ? 'فیلسوف‌های برجسته، زمان زندگی و دلیل شهرتشان. روی نام هر فیلسوف بزن تا بیشتر درباره‌اش بخوانی و آثار و درس‌های مرتبط را ببینی.'
    : 'کتابخانه‌ای از منابع دست‌اول. در هر مدخل، زمینه، خلاصه‌ای کوتاه و استدلال محوری اثر را می‌خوانی.';
  return wrap(head(thinkers ? 'متفکران' : 'متن‌های کلیدی', introduction) +
    content + pageEnd('بازگشت به مرجع', '#/reference'));
}

function branchFor(data, item) {
  return data.branches.find(branch => branch.id === item.branchIds?.[0]);
}

function glossary(data) {
  const terms = Object.values(data.items).filter(item => item.kind === 'concept')
    .sort((a, b) => persianOrder.compare(a.title, b.title));
  const controls = '<div class="toolbar glossary-tools" aria-label="پالایش واژه‌نامه">' +
    [['', 'همه'], ...data.branches.map(branch => [branch.id, branch.title])].map(([id, title]) =>
      '<button class="chip" type="button" data-glossary-branch="' + id + '" aria-pressed="' + !id + '">' +
      escape(title) + '</button>').join('') +
    '<input class="search-input" type="search" id="glossary-query" aria-label="پالایش مفاهیم" placeholder="مفاهیم را پالایش کن…"></div>';
  const cards = terms.map(item => {
    const branch = branchFor(data, item);
    const firstSentence = item.summary?.match(/^.*?[.!؟](?:\s|$)/)?.[0].trim() || item.summary;
    return '<div class="glossary-entry" data-branch="' + (branch?.id || '') + '" data-filter="' +
      escape(normalize([item.title, item.originalTitle, item.summary].join(' '))) + '">' +
      card(item.title, firstSentence, itemRoute(item.id), branch?.title, 'باز کردن درس') + '</div>';
  });
  return wrap(head('واژه‌نامه', 'تعریف سادهٔ اصطلاحات کلیدی به ترتیب الفبا. هر اصطلاح به جایی پیوند دارد که آن ایده مطرح می‌شود.') +
    controls + '<p id="glossary-count" class="results-count" role="status">' + count(terms.length) + ' مفهوم</p>' +
    '<div class="card-grid glossary-grid">' + cards.join('') + '</div>' + pageEnd('بازگشت به مرجع', '#/reference'));
}

function filterGlossary() {
  const branch = app.querySelector('[data-glossary-branch][aria-pressed="true"]').dataset.glossaryBranch;
  const query = normalize(app.querySelector('#glossary-query').value);
  let visible = 0;
  for (const entry of app.querySelectorAll('.glossary-entry')) {
    entry.hidden = Boolean(branch && entry.dataset.branch !== branch) || !entry.dataset.filter.includes(query);
    if (!entry.hidden) visible += 1;
  }
  app.querySelector('#glossary-count').textContent = count(visible) + ' مفهوم';
}

function timeline(data, selected) {
  const eras = Object.values(data.items).filter(item => item.kind === 'era');
  const selectedId = selected || eras[0].id;
  const tablist = eras.map((era, pos) =>
    '<button class="era-tab" type="button" role="tab" id="era-tab-' + pos + '" aria-controls="era-panel-' + pos +
    '" aria-selected="' + (era.id === selectedId) + '" tabindex="' + (era.id === selectedId ? '0' : '-1') + '"><strong>' +
    escape(era.title) + '</strong><span>' + escape(era.dates) + '</span></button>').join('');
  const panels = eras.map((era, pos) =>
    '<section class="panel era-panel" role="tabpanel" id="era-panel-' + pos + '" aria-labelledby="era-tab-' + pos +
    '" tabindex="0"' + (era.id === selectedId ? '' : ' hidden') + '><h2>' + escape(era.title) + '</h2>' +
    '<p class="reference-byline">' + escape(era.dates) + '</p><p>' + escape(era.summary) + '</p>' +
    '<h3>متفکران این دوره</h3><ul class="era-thinkers">' + (era.related || []).map(id =>
      '<li><a href="' + itemRoute(id) + '">' + escape(data.items[id].title) + '</a></li>').join('') + '</ul></section>').join('');
  return wrap(head('خط زمانی فلسفه', 'دوره‌ای را انتخاب کن تا ببینی چه زمانی را در بر می‌گیرد و متفکران آن دوره چه کسانی بودند.') +
    '<div class="era-tabs" role="tablist" aria-label="دوره‌ها">' + tablist + '</div>' + panels +
    pageEnd('بازگشت به مرجع', '#/reference'));
}

function selectEra(tab) {
  for (const sibling of tab.parentElement.querySelectorAll('[role="tab"]')) {
    const selected = sibling === tab;
    sibling.setAttribute('aria-selected', String(selected));
    sibling.tabIndex = selected ? 0 : -1;
    document.getElementById(sibling.getAttribute('aria-controls')).hidden = !selected;
  }
}

function debates(data) {
  const cards = Object.values(data.items).filter(item => item.kind === 'debate').map(item =>
    card(item.title, item.summary, itemRoute(item.id), branchFor(data, item)?.title, count(item.positionCount) + ' دیدگاه'));
  return wrap(head('بحث‌ها', 'پرسش‌های دیرپای فلسفه همراه با دیدگاه‌های اصلی و رقیب، در کنار یکدیگر.') +
    '<div class="card-grid debate-index">' + cards.join('') + '</div>' + pageEnd('بازگشت به مرجع', '#/reference'));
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

const relatedGroups = {
  lesson: [['thinker', 'متفکران'], ['text', 'متن‌های کلیدی'], ['concept', 'اصطلاحات'], ['debate', 'بحث‌ها']],
  concept: [['thinker', 'متفکران کلیدی'], ['debate', 'بحث‌ها'], ['text', 'متن‌های کلیدی'], ['lesson', 'درس‌های کامل'], ['concept', 'مفاهیم']],
  text: [['thinker', 'متفکران'], ['lesson', 'درس‌ها'], ['concept', 'مفاهیم']],
  thinker: [['text', 'متن‌های کلیدی'], ['lesson', 'درس‌ها'], ['concept', 'اصطلاحات'], ['debate', 'بحث‌ها']],
  debate: [['thinker', 'متفکران'], ['lesson', 'درس‌ها'], ['concept', 'اصطلاحات']],
};

function relatedSection(data, detail) {
  const related = (detail.related || []).map(id => data.items[id]);
  const labels = relatedGroups[detail.kind];
  const groups = labels.map(([kind, label]) => {
    const links = related.filter(item => item.kind === kind).map(item =>
      '<a href="' + itemRoute(item.id) + '">' + escape(item.title) + '</a>');
    return links.length ? '<div><dt>' + label + '</dt><dd>' + links.join('، ') + '</dd></div>' : '';
  });
  if (detail.kind !== 'concept' && detail.tags?.length) {
    groups.push('<div><dt>برچسب‌ها</dt><dd>' + tagLinks(detail.tags) + '</dd></div>');
  }
  return groups.some(Boolean) ? '<section class="related"><h2>مطالب مرتبط</h2><dl>' + groups.join('') + '</dl></section>' : '';
}

function tagLinks(tags) {
  return tags.map(tag => '<a href="' + route('search', tag) + '">' + escape(tag) + '</a>').join('، ');
}

function curriculumNav(data, id) {
  const order = data.branches.flatMap(curriculumIDs);
  const position = order.indexOf(id);
  if (position === -1) return '';
  return '<nav class="reading-nav" aria-label="درس قبل و بعد">' + [
    [order[position - 1], 'درس قبلی'], [order[position + 1], 'درس بعدی'],
  ].filter(([key]) => key).map(([key, label]) => '<a href="' + itemRoute(key) + '"><span>' +
    label + '</span><strong>' + escape(data.items[key].title) + '</strong></a>').join('') + '</nav>';
}

function debateBody(blocks, positionCount) {
  const starts = blocks.map((block, index) => block.type === 'heading' ? index : -1).filter(index => index !== -1);
  const positions = starts.slice(0, positionCount).map((start, position) =>
    '<section class="panel"><h3>' + escape(blocks[start].text) + '</h3>' +
    renderBlocks(blocks.slice(start + 1, starts[position + 1])) + '</section>').join('');
  return renderBlocks(blocks.slice(0, starts[0])) + '<h2>دیدگاه‌های اصلی</h2><div class="position-grid">' +
    positions + '</div>' + renderBlocks(blocks.slice(starts[positionCount]));
}

async function article(data, id, version) {
  if (!Object.hasOwn(data.items, id)) return missing();
  const meta = data.items[id];
  if (meta.kind === 'era') return timeline(data, id);
  const detail = await fetch(new URL('./data/entries/' + encodeURIComponent(meta.file) + '.json', import.meta.url)).then(readJson);
  if (version !== renderVersion) return '';
  const concept = meta.kind === 'concept';
  const lesson = meta.kind === 'lesson';
  const branch = data.branches.find(branch => branch.units.some(unit => unit.items.includes(id))) || branchFor(data, detail);
  const unit = branch?.units.find(unit => unit.items.includes(id));
  const category = referenceCards.find(([key]) => key === meta.kind);
  const author = meta.kind === 'text' ? data.items[meta.authorId] : undefined;
  const byline = [author?.title, detail.dates].filter(Boolean).join(' · ');
  const areas = meta.kind === 'thinker'
    ? data.branches.filter(branch => detail.branchIds?.includes(branch.id)).map(branch => branch.title).join(' · ')
    : '';
  const trail = lesson
    ? '<div class="breadcrumbs"><span>' + escape(branch?.title) + '</span><span aria-hidden="true">·</span><a href="#/lessons">همهٔ درس‌ها</a></div>'
    : concept
      ? labelTrail('درس‌ها', '#/lessons', [branch?.title, unit?.title].filter(Boolean).join(' ‹ '))
      : labelTrail(category[1], route('reference', category[0]), author?.title);
  const back = lesson ? ['بازگشت به همهٔ درس‌ها', '#/lessons'] : concept ? ['بازگشت به واژه‌نامه', '#/reference/concept'] :
    ['بازگشت به ' + category[1], route('reference', category[0])];
  const sectionQuiz = detail.quizIds?.find(key => data.quizzes[key].kind === 'section');
  const links = (detail.refs || []).filter(ref => safeUrl(ref.url));
  exercise = detail.inlineQuestions?.length
    ? { id: concept ? detail.quizIds[0] : null, kind: concept ? 'concept' : 'subset', questions: detail.inlineQuestions }
    : undefined;
  return wrap('<article class="article' + (meta.kind === 'debate' ? ' article-debate' : '') + '">' +
    head(detail.title, byline ? '' : detail.summary, trail) +
    (byline ? '<div class="article-introduction"><p class="reference-byline">' + escape(byline) + '</p>' +
      (areas ? '<p class="reference-byline">' + escape(areas) + '</p>' : '') +
      (detail.summary ? '<p class="lead">' + escape(detail.summary) + '</p>' : '') + '</div>' : '') +
    '<div class="article-body">' + (meta.kind === 'debate' ? debateBody(detail.blocks, meta.positionCount) : renderBlocks(detail.blocks)) + '</div>' +
    (exercise ? '<section><h2>' + (concept ? 'خودت را محک بزن' : 'فهمت را بسنج') + '</h2>' +
      (concept ? '<p class="home-lead">آزمونی کوتاه دربارهٔ این مفهوم. بلافاصله می‌بینی هر پاسخ درست است یا نه.</p>' : '') +
      exerciseMarkup(exercise) + '</section>' : '') +
    (sectionQuiz ? '<p class="article-link"><a href="' + quizRoute(sectionQuiz) + '">آزمون کامل این بخش را انجام بده <span aria-hidden="true">←</span></a></p>' : '') +
    (concept ? '<section><h2>جایگاه این مفهوم</h2><p>' + (detail.tags?.length ? 'موضوع‌های مرتبط با این مفهوم ' + tagLinks(detail.tags) + ' هستند. ' : '') +
      'در <a href="#map">نقشهٔ تعاملی</a> ببین این مفهوم چه پیوندی با ایده‌های دیگر دارد.</p></section>' : '') +
    relatedSection(data, detail) + (concept ? curriculumNav(data, id) : '') +
    '<footer class="article-source"><h2>منابع</h2>' +
    (safeUrl(detail.sourceUrl) ? '<p><a href="' + safeUrl(detail.sourceUrl) + '">متن مبنا در نوئسیس</a></p>' : '') +
    (links.length ? '<ul>' + links.map(ref => '<li><a dir="auto" href="' + safeUrl(ref.url) + '">' +
      escape(ref.title) + '</a></li>').join('') + '</ul>' : '') + '</footer>' + pageEnd(...back) + '</article>');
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

function checkpointTitle(branchName) {
  return 'آزمون پایانی ' + branchName;
}

function quizTitle(quiz) {
  if (quiz.kind === 'branch') return checkpointTitle(quiz.title);
  if (quiz.kind === 'concept') return quiz.title + ' · خودآزمایی';
  return quiz.title;
}

function quizCard(quiz) {
  const record = progress.quizzes[quiz.id];
  const total = quiz.questionCount;
  const bestTotal = record?.bestTotal || total;
  const best = record ? 'بهترین نمره ' + ratio(record.best, bestTotal) : 'هنوز انجام نداده‌ای';
  return `<a class="card quiz-link" href="${quizRoute(quiz.id)}">
    <span class="pill">${quiz.kind === 'branch' ? 'آزمون پایانی' : names[quiz.kind]}</span>
    <span class="quiz-link-title">${escape(quiz.title)}</span>
    ${quiz.kind === 'branch' ? '' : '<p>' + escape(quiz.summary) + '</p>'}
    <div class="quiz-link-meta">
      <span>${quiz.kind === 'branch' ? 'تا ' : ''}${count(total)} پرسش</span>
      <span class="score-state${record?.best === bestTotal ? ' is-perfect' : ''}">${best}</span>
    </div>
  </a>`;
}

function quizzes(data) {
  const sectionQuizzes = data.branches.flatMap(branch => branch.units.map(unit => data.quizzes[unit.quizId]));
  const themed = Object.values(data.quizzes).filter(quiz => quiz.kind === 'theme');
  const aced = [...sectionQuizzes, ...themed].filter(quiz => {
    const result = progress.quizzes[quiz.id];
    return result?.best === (result?.bestTotal || quiz.questionCount);
  }).length;
  return wrap(head('میدان آزمون',
    'پس از هر پاسخ، همان لحظه می‌بینی درست جواب داده‌ای یا نه و چرا. در پایان نمره‌ات را می‌بینی. دامنهٔ آزمون‌ها هرچه پایین‌تر بروی گسترده‌تر می‌شود. از یک بخشِ یک شاخه شروع می‌کنی، بعد یک شاخهٔ کامل و سرانجام کل فلسفه را مرور می‌کنی.',
    eyebrow('خودت را محک بزن')) +
    metrics([[count(sectionQuizzes.length), 'آزمون بخش'], [count(data.branches.length), 'آزمون پایانی'],
      [count(themed.length), 'چالش موضوعی'], [count(aced), 'با نمرهٔ کامل']], 'نمای کلی آزمون‌ها') + `
    <section class="home-section quiz-family" id="section-quizzes">
      <h2>آزمون‌های بخش‌ها</h2>
      <p class="home-lead">برای هر بخش از <a href="#/lessons">برنامهٔ درسی</a> یک آزمون هست. هر پرسش دو یا چند مفهوم را در همان بخش به هم پیوند می‌دهد تا بسنجی چطور ایده‌هایی را که جداگانه خوانده‌ای کنار هم می‌گذاری. <em>درس هر مفهوم هم در پایان یک پرسش جداگانه دارد.</em></p>
      ${data.branches.map(branch => `<section class="quiz-branch-group">
        <h3>${escape(branch.title)}</h3>
        <div class="card-grid">${branch.units.map(unit => quizCard(data.quizzes[unit.quizId])).join('')}</div>
      </section>`).join('')}
    </section>
    <section class="home-section quiz-family" id="branch-quizzes">
      <h2>آزمون‌های پایانی شاخه‌ها</h2>
      <p class="home-lead">آزمونی ترکیبی از تمام مفاهیم یک شاخهٔ فلسفه. با گذراندن هر پنج آزمون، بر نقشه مسلط شو.</p>
      <div class="card-grid">${data.branches.map(branch => quizCard(data.quizzes[branch.quizId])).join('')}</div>
    </section>
    <section class="home-section quiz-family" id="themed-quizzes">
      <h2>چالش‌های موضوعی</h2>
      <p class="home-lead">گسترده‌ترین سطح آزمون‌ها. هر پرسش از دست‌کم دو شاخه می‌آید و می‌سنجد چقدر می‌توانی آموخته‌هایت را در شاخه‌های مختلف به هم پیوند بدهی.</p>
      <div class="card-grid">${themed.map(quizCard).join('')}</div>
    </section>` + pageEnd());
}

async function quizPage(data, id, version) {
  if (!Object.hasOwn(data.quizzes, id)) return wrap(head('آزمون پیدا نشد') + pageEnd('بازگشت به همهٔ آزمون‌ها', '#/quizzes'));
  const meta = data.quizzes[id];
  const record = await fetch(new URL('./data/quizzes/' + encodeURIComponent(meta.file) + '.json', import.meta.url)).then(readJson);
  if (version !== renderVersion) return '';
  exercise = record;
  const branch = record.kind === 'branch';
  const courseBranch = data.branches.find(entry => entry.quizId === id);
  const subtitle = branch
    ? 'آزمونی ترکیبی از مفاهیم ' + record.title + '. هر مفهوم را از روی توصیفش تشخیص بده. پس از هر پاسخ بازخورد می‌گیری و در پایان نمره‌ات را می‌بینی.'
    : '';
  const trail = branch ? labelTrail('درس‌ها', '#/lessons', record.title) : labelTrail('همهٔ آزمون‌ها', '#/quizzes');
  return wrap('<div class="quiz-page">' + head(quizTitle(record), subtitle, trail) + exerciseMarkup(record) +
    (branch ? pageEnd('بازگشت به دوره', route('lessons', courseBranch.id)) : '') +
    pageEnd(branch ? 'همهٔ آزمون‌ها' : 'بازگشت به همهٔ آزمون‌ها', '#/quizzes') + '</div>');
}

function exerciseMarkup(record) {
  return '<div class="exercise" data-exercise>' + exerciseQuestions(record) + '</div>';
}

function exerciseQuestions(record) {
  const questions = record.drawCount ? shuffled(record.questions).slice(0, record.drawCount) : record.questions;
  if (!questions.length) return '<p class="notice">پرسشی برای این آزمون ثبت نشده است.</p>';
  return questions.map((question, position) => {
    const shown = shuffledOptions(question);
    return `<section class="panel quiz-question" data-quiz-question data-correct="${shown.correct}">
      <h3 class="question-prompt" tabindex="-1"><span class="question-number">${count(position + 1)}.</span> ${escape(shown.prompt)}</h3>
      <div class="quiz-options">${shown.options.map((option, choice) =>
        '<button type="button" class="quiz-option" data-answer="' + choice + '">' + escape(option) + '</button>').join('')}</div>
      <div class="notice quiz-feedback" hidden tabindex="-1"><strong></strong>${shown.explanation ?
        '<p>' + escape(shown.explanation) + '</p>' : ''}</div>
    </section>`;
  }).join('') + '<div class="panel quiz-results" hidden role="status"></div>' +
    '<button type="button" class="button secondary" data-quiz-reset>بازنشانی آزمون</button>';
}

function gradeAnswer(chosen) {
  const group = chosen.closest('[data-quiz-question]');
  if (group.dataset.result) return;
  const correct = group.querySelector('[data-answer="' + group.dataset.correct + '"]');
  const right = chosen === correct;
  group.dataset.result = right ? 'correct' : 'wrong';
  correct.classList.add('correct');
  correct.setAttribute('aria-label', 'پاسخ درست، ' + correct.textContent);
  if (!right) {
    chosen.classList.add('wrong');
    chosen.setAttribute('aria-label', 'پاسخ نادرست، ' + chosen.textContent);
  }
  group.querySelectorAll('[data-answer]').forEach(option => { option.disabled = true; });
  const feedback = group.querySelector('.quiz-feedback');
  feedback.querySelector('strong').textContent = right ? 'درست است.' : 'این گزینه درست نیست.';
  feedback.hidden = false;
  feedback.focus();
  const host = group.closest('[data-exercise]');
  const groups = [...host.querySelectorAll('[data-quiz-question]')];
  if (groups.some(question => !question.dataset.result)) return;
  const score = groups.filter(question => question.dataset.result === 'correct').length;
  const total = groups.length;
  const percent = percentage(score, total);
  if (exercise.id) recordScore(exercise.id, score, total);
  const result = host.querySelector('.quiz-results');
  const breakdown = exercise.kind === 'branch' || exercise.kind === 'concept'
    ? '<p>' + (percent === 100 ? 'عالی، همه را درست جواب دادی.' : percent >= 60 ?
      'خوب پاسخ دادی.' : 'درس را مرور کن و دوباره امتحان کن.') + '</p>'
    : '<ol class="answer-summary">' + groups.map(question => '<li><span aria-hidden="true">' +
      (question.dataset.result === 'correct' ? '✓' : '×') + '</span><span class="visually-hidden">' +
      (question.dataset.result === 'correct' ? 'درست، ' : 'نادرست، ') + '</span> ' +
      escape(question.querySelector('.question-prompt').lastChild.textContent.trim()) + '</li>').join('') + '</ol>';
  result.innerHTML = '<p class="quiz-score">نمرهٔ تو ' + ratio(score, total) + ' (' + count(percent) + '٪) است.</p>' + breakdown;
  result.hidden = false;
}

function progressPage(data) {
  const ids = [...new Set(data.branches.flatMap(curriculumIDs))];
  const done = ids.filter(id => progress.read[id]).length;
  const branches = data.branches.map(branch => {
    const items = curriculumIDs(branch);
    return { ...branch, total: items.length, done: items.filter(id => progress.read[id]).length };
  });
  const records = Object.entries(progress.quizzes).filter(([id]) => data.quizzes[id]).sort(([a], [b]) => a.localeCompare(b));
  const aced = records.filter(([id, result]) => result.best === (result.bestTotal || data.quizzes[id].questionCount)).length;
  const checkpoints = branches.filter(branch => progress.quizzes[branch.quizId]).length;
  const percent = percentage(done, ids.length);
  const xp = done * 10 + records.length * 10 + aced * 15;
  const perLevel = 120;
  const level = Math.floor(xp / perLevel) + 1;
  const titles = ['تازه‌کارِ کنجکاو', 'شاگرد', 'جویندهٔ ایده‌ها', 'کارآزموده', 'اهل دیالکتیک', 'فیلسوف', 'حکیم'];
  const achievements = [
    ['قدم اول', 'اولین درس را بخوان.', done >= 1],
    ['آغاز یادگیری', 'ده درس بخوان.', done >= 10],
    ['نمرهٔ کامل', 'در یک آزمون نمرهٔ کامل بگیر.', aced >= 1],
    ['تسلط بر یک شاخه', 'همهٔ درس‌های یک شاخه را بخوان.', branches.some(branch => branch.done === branch.total)],
    ['آزمون پایانی', 'آزمون پایانی یک شاخه را به پایان برسان.', checkpoints >= 1],
    ['نقشه‌نگار', 'همهٔ آزمون‌های پایانی شاخه‌ها را به پایان برسان.', checkpoints === branches.length],
    ['نیمهٔ راه', 'نیمی از دوره را به پایان برسان.', done * 2 >= ids.length],
    ['تا پایان', 'تمام درس‌های دوره را بخوان.', done === ids.length],
  ];
  return wrap((storageAvailable ? '' : '<p class="notice">این مرورگر پیشرفت را ذخیره نمی‌کند. پیشرفتت تا وقتی این صفحه باز است در دسترس می‌ماند.</p>') + `
    <header class="panel journey">
      <div class="journey-level"><strong>${count(level)}</strong><span>سطح</span></div>
      <div class="journey-main">
        <p class="eyebrow">مسیر تو</p>
        <h1>${titles[Math.min(level - 1, titles.length - 1)]}</h1>
        <progress value="${xp % perLevel}" max="${perLevel}" aria-label="پیشرفت تا سطح بعدی"></progress>
        <p>${count(xp)} امتیاز تجربه · ${count(perLevel - xp % perLevel)} امتیاز تا سطح ${count(level + 1)}</p>
      </div>
    </header>
    ${metrics([
      [ratio(done, ids.length), 'درس خوانده‌شده'], [count(aced), 'آزمون با نمرهٔ کامل'],
      [ratio(checkpoints, branches.length), 'آزمون پایانی'], [count(percent) + '٪', 'دورهٔ طی‌شده'],
    ], 'نمای کلی پیشرفت')}
    <section class="home-section">
      <h2>پیشرفت به تفکیک شاخه</h2>
      <div class="panel branch-progress">${branches.map(branch => `
        <div><div><a href="${route('lessons', branch.id)}">${escape(branch.title)}</a> <span>${ratio(branch.done, branch.total)}</span></div>
          <progress value="${branch.done}" max="${branch.total}" aria-label="${escape(branch.title)}"></progress></div>`).join('')}
      </div>
    </section>
    <section class="home-section">
      <h2>دستاوردها</h2>
      <ul class="achievement-grid">${achievements.map(([title, detail, earned]) =>
        '<li class="panel' + (earned ? ' earned' : '') + '"><strong>' + title + '</strong><span>' + detail +
        '</span><small>' + (earned ? '✓ به‌دست‌آمده' : 'کسب‌نشده') + '</small></li>').join('')}</ul>
    </section>
    <section class="home-section">
      <h2>نمره‌های آزمون‌ها</h2>
      ${records.length ? scoresTable(data, records) : '<p class="home-lead">هنوز آزمونی انجام نداده‌ای. در پایان هر درس آزمونی هست. یکی را امتحان کن.</p>'}
    </section>
    <div class="progress-controls"><button type="button" class="button secondary" data-progress-reset>بازنشانی همهٔ پیشرفت</button></div>` +
    pageEnd());
}

function scoresTable(data, records) {
  const rows = records.map(([id, result]) => {
    const quiz = data.quizzes[id];
    const total = quiz.questionCount;
    const approximate = result.attempts === undefined || result.legacyAttempts;
    const attempts = (approximate ? 'دست‌کم ' : '') + count(result.attempts ?? 1);
    const link = quiz.kind === 'concept' ? itemRoute(id) : quizRoute(id);
    return '<tr><th scope="row"><a href="' + link + '">' + escape(quizTitle(quiz)) + '</a></th><td>' +
      ratio(result.best, result.bestTotal || total) + '</td><td>' + ratio(result.last, result.lastTotal || total) +
      '</td><td>' + attempts + '</td></tr>';
  });
  return '<table class="score-table"><thead><tr><th scope="col">آزمون</th><th scope="col">بهترین نمره</th>' +
    '<th scope="col">آخرین نمره</th><th scope="col">تعداد دفعات</th></tr></thead><tbody>' + rows.join('') + '</tbody></table>';
}

function normalize(value) {
  return String(value || '').toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '')
    .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[\u200c\u200dـ]/g, '').replace(/\s+/g, ' ').trim();
}

function searchPage() {
  return wrap('<div class="search-page">' + head('جست‌وجو', 'در درس‌ها، متن‌های کلیدی، متفکران، اصطلاحات واژه‌نامه، بحث‌ها و آزمون‌ها جست‌وجو کن.') +
    '<form class="toolbar search-tools" role="search" data-search-form>' +
    '<input class="search-input" maxlength="160" type="search" id="query" aria-label="جست‌وجو در سایت" autocomplete="off" placeholder="برای جست‌وجو بنویس…">' +
    '</form><div id="search-results" aria-live="polite"></div>' + pageEnd() + '</div>');
}

function refreshSearch(data, query) {
  const terms = normalize(query).split(' ').filter(Boolean);
  const box = app.querySelector('#search-results');
  if (!terms.length) {
    box.innerHTML = '<p class="home-lead">برای جست‌وجو در درس‌ها، متن‌ها، متفکران، اصطلاحات، بحث‌ها و آزمون‌ها عبارتی بنویس.</p>';
    return;
  }
  const items = Object.values(data.items);
  const searchable = ['lesson', 'text', 'thinker', 'concept', 'debate'].flatMap(kind =>
    items.filter(item => item.kind === kind).map(item => {
      const author = data.items[item.authorId];
      return {
        ...item,
        title: author ? item.title + ' · ' + author.title : item.title,
        originalTitle: [item.originalTitle, author?.originalTitle].filter(Boolean).join(' '),
        href: itemRoute(item.id),
      };
    }));
  for (const quiz of Object.values(data.quizzes)) {
    if (quiz.kind === 'concept') continue;
    searchable.push({ ...quiz, kind: 'quiz', title: quizTitle(quiz), href: quizRoute(quiz.id) });
  }
  const matching = searchable.filter(item => {
    const text = normalize([item.title, item.originalTitle, item.summary, names[item.kind],
      item.kind === 'quiz' ? 'quiz' : '', ...(item.tags || [])].join(' '));
    return terms.every(term => text.includes(term));
  });
  box.innerHTML = matching.length ? '<ul class="search-results">' + matching.map(item =>
    '<li><a href="' + item.href + '"><span class="pill">' + names[item.kind] + '</span><strong>' +
      escape(item.title) + '</strong>' + (item.summary ? '<span>' + escape(item.summary) + '</span>' : '') + '</a></li>').join('') +
    '</ul>' : '<p class="home-lead">برای «' + escape(query.trim()) + '» نتیجه‌ای پیدا نشد.</p>';
}

function missing() {
  return wrap(head('این صفحه پیدا نشد') + button('بازگشت به خانه', '#/'));
}

function about() {
  return wrap('<article class="article">' + head('دربارهٔ نقشهٔ فلسفه',
    'دانشنامه‌ای رایگان دربارهٔ فلسفه که یک دورهٔ آموزشی هم هست. هر مفهوم مدخلی برای مراجعه و درسی در یک برنامهٔ درسی دارد. بدون تبلیغ و حساب کاربری.') + `
    <div class="article-body">
      <h2>این سایت چیست؟</h2>
      <p>می‌توانی تعریف یک مفهوم را پیدا کنی، همان مفهوم را در جای خودش در دوره بخوانی و با یک پرسش فهمت را بسنجی. نقشهٔ تعاملی فهرست درس‌هاست و از هر گره می‌توانی به مدخل یا بخش مربوط برسی.</p>
      <h2>چطور ساخته شد؟</h2>
      <p>نسخهٔ اصلی <a href="https://noesisphilosophy.org/about">نوئسیس</a> را عمر عبیدات با کمک هوش مصنوعی ساخت. این سایت ترجمه و اقتباس فارسی آن است. در پایان مدخل‌ها می‌توانی به متن مبنا و منابع ارجاع‌شده دسترسی پیدا کنی.</p>
      <h2>منابع و مجوز</h2>
      <p>گزیده‌های آثار از متن‌ها و ترجمه‌های در مالکیت عمومی آمده‌اند. مدخل‌های «جنس دوم» سیمون دوبووار و «نظریه‌ای در باب عدالت» جان رالز تحلیل اثر را در بر دارند. محتوای اصلی با مجوز <a lang="en" dir="ltr" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> منتشر شده است. این مجوز بازنشر و اقتباس با ذکر منبع را مجاز می‌داند. قلم وزیرمتن با مجوز <a href="./assets/OFL-Vazirmatn.txt">قلم آزاد سیل</a> عرضه می‌شود.</p>
      <h2>حریم خصوصی</h2>
      <p>خود سایت از کوکی، ابزار آمارگیری و حساب کاربری استفاده نمی‌کند. پیشرفت و نمره‌هایت در همین مرورگر می‌مانند. با پاک کردن داده‌های سایت از مرورگر، این سوابق هم پاک می‌شوند.</p>
    </div>` + pageEnd() + '</article>');
}

const navigation = { home, lessons, map: mapPage, reference, read: article, quizzes, quiz: quizPage,
  progress: progressPage, search: searchPage, about };

function showHomeMap() {
  const section = document.getElementById('map');
  if (!section) return false;
  section.scrollIntoView();
  document.getElementById('home-map-title').focus({ preventScroll: true });
  return true;
}

async function renderRoute() {
  const version = ++renderVersion;
  try {
    const isHomeMapAnchor = location.hash === '#map';
    if (isHomeMapAnchor && showHomeMap()) return;
    const data = await index;
    if (version !== renderVersion) return;
    const parts = isHomeMapAnchor ? [] : location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
    const [page = 'home', ...segments] = parts;
    if (app.querySelector('.course-outline')) {
      courseOpen = new Set([...app.querySelectorAll('.course-outline details[open]')].map(detail => detail.id));
    }
    if (storageAvailable) progress = loadProgress();
    const renderPage = Object.hasOwn(navigation, page) ? navigation[page] : missing;
    const path = page === 'map' ? mapPath(data.map, segments) : null;
    const markup = await renderPage(data, page === 'map' ? path : segments[0], version);
    if (version !== renderVersion) return;
    releaseMap?.();
    releaseMap = undefined;
    app.innerHTML = markup;
    if (!app.querySelector('[data-exercise]')) exercise = undefined;
    const readingKind = page === 'read' ? data.items[segments[0]]?.kind : undefined;
    if (['lesson', 'concept'].includes(readingKind)) recordLesson(segments[0]);
    const explorer = app.querySelector('.map-explorer');
    if (explorer) releaseMap = mountMap(explorer, data.map, path || [data.map], {
      item: itemRoute,
      branch: id => route('lessons', id),
    });
    if (page === 'search') {
      const query = app.querySelector('#query');
      query.value = segments[0] || '';
      refreshSearch(data, query.value);
      query.focus({ preventScroll: true });
    }
    const title = app.querySelector('h1')?.textContent;
    document.title = page === 'home' || !title ?
      'نقشهٔ فلسفه | دانشنامهٔ تعاملی فلسفه' : title + ' | نقشهٔ فلسفه';
    document.querySelectorAll('.nav-link[data-route]').forEach(link => {
      const active = link.dataset.route === ({
        read: ['lesson', 'concept'].includes(readingKind) ? 'lessons' : 'reference',
        map: 'reference', quiz: 'quizzes',
      }[page] || page);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    if (isHomeMapAnchor && showHomeMap()) return;
    const courseBranch = page === 'lessons' && document.getElementById('branch-' + segments[0]);
    if (courseBranch) courseBranch.scrollIntoView();
    else window.scrollTo(0, 0);
  } catch (error) {
    if (version !== renderVersion) return;
    releaseMap?.();
    releaseMap = undefined;
    exercise = undefined;
    console.error(error);
    app.innerHTML = wrap(head('بارگذاری کامل نشد') + '<p class="notice">صفحه را دوباره بارگذاری کن.</p>');
  }
}

app.addEventListener('click', async event => {
  const target = event.target.closest('button');
  if (!target) return;
  if (target.hasAttribute('data-glossary-branch')) {
    app.querySelectorAll('[data-glossary-branch]').forEach(chip => chip.setAttribute('aria-pressed', String(chip === target)));
    filterGlossary();
  } else if (target.matches('.era-tab')) {
    selectEra(target);
  } else if (exercise && target.hasAttribute('data-answer')) {
    gradeAnswer(target);
  } else if (exercise && target.hasAttribute('data-quiz-reset')) {
    const host = target.closest('[data-exercise]');
    host.innerHTML = exerciseQuestions(exercise);
    host.querySelector('.question-prompt')?.focus();
  } else if (target.hasAttribute('data-progress-reset') && confirm('همهٔ درس‌های خوانده‌شده و نمره‌های ذخیره‌شده پاک شوند؟')) {
    try { localStorage.removeItem(progressKey); } catch { storageAvailable = false; }
    progress = { read: {}, quizzes: {} };
    await renderRoute();
    app.querySelector('[data-progress-reset]')?.focus();
  }
});

app.addEventListener('input', async event => {
  const field = event.target;
  if (field.id === 'glossary-query') filterGlossary();
  if (field.id !== 'query') return;
  const data = await index;
  if (field.isConnected) refreshSearch(data, field.value);
});

app.addEventListener('keydown', event => {
  if (!event.target.matches('.era-tab')) return;
  const tabs = [...event.target.parentElement.children];
  const current = tabs.indexOf(event.target);
  const targets = {
    ArrowLeft: (current + 1) % tabs.length,
    ArrowRight: (current + tabs.length - 1) % tabs.length,
    Home: 0, End: tabs.length - 1,
  };
  if (!Object.hasOwn(targets, event.key)) return;
  event.preventDefault();
  const next = tabs[targets[event.key]];
  selectEra(next);
  next.focus();
});

app.addEventListener('submit', event => {
  if (!event.target.hasAttribute('data-search-form')) return;
  event.preventDefault();
  const value = app.querySelector('#query').value.trim();
  location.hash = value ? route('search', value) : '#/search';
});

window.addEventListener('hashchange', renderRoute);
renderRoute();
