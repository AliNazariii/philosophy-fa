const storageKey = 'philosophy-fa-map-1';
const svgNS = 'http://www.w3.org/2000/svg';

export function mapPath(tree, segments) {
  const nodes = [tree];
  for (const segment of segments) {
    if (!/^\d+$/.test(segment)) return null;
    const next = nodes.at(-1).children[Number(segment)];
    if (!next) return null;
    nodes.push(next);
  }
  return nodes;
}

function savedMap() {
  try { return JSON.parse(localStorage.getItem(storageKey)) || {}; }
  catch { return {}; }
}

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function control(className, text) {
  const button = makeElement('button', className, text);
  button.type = 'button';
  return button;
}

function layout(tree, expanded, availableWidth) {
  const narrow = availableWidth < 520;
  const nodeWidth = narrow ? 118 : 184;
  const columnPitch = narrow ? 145 : 224;
  const rowPitch = narrow ? 76 : 74;
  const margin = narrow ? 12 : 24;
  const points = [];
  let leaves = 0;
  let maxDepth = 0;

  function visit(node, depth, tone, parent) {
    const point = { node, depth, tone, parent };
    points.push(point);
    maxDepth = Math.max(maxDepth, depth);
    const children = node === tree || expanded.has(node.id) ? node.children : [];
    const positions = children.map((child, index) => visit(child, depth + 1, depth === 0 ? index : tone, point));
    point.row = positions.length ? (positions[0].row + positions.at(-1).row) / 2 : leaves++;
    return point;
  }

  visit(tree, 0, 0, null);
  const treeWidth = 2 * margin + nodeWidth + maxDepth * columnPitch;
  const width = Math.max(availableWidth, treeWidth);
  const height = 2 * margin + rowPitch * leaves;
  for (const point of points) {
    point.x = (width - treeWidth) / 2 + margin + nodeWidth / 2 + (maxDepth - point.depth) * columnPitch;
    point.y = margin + rowPitch * (point.row + 0.5);
  }
  return { points, width, height, nodeWidth };
}

export function mountMap(host, tree, path, links) {
  const nodes = new Map();
  function collect(node) {
    nodes.set(node.id, node);
    node.children.forEach(collect);
  }
  collect(tree);
  const saved = savedMap();
  const expanded = new Set(Array.isArray(saved.expanded) ?
    saved.expanded.filter(id => nodes.get(id)?.children.length && id !== tree.id) : []);
  let selected = nodes.get(saved.selected) || tree;
  if (path.length > 1) {
    selected = path.at(-1);
    for (const node of path.slice(1)) if (node.children.length) expanded.add(node.id);
  }

  host.innerHTML = `
    <div class="map-toolbar">
      <div class="map-shortcuts" role="group" aria-label="شاخه‌های اصلی"></div>
      <button class="button secondary map-reset" type="button" data-map-reset>بازگشت به مرکز</button>
    </div>
    <div class="map-explorer-body">
      <div class="hero-art map-page-art">
        <div class="map-stage map-viewport" role="region" tabindex="0" aria-label="نقشهٔ مفاهیم">
          <div class="map-canvas"></div>
        </div>
      </div>
      <aside class="map-selection panel" aria-label="موضوع انتخاب‌شده" aria-live="polite"></aside>
    </div>`;
  const shortcuts = host.querySelector('.map-shortcuts');
  const viewport = host.querySelector('.map-viewport');
  const canvas = host.querySelector('.map-canvas');
  const selection = host.querySelector('.map-selection');
  const shortcutButtons = new Map(tree.children.map((node, index) => {
    const button = control('map-shortcut tone-' + index % 5, node.title);
    button.dataset.mapBranch = node.id;
    shortcuts.append(button);
    return [node.id, button];
  }));
  let markers = new Map();
  let viewportWidth = viewport.clientWidth;

  function save() {
    try { localStorage.setItem(storageKey, JSON.stringify({ expanded: [...expanded], selected: selected.id })); }
    catch { /* Map controls still work without storage. */ }
  }

  function renderSelection() {
    const heading = makeElement('h2', '', selected.title);
    const description = selected === tree ?
      'روی یک شاخه بزن تا ایده‌هایش باز شوند. برای گشتن در نقشه، آن را بکش.' : selected.summary;
    selection.replaceChildren(heading);
    if (description) selection.append(makeElement('p', '', description));
    const href = selected.itemId ? links.item(selected.itemId) : selected.branchId ? links.branch(selected.branchId) : '';
    if (href) {
      const link = makeElement('a', 'button secondary', selected.itemId ? 'باز کردن صفحه' : 'درس‌های شاخه');
      link.href = href;
      selection.append(link);
    }
  }

  function renderGraph() {
    const graph = layout(tree, expanded, viewportWidth);
    const height = Math.max(graph.height, viewport.clientHeight);
    const top = (height - graph.height) / 2;
    if (!graph.points.some(point => point.node === selected)) selected = tree;
    const diagram = document.createElementNS(svgNS, 'svg');
    diagram.classList.add('map-lines');
    diagram.setAttribute('viewBox', '0 0 ' + graph.width + ' ' + height);
    diagram.setAttribute('aria-hidden', 'true');
    const fragment = document.createDocumentFragment();
    fragment.append(diagram);
    markers = new Map();
    for (const { node, parent, x, y, tone } of graph.points) {
      if (parent) {
        const edge = document.createElementNS(svgNS, 'path');
        const midpoint = (x + parent.x) / 2;
        edge.setAttribute('d', `M ${parent.x} ${parent.y + top} H ${midpoint} V ${y + top} H ${x}`);
        diagram.append(edge);
      }
      const button = control('map-node map-tree-node tone-' + tone % 5 + (parent ? '' : ' is-root'));
      button.dataset.mapNode = node.id;
      button.classList.toggle('is-selected', node === selected);
      button.style.setProperty('--node-x', x + 'px');
      button.style.setProperty('--node-y', y + top + 'px');
      if (node === selected) button.setAttribute('aria-current', 'true');
      button.append(makeElement('span', 'map-node-label', node.title));
      if (parent && node.children.length) {
        const open = expanded.has(node.id);
        button.setAttribute('aria-expanded', String(open));
        const indicator = makeElement('span', 'map-node-toggle', open ? '−' : '+');
        indicator.setAttribute('aria-hidden', 'true');
        button.append(indicator);
      }
      markers.set(node.id, button);
      fragment.append(button);
    }
    canvas.style.width = graph.width + 'px';
    canvas.style.height = height + 'px';
    canvas.style.setProperty('--map-node-width', graph.nodeWidth + 'px');
    canvas.replaceChildren(fragment);
    for (const [id, button] of shortcutButtons) button.setAttribute('aria-pressed', String(expanded.has(id)));
  }

  function center(id) {
    const marker = markers.get(id);
    if (!marker) return;
    viewport.scrollLeft = marker.offsetLeft - viewport.clientWidth / 2;
    viewport.scrollTop = marker.offsetTop - viewport.clientHeight / 2;
  }

  function choose(node, fromGraph) {
    const marker = markers.get(node.id);
    const x = marker ? marker.offsetLeft - viewport.scrollLeft : 0;
    const y = marker ? marker.offsetTop - viewport.scrollTop : 0;
    const clickedMarker = marker && fromGraph;
    selected = node;
    if (node !== tree && node.children.length) {
      if (!expanded.delete(node.id)) expanded.add(node.id);
    }
    renderGraph();
    renderSelection();
    if (clickedMarker) {
      const updated = markers.get(node.id);
      viewport.scrollLeft = updated.offsetLeft - x;
      viewport.scrollTop = updated.offsetTop - y;
      updated.focus({ preventScroll: true });
    } else center(node.id);
    save();
  }

  host.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-map-reset')) {
      center(tree.id);
      return;
    }
    const node = nodes.get(button.dataset.mapNode || button.dataset.mapBranch);
    if (node) choose(node, Boolean(button.dataset.mapNode));
  });

  let drag;
  viewport.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse' || event.button !== 0 || event.target.closest('button')) return;
    const bounds = viewport.getBoundingClientRect();
    if (event.clientX >= bounds.left + viewport.clientWidth || event.clientY >= bounds.top + viewport.clientHeight) return;
    viewport.setPointerCapture(event.pointerId);
    viewport.classList.add('is-panning');
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, left: viewport.scrollLeft, top: viewport.scrollTop };
  });
  viewport.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    viewport.scrollLeft = drag.left + drag.x - event.clientX;
    viewport.scrollTop = drag.top + drag.y - event.clientY;
  });
  viewport.addEventListener('lostpointercapture', () => {
    drag = undefined;
    viewport.classList.remove('is-panning');
  });

  renderGraph();
  renderSelection();
  center(selected.id);
  if (path.length > 1) save();
  const observer = new ResizeObserver(() => {
    if (viewport.clientWidth === viewportWidth) return;
    const focusedNode = document.activeElement?.dataset.mapNode;
    viewportWidth = viewport.clientWidth;
    renderGraph();
    center(focusedNode || selected.id);
    if (focusedNode) markers.get(focusedNode)?.focus({ preventScroll: true });
  });
  observer.observe(viewport);
  return () => observer.disconnect();
}
