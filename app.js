/**
 * Feynman Atlas Studio — Interactive Browser Application Controller
 * Zero external dependencies. Connects the pure ES graph & Feynman rubric engines
 * to a HiDPI HTML5 Canvas force-directed layout and Editorial Studio UI.
 */

import {
  parseDocumentToGraph,
  computeLearningPath,
  getPrerequisiteChain,
  slugifyConceptId
} from './src/graph-engine.js';
import {
  evaluateExplanation,
  exportStudyReportMarkdown
} from './src/feynman-scorer.js';
import {
  KNOWLEDGE_PACKS,
  CUSTOM_MARKDOWN_SAMPLE
} from './src/packs.js';

const STORAGE_KEY = 'feynman-atlas-studio:v1';

const TIER_COLORS = {
  unexplored: { ring: '#64748b', glow: 'rgba(100, 116, 139, 0.22)', label: 'Unexplored' },
  exposed:    { ring: '#f59e0b', glow: 'rgba(245, 158, 11, 0.42)', label: 'Exposed' },
  explained:  { ring: '#06b6d4', glow: 'rgba(6, 182, 212, 0.48)',  label: 'Explained' },
  mastered:   { ring: '#10b981', glow: 'rgba(16, 185, 129, 0.58)', label: 'Mastered' }
};

// ============================================================================
// Application State
// ============================================================================

const state = {
  packs: [...KNOWLEDGE_PACKS],
  activePackId: KNOWLEDGE_PACKS[0].id,
  graph: null,
  learningPath: null,
  selectedNodeId: null,
  hoveredNodeId: null,
  activeClusterFilter: null,
  searchQuery: '',
  // Persisted map: { [packId]: { [nodeId]: { explanation, evaluation, updatedAt } } }
  masteryByPack: {},
  // Optional in-memory BYOK session configuration (never sent unless explicitly requested)
  byok: {
    enabled: false,
    endpoint: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    apiKey: ''
  },
  // Physics nodes & camera
  simNodes: [],
  simNodeMap: new Map(),
  clusterColorMap: new Map(),
  energy: 1.0,
  animTime: 0,
  camera: { x: 0, y: 0, scale: 1 },
  cameraTarget: null,
  userHasTransformedCamera: false,
  pendingAutoFit: false,
  pointer: {
    isDown: false,
    mode: null, // 'pan' | 'drag'
    dragNodeId: null,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    moved: false,
    screenX: 0,
    screenY: 0
  }
};

// ============================================================================
// DOM References
// ============================================================================

const el = {
  canvas: document.getElementById('graph-canvas'),
  canvasStage: document.querySelector('.canvas-stage'),
  packSelect: document.getElementById('pack-select'),
  btnOpenPaste: document.getElementById('btn-open-paste'),
  meterStats: document.getElementById('meter-stats'),
  meterFill: document.getElementById('meter-fill'),
  meterProgressbar: document.getElementById('meter-progressbar'),
  btnNextNode: document.getElementById('btn-next-node'),
  btnExportReport: document.getElementById('btn-export-report'),
  btnResetLayout: document.getElementById('btn-reset-layout'),
  btnToggleByok: document.getElementById('btn-toggle-byok'),
  byokDot: document.getElementById('byok-dot'),

  graphSearch: document.getElementById('graph-search'),
  btnClearSearch: document.getElementById('btn-clear-search'),
  graphMetaPill: document.getElementById('graph-meta-pill'),
  clusterLegend: document.getElementById('cluster-legend'),
  canvasTooltip: document.getElementById('canvas-tooltip'),
  btnZoomIn: document.getElementById('btn-zoom-in'),
  btnZoomOut: document.getElementById('btn-zoom-out'),
  btnZoomFit: document.getElementById('btn-zoom-fit'),

  inspClusterBadge: document.getElementById('insp-cluster-badge'),
  inspDepthBadge: document.getElementById('insp-depth-badge'),
  inspTierBadge: document.getElementById('insp-tier-badge'),
  inspTitle: document.getElementById('insp-title'),
  inspScoreRing: document.getElementById('insp-score-ring'),
  inspScoreValue: document.getElementById('insp-score-value'),
  inspSummary: document.getElementById('insp-summary'),
  btnTogglePin: document.getElementById('btn-toggle-pin'),
  inspPrereqs: document.getElementById('insp-prereqs'),
  inspDependents: document.getElementById('insp-dependents'),
  inspContrastsRow: document.getElementById('insp-contrasts-row'),
  inspContrasts: document.getElementById('insp-contrasts'),
  inspKeywords: document.getElementById('insp-keywords'),

  editorWordCount: document.getElementById('editor-word-count'),
  teachbackInput: document.getElementById('teachback-input'),
  btnEvaluate: document.getElementById('btn-evaluate'),
  btnClearExplanation: document.getElementById('btn-clear-explanation'),
  btnAskByok: document.getElementById('btn-ask-byok'),

  evaluationSection: document.getElementById('evaluation-section'),
  evalLangBadge: document.getElementById('eval-lang-badge'),
  evalCovered: document.getElementById('eval-covered'),
  evalMissing: document.getElementById('eval-missing'),
  evalPrompts: document.getElementById('eval-prompts'),
  byokResponseBox: document.getElementById('byok-response-box'),
  byokResponseBody: document.getElementById('byok-response-body'),
  btnResetProgress: document.getElementById('btn-reset-progress'),

  pasteModal: document.getElementById('paste-modal'),
  btnClosePaste: document.getElementById('btn-close-paste'),
  btnCancelPaste: document.getElementById('btn-cancel-paste'),
  btnLoadSampleMd: document.getElementById('btn-load-sample-md'),
  btnBuildCustom: document.getElementById('btn-build-custom'),
  customPackTitle: document.getElementById('custom-pack-title'),
  customMarkdownInput: document.getElementById('custom-markdown-input'),

  byokDrawer: document.getElementById('byok-drawer'),
  btnCloseByok: document.getElementById('btn-close-byok'),
  byokEndpoint: document.getElementById('byok-endpoint'),
  byokModel: document.getElementById('byok-model'),
  byokKey: document.getElementById('byok-key'),
  btnSaveByok: document.getElementById('btn-save-byok'),
  btnClearByok: document.getElementById('btn-clear-byok'),

  toastRegion: document.getElementById('toast-region')
};

const ctx = el.canvas.getContext('2d');

// ============================================================================
// Persistence (localStorage)
// ============================================================================

function loadPersistedState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      if (parsed.masteryByPack && typeof parsed.masteryByPack === 'object') {
        state.masteryByPack = parsed.masteryByPack;
      }
      if (Array.isArray(parsed.customPacks)) {
        for (const cp of parsed.customPacks) {
          if (cp && cp.id && cp.title && cp.markdown) {
            state.packs.push({ ...cp, isCustom: true });
          }
        }
      }
      if (parsed.activePackId && state.packs.some((p) => p.id === parsed.activePackId)) {
        state.activePackId = parsed.activePackId;
      }
    }
  } catch {
    // Gracefully ignore restricted storage environments
  }
}

function savePersistedState() {
  try {
    const customPacks = state.packs
      .filter((p) => p.isCustom)
      .map(({ id, title, subtitle, category, markdown }) => ({
        id,
        title,
        subtitle,
        category,
        markdown
      }));

    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        activePackId: state.activePackId,
        masteryByPack: state.masteryByPack,
        customPacks
      })
    );
  } catch {
    // Ignore quota / privacy mode errors
  }
}

function getPackMastery(packId = state.activePackId) {
  if (!state.masteryByPack[packId]) {
    state.masteryByPack[packId] = {};
  }
  return state.masteryByPack[packId];
}

function getNodeMasteryEntry(nodeId) {
  return getPackMastery()[nodeId] || null;
}

function getNodeTier(nodeId) {
  return getNodeMasteryEntry(nodeId)?.evaluation?.masteryTier || 'unexplored';
}

function getNodeScore(nodeId) {
  const score = getNodeMasteryEntry(nodeId)?.evaluation?.score;
  return Number.isFinite(score) ? score : null;
}

// ============================================================================
// Toast Notifications
// ============================================================================

function showToast(message) {
  const node = document.createElement('div');
  node.className = 'toast';
  node.textContent = message;
  el.toastRegion.appendChild(node);
  window.setTimeout(() => {
    node.style.opacity = '0';
    node.style.transition = 'opacity 220ms ease';
    window.setTimeout(() => node.remove(), 240);
  }, 2600);
}

// ============================================================================
// Pack Loading & Graph Initialization
// ============================================================================

function renderPackSelector() {
  el.packSelect.innerHTML = '';
  for (const pack of state.packs) {
    const opt = document.createElement('option');
    opt.value = pack.id;
    opt.textContent = pack.isCustom ? `★ ${pack.title} (Custom)` : pack.title;
    if (pack.id === state.activePackId) opt.selected = true;
    el.packSelect.appendChild(opt);
  }
}

function loadPack(packId, options = {}) {
  const pack = state.packs.find((p) => p.id === packId) || state.packs[0];
  state.activePackId = pack.id;
  state.activeClusterFilter = null;
  state.searchQuery = '';
  el.graphSearch.value = '';
  el.btnClearSearch.hidden = true;

  state.graph = parseDocumentToGraph(pack.markdown, { title: pack.title });
  state.clusterColorMap = new Map(state.graph.clusters.map((c) => [c.name, c.color]));
  state.userHasTransformedCamera = false;
  state.pendingAutoFit = true;

  refreshLearningPath();
  initSimulationNodes();
  renderPackSelector();
  renderClusterLegend();
  updateGraphMetaPill();

  const initialId = options.selectNodeId ||
    state.learningPath.recommendedNext?.id ||
    state.graph.learningOrder[0] ||
    state.graph.nodes[0]?.id ||
    null;

  selectNode(initialId, { panTo: false });
  resizeCanvas();
  fitGraphToView(true);
  savePersistedState();
}

function refreshLearningPath() {
  const packState = getPackMastery();
  const normalized = {};
  for (const [nid, entry] of Object.entries(packState)) {
    if (entry?.evaluation) normalized[nid] = entry.evaluation;
  }
  state.learningPath = computeLearningPath(state.graph, normalized);

  const pct = state.learningPath.readinessPercentage;
  const mastered = state.learningPath.completedCount;
  const total = state.learningPath.totalCount;
  el.meterStats.textContent = `${pct}% · ${mastered}/${total} Mastered`;
  el.meterFill.style.width = `${pct}%`;
  el.meterProgressbar.setAttribute('aria-valuenow', String(pct));
}

function updateGraphMetaPill() {
  const s = state.graph.stats;
  const cycleText = s.cyclesBroken > 0 ? ` · ${s.cyclesBroken} cycle broke` : ' · DAG';
  el.graphMetaPill.textContent = `${s.nodeCount} concepts · ${s.edgeCount} links${cycleText}`;
}

function renderClusterLegend() {
  el.clusterLegend.innerHTML = '';
  for (const cluster of state.graph.clusters) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cluster-legend-btn' + (state.activeClusterFilter === cluster.name ? ' active' : '');
    btn.innerHTML = `<span class="cluster-dot" style="background:${cluster.color}"></span><span>${escapeHtml(cluster.name)}</span>`;
    btn.addEventListener('click', () => {
      state.activeClusterFilter = state.activeClusterFilter === cluster.name ? null : cluster.name;
      renderClusterLegend();
    });
    el.clusterLegend.appendChild(btn);
  }
}

// ============================================================================
// Physics Force-Directed Simulation
// ============================================================================

function deterministicHash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

function initSimulationNodes() {
  const nodes = state.graph.nodes;
  const maxDepth = Math.max(1, state.graph.stats.maxDepth);
  const colSpacing = 300;
  const rowSpacing = 188;

  // Group by depth to distribute cleanly along columns
  const byDepth = new Map();
  for (const n of nodes) {
    if (!byDepth.has(n.depth)) byDepth.set(n.depth, []);
    byDepth.get(n.depth).push(n);
  }

  const clusterIndex = new Map(state.graph.clusters.map((c, i) => [c.name, i]));

  state.simNodes = [];
  state.simNodeMap = new Map();

  for (const [depth, list] of byDepth.entries()) {
    // Sort within column by cluster then docOrder for minimal crossings
    list.sort((a, b) => {
      const cDiff = (clusterIndex.get(a.cluster) ?? 0) - (clusterIndex.get(b.cluster) ?? 0);
      return cDiff !== 0 ? cDiff : a.docOrder - b.docOrder;
    });

    const targetX = (depth - maxDepth / 2) * colSpacing;
    list.forEach((node, idx) => {
      const offsetY = (idx - (list.length - 1) / 2) * rowSpacing;
      const jitterX = (deterministicHash(node.id + ':x') - 0.5) * 32;
      const jitterY = (deterministicHash(node.id + ':y') - 0.5) * 26;
      const radius = 17 + Math.round(node.importance * 8);

      const sim = {
        id: node.id,
        node,
        x: targetX + jitterX,
        y: offsetY + jitterY,
        targetX,
        vx: 0,
        vy: 0,
        radius,
        pinned: false
      };
      state.simNodes.push(sim);
      state.simNodeMap.set(node.id, sim);
    });
  }

  state.energy = 1.0;

  // Run 160 warm-up ticks with smooth cooling so initial view opens settled and untangled
  for (let i = 0; i < 160; i++) {
    const warmAlpha = Math.max(0.06, 0.95 * Math.pow(0.985, i));
    stepPhysics(warmAlpha);
  }
  state.energy = 0.08;
  state.pendingAutoFit = true;
}

function stepPhysics(alphaOverride = null) {
  const nodes = state.simNodes;
  if (nodes.length === 0) return;

  const alpha = alphaOverride !== null ? alphaOverride : state.energy;
  if (alpha < 0.004 && state.pointer.mode !== 'drag') return;

  const repulsionStrength = 29000;
  const kSpringPrereq = 0.011;
  const kSpringRelates = 0.005;
  const damping = 0.82;

  // 1. Pairwise Coulomb repulsion + label-box clearance (prevents node and label overlap)
  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i];
    for (let j = i + 1; j < nodes.length; j++) {
      const b = nodes[j];
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      let distSq = dx * dx + dy * dy;
      if (distSq < 1) {
        dx = 0.5;
        dy = 0.5;
        distSq = 0.5;
      }
      const dist = Math.sqrt(distSq);
      const minComfort = a.radius + b.radius + 142;
      let force = (repulsionStrength / distSq) * alpha;
      if (dist < minComfort) {
        force += ((minComfort - dist) * 0.11) * alpha;
      }
      let fx = (dx / dist) * force;
      let fy = (dy / dist) * force;

      // Extra vertical separation when two nodes share nearly the same X column so pill labels never touch
      if (Math.abs(dx) < 165 && Math.abs(dy) < 118) {
        const pushY = ((118 - Math.abs(dy)) * 0.12) * alpha;
        fy += (dy >= 0 ? pushY : -pushY);
      }

      if (!a.pinned) { a.vx -= fx; a.vy -= fy; }
      if (!b.pinned) { b.vx += fx; b.vy += fy; }
    }
  }

  // 2. Edge springs
  for (const edge of state.graph.edges) {
    const src = state.simNodeMap.get(edge.source);
    const dst = state.simNodeMap.get(edge.target);
    if (!src || !dst) continue;

    const dx = dst.x - src.x;
    const dy = dst.y - src.y;
    const dist = Math.max(1, Math.hypot(dx, dy));

    const idealDist = edge.type === 'prerequisite' ? 255 : edge.type === 'contrasts' ? 285 : 270;
    const k = edge.type === 'prerequisite' ? kSpringPrereq : kSpringRelates;
    const stretch = dist - idealDist;
    const force = stretch * k * (0.6 + edge.weight * 0.5) * alpha;

    const fx = (dx / dist) * force;
    const fy = (dy / dist) * force;

    if (!src.pinned) { src.vx += fx; src.vy += fy; }
    if (!dst.pinned) { dst.vx -= fx; dst.vy -= fy; }
  }

  // 3. Gentle topological depth-lane guidance + vertical cluster cohesion + soft centering
  const clusterCentroids = new Map();
  for (const sim of nodes) {
    const c = sim.node.cluster;
    const acc = clusterCentroids.get(c) || { x: 0, y: 0, count: 0 };
    acc.x += sim.x;
    acc.y += sim.y;
    acc.count += 1;
    clusterCentroids.set(c, acc);
  }
  for (const acc of clusterCentroids.values()) {
    acc.x /= acc.count;
    acc.y /= acc.count;
  }

  for (const sim of nodes) {
    if (sim.pinned) {
      sim.vx = 0;
      sim.vy = 0;
      continue;
    }

    // Softly guide toward topological X lane so prerequisite arrows flow left -> right
    sim.vx += (sim.targetX - sim.x) * 0.017 * alpha;
    // Soft vertical centering
    sim.vy += (0 - sim.y) * 0.0035 * alpha;
    // Gentle cluster attraction on Y
    const centroid = clusterCentroids.get(sim.node.cluster);
    if (centroid) {
      sim.vy += (centroid.y - sim.y) * 0.004 * alpha;
    }

    sim.vx *= damping;
    sim.vy *= damping;

    const maxSpeed = 18;
    const speed = Math.hypot(sim.vx, sim.vy);
    if (speed > maxSpeed) {
      sim.vx = (sim.vx / speed) * maxSpeed;
      sim.vy = (sim.vy / speed) * maxSpeed;
    }

    sim.x += sim.vx;
    sim.y += sim.vy;
  }

  if (alphaOverride === null) {
    state.energy = Math.max(0.002, state.energy * 0.982);
    if (state.pendingAutoFit && state.energy < 0.025 && !state.userHasTransformedCamera) {
      state.pendingAutoFit = false;
      fitGraphToView(false);
    }
  }
}

// ============================================================================
// Camera & Coordinate Transforms
// ============================================================================

function getCanvasLogicalSize() {
  const rect = el.canvasStage.getBoundingClientRect();
  return { width: Math.max(300, rect.width), height: Math.max(240, rect.height) };
}

function resizeCanvas() {
  const { width, height } = getCanvasLogicalSize();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  el.canvas.width = Math.round(width * dpr);
  el.canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function worldToScreen(wx, wy) {
  const { width, height } = getCanvasLogicalSize();
  return {
    x: (wx - state.camera.x) * state.camera.scale + width / 2,
    y: (wy - state.camera.y) * state.camera.scale + height / 2
  };
}

function screenToWorld(sx, sy) {
  const { width, height } = getCanvasLogicalSize();
  return {
    x: (sx - width / 2) / state.camera.scale + state.camera.x,
    y: (sy - height / 2) / state.camera.scale + state.camera.y
  };
}

function fitGraphToView(immediate = false) {
  if (state.simNodes.length === 0) return;
  const { width, height } = getCanvasLogicalSize();

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const s of state.simNodes) {
    minX = Math.min(minX, s.x - 95);
    maxX = Math.max(maxX, s.x + 95);
    minY = Math.min(minY, s.y - s.radius - 24);
    maxY = Math.max(maxY, s.y + s.radius + 62);
  }

  const graphW = Math.max(260, maxX - minX);
  const graphH = Math.max(220, maxY - minY);

  // Generous viewport margins (90px+ horizontal, 80px+ top, extra bottom clearance for Legend dock)
  const padX = Math.min(96, width * 0.14);
  const padTop = Math.min(84, height * 0.14);
  const padBottom = Math.min(126, height * 0.22);
  const availW = Math.max(160, width - padX * 2);
  const availH = Math.max(150, height - padTop - padBottom);

  const targetScale = Math.max(0.28, Math.min(1.12, Math.min(availW / graphW, availH / graphH)));
  const verticalShiftWorld = (padBottom - padTop) / (2 * targetScale);

  const target = {
    x: (minX + maxX) / 2,
    y: (minY + maxY) / 2 + verticalShiftWorld,
    scale: targetScale
  };

  if (immediate) {
    state.camera = { ...target };
    state.cameraTarget = null;
  } else {
    state.cameraTarget = target;
  }
}

function panToNode(nodeId) {
  const sim = state.simNodeMap.get(nodeId);
  if (!sim) return;
  state.cameraTarget = {
    x: sim.x,
    y: sim.y,
    scale: Math.max(state.camera.scale, 0.96)
  };
}

function stepCameraAnimation() {
  if (!state.cameraTarget) return;
  const lerp = 0.14;
  state.camera.x += (state.cameraTarget.x - state.camera.x) * lerp;
  state.camera.y += (state.cameraTarget.y - state.camera.y) * lerp;
  state.camera.scale += (state.cameraTarget.scale - state.camera.scale) * lerp;

  const dx = Math.abs(state.cameraTarget.x - state.camera.x);
  const dy = Math.abs(state.cameraTarget.y - state.camera.y);
  const ds = Math.abs(state.cameraTarget.scale - state.camera.scale);
  if (dx < 0.4 && dy < 0.4 && ds < 0.002) {
    state.camera = { ...state.cameraTarget };
    state.cameraTarget = null;
  }
}

// ============================================================================
// Canvas Rendering
// ============================================================================

function getMatchingSearchIds() {
  const q = state.searchQuery.trim().toLowerCase();
  if (!q) return null;
  const matches = new Set();
  for (const node of state.graph.nodes) {
    const hay = [node.label, node.cluster, node.summary, ...(node.keywords || [])]
      .join(' ')
      .toLowerCase();
    if (hay.includes(q)) matches.add(node.id);
  }
  return matches;
}

/**
 * Produce a crisp, scannable canvas label (<= maxChars) so adjacent node pills
 * never overlap; full unabbreviated titles are always shown in tooltip & inspector.
 */
function formatCanvasLabel(label, maxChars = 24) {
  const clean = String(label || '').trim();
  if (clean.length <= maxChars) return clean;
  // First try stripping parenthetical qualifiers cleanly
  const noParen = clean.replace(/\s*[（(][^）)]+[）)]/g, '').trim();
  if (noParen.length >= 6 && noParen.length <= maxChars) return noParen;
  const base = noParen.length >= 8 ? noParen : clean;
  if (base.length <= maxChars) return base;
  return base.slice(0, maxChars - 1).trimEnd() + '…';
}

function wrapTextLines(text, maxWidth) {
  const words = text.split(/\s+/);
  const lines = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);

  if (lines.length > 2) {
    return [lines[0], lines[1].slice(0, Math.max(4, lines[1].length - 1)) + '…'];
  }
  return lines;
}

function drawDotGrid(width, height) {
  const spacing = 44 * state.camera.scale;
  if (spacing < 14) return;

  const origin = worldToScreen(0, 0);
  const startX = ((origin.x % spacing) + spacing) % spacing;
  const startY = ((origin.y % spacing) + spacing) % spacing;

  ctx.fillStyle = 'rgba(148, 163, 184, 0.11)';
  for (let x = startX; x < width; x += spacing) {
    for (let y = startY; y < height; y += spacing) {
      ctx.fillRect(x - 0.75, y - 0.75, 1.5, 1.5);
    }
  }
}

function drawRoundedRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function renderGraph() {
  const { width, height } = getCanvasLogicalSize();
  ctx.clearRect(0, 0, width, height);

  if (!state.graph) return;

  drawDotGrid(width, height);

  // Determine focus highlight context (hover takes precedence for path tracing)
  const focusId = state.hoveredNodeId || null;
  const focusChain = focusId ? getPrerequisiteChain(state.graph, focusId) : null;
  const searchMatches = getMatchingSearchIds();
  const recommendedId = state.learningPath?.recommendedNext?.id || null;

  const isNodeHighlighted = (id) => {
    if (focusId) {
      return id === focusId ||
        focusChain.ancestors.has(id) ||
        focusChain.directDependents.includes(id) ||
        focusChain.contrasts.includes(id);
    }
    if (searchMatches) return searchMatches.has(id);
    if (state.activeClusterFilter) {
      return state.simNodeMap.get(id)?.node.cluster === state.activeClusterFilter;
    }
    return true;
  };

  // -------------------------------------------------------------------------
  // 1. Draw Directed Edges
  // -------------------------------------------------------------------------
  for (const edge of state.graph.edges) {
    const srcSim = state.simNodeMap.get(edge.source);
    const dstSim = state.simNodeMap.get(edge.target);
    if (!srcSim || !dstSim) continue;

    const p1 = worldToScreen(srcSim.x, srcSim.y);
    const p2 = worldToScreen(dstSim.x, dstSim.y);
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 2) continue;

    const ux = dx / dist;
    const uy = dy / dist;

    const startPad = (srcSim.radius + 7) * state.camera.scale;
    const endPad = (dstSim.radius + 11) * state.camera.scale;
    const sx = p1.x + ux * startPad;
    const sy = p1.y + uy * startPad;
    const ex = p2.x - ux * endPad;
    const ey = p2.y - uy * endPad;

    // Slight gentle curve so parallel/crossing links separate gracefully
    const curveOffset = edge.type === 'prerequisite' ? 14 * state.camera.scale : 24 * state.camera.scale;
    const cx = (sx + ex) / 2 - uy * curveOffset;
    const cy = (sy + ey) / 2 + ux * curveOffset;

    // Edge emphasis logic
    let alpha = 0.42;
    let strokeColor = '#64748b';
    let lineWidth = 1.45;

    if (edge.type === 'prerequisite') {
      strokeColor = '#94a3b8';
      alpha = 0.52;
      lineWidth = 1.6;
    } else if (edge.type === 'contrasts') {
      strokeColor = '#fb7185';
      alpha = 0.48;
      lineWidth = 1.45;
    }

    if (focusId && focusChain) {
      const isUpstreamEdge =
        edge.type === 'prerequisite' &&
        (edge.target === focusId || focusChain.ancestors.has(edge.target)) &&
        (focusChain.ancestors.has(edge.source));
      const isDirectDownstream =
        edge.type === 'prerequisite' && edge.source === focusId;
      const isContrastHighlight =
        edge.type === 'contrasts' && (edge.source === focusId || edge.target === focusId);

      if (isUpstreamEdge) {
        strokeColor = '#38bdf8';
        alpha = 0.96;
        lineWidth = 2.45;
      } else if (isDirectDownstream) {
        strokeColor = '#10b981';
        alpha = 0.92;
        lineWidth = 2.3;
      } else if (isContrastHighlight) {
        strokeColor = '#fb7185';
        alpha = 0.92;
        lineWidth = 2.2;
      } else {
        alpha = 0.08;
      }
    } else if (searchMatches || state.activeClusterFilter) {
      const bothMatch = isNodeHighlighted(edge.source) && isNodeHighlighted(edge.target);
      alpha = bothMatch ? 0.65 : 0.1;
    } else if (edge.source === state.selectedNodeId || edge.target === state.selectedNodeId) {
      alpha = 0.85;
      lineWidth = 2.0;
      if (edge.type === 'prerequisite') {
        strokeColor = edge.target === state.selectedNodeId ? '#38bdf8' : '#34d399';
      }
    }

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = lineWidth;

    if (edge.type === 'relates') {
      ctx.setLineDash([5, 5]);
    } else if (edge.type === 'contrasts') {
      ctx.setLineDash([2.5, 4.5]);
    }

    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(cx, cy, ex, ey);
    ctx.stroke();
    ctx.setLineDash([]);

    // Crisp directional arrowhead for prerequisite edges
    if (edge.type === 'prerequisite') {
      const angle = Math.atan2(ey - cy, ex - cx);
      const arrowLen = Math.max(6, 9 * Math.min(1.15, state.camera.scale));
      ctx.fillStyle = strokeColor;
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex - arrowLen * Math.cos(angle - Math.PI / 6.5), ey - arrowLen * Math.sin(angle - Math.PI / 6.5));
      ctx.lineTo(ex - arrowLen * Math.cos(angle + Math.PI / 6.5), ey - arrowLen * Math.sin(angle + Math.PI / 6.5));
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  // -------------------------------------------------------------------------
  // 2. Draw Concept Nodes & Luminous Mastery Aura Rings
  // -------------------------------------------------------------------------
  for (const sim of state.simNodes) {
    const pos = worldToScreen(sim.x, sim.y);
    const r = sim.radius * state.camera.scale;
    const tier = getNodeTier(sim.id);
    const tierStyle = TIER_COLORS[tier] || TIER_COLORS.unexplored;
    const clusterColor = state.clusterColorMap.get(sim.node.cluster) || '#6366f1';

    const highlighted = isNodeHighlighted(sim.id);
    const isSelected = sim.id === state.selectedNodeId;
    const isHovered = sim.id === state.hoveredNodeId;
    const isRecommended = sim.id === recommendedId && tier !== 'mastered';

    ctx.save();
    ctx.globalAlpha = highlighted ? 1.0 : 0.22;

    // Animated radar beacon ring for recommended next concept
    if (isRecommended && highlighted) {
      const pulse = (Math.sin(state.animTime * 0.0035) + 1) * 0.5;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, r + (8 + pulse * 9) * state.camera.scale, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(16, 185, 129, ${(0.45 - pulse * 0.35).toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Outer luminous mastery aura glow
    if (tier !== 'unexplored' || isSelected || isHovered) {
      const auraR = r + (tier === 'mastered' ? 14 : 10) * state.camera.scale;
      const grad = ctx.createRadialGradient(pos.x, pos.y, r * 0.5, pos.x, pos.y, auraR);
      grad.addColorStop(0, tierStyle.glow);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, auraR, 0, Math.PI * 2);
      ctx.fill();
    }

    // Selected white-cyan focus ring
    if (isSelected) {
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, r + 6.5 * state.camera.scale, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.88)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }

    // Node core dark obsidian sphere
    const coreGrad = ctx.createRadialGradient(
      pos.x - r * 0.3,
      pos.y - r * 0.3,
      r * 0.12,
      pos.x,
      pos.y,
      r
    );
    coreGrad.addColorStop(0, '#1e293b');
    coreGrad.addColorStop(1, '#0b1222');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
    ctx.fill();

    // Luminous Mastery Aura Ring (Primary border)
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
    ctx.strokeStyle = tierStyle.ring;
    ctx.lineWidth = (tier === 'mastered' || isSelected ? 3.1 : 2.3) * Math.max(0.75, Math.min(1.25, state.camera.scale));
    ctx.stroke();

    // Mastered radiant inner ring
    if (tier === 'mastered') {
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, r - 3.8 * state.camera.scale, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(110, 231, 183, 0.48)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }

    // Cluster accent core orb or score inside node
    const score = getNodeScore(sim.id);
    if (score !== null && state.camera.scale >= 0.55) {
      ctx.fillStyle = '#f8fafc';
      ctx.font = `600 ${Math.round(Math.max(10, 11.5 * state.camera.scale))}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(score), pos.x, pos.y + 0.5);
    } else {
      ctx.fillStyle = clusterColor;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, Math.max(3.5, r * 0.28), 0, Math.PI * 2);
      ctx.fill();
    }

    // Cluster indicator dot at top-left rim when score is shown inside
    if (score !== null) {
      ctx.fillStyle = clusterColor;
      ctx.beginPath();
      ctx.arc(pos.x - r * 0.68, pos.y - r * 0.68, 4.2 * Math.min(1.1, state.camera.scale), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#090e1a';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Mastered checkmark micro-badge at top-right rim
    if (tier === 'mastered') {
      const bx = pos.x + r * 0.72;
      const by = pos.y - r * 0.72;
      const br = 6.5 * Math.min(1.15, state.camera.scale);
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#042f2e';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(bx - br * 0.42, by + br * 0.02);
      ctx.lineTo(bx - br * 0.08, by + br * 0.36);
      ctx.lineTo(bx + br * 0.46, by - br * 0.34);
      ctx.stroke();
    }

    // Pinned indicator diamond at bottom-right rim
    if (sim.pinned) {
      const px = pos.x + r * 0.72;
      const py = pos.y + r * 0.72;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(px, py, 3.6 * Math.min(1.1, state.camera.scale), 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp truncated label pill underneath node (full title shown in hover tooltip & inspector)
    if (state.camera.scale >= 0.28) {
      const fontSize = Math.round(Math.max(9.5, Math.min(12.5, 11.5 * Math.max(0.75, state.camera.scale))));
      ctx.font = `${isSelected || isHovered ? '600' : '500'} ${fontSize}px "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
      const shortLabel = formatCanvasLabel(sim.node.label, 24);
      const maxLabelW = Math.max(96, Math.min(138, 134 * Math.max(0.75, state.camera.scale)));
      const lines = wrapTextLines(shortLabel, maxLabelW);
      const lineH = fontSize * 1.24;
      const textMaxW = Math.max(...lines.map((l) => ctx.measureText(l).width));
      const padX = 7;
      const padY = 3.5;
      const boxW = textMaxW + padX * 2;
      const boxH = lines.length * lineH + padY * 2;
      const boxX = pos.x - boxW / 2;
      const boxY = pos.y + r + 7 * Math.max(0.7, state.camera.scale);

      drawRoundedRect(boxX, boxY, boxW, boxH, 6);
      ctx.fillStyle = isSelected ? 'rgba(15, 23, 42, 0.96)' : 'rgba(8, 13, 24, 0.84)';
      ctx.fill();
      ctx.strokeStyle = isSelected
        ? 'rgba(56, 189, 248, 0.65)'
        : isHovered
          ? 'rgba(148, 163, 184, 0.45)'
          : 'rgba(148, 163, 184, 0.16)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = isSelected || isHovered ? '#f8fafc' : '#dbe6f8';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      lines.forEach((line, idx) => {
        ctx.fillText(line, pos.x, boxY + padY + idx * lineH);
      });
    }

    ctx.restore();
  }
}

function animationLoop(ts) {
  state.animTime = ts;
  stepPhysics();
  stepCameraAnimation();
  renderGraph();
  window.requestAnimationFrame(animationLoop);
}

// ============================================================================
// Canvas Pointer Interaction (Pan, Zoom, Drag-to-Pin, Hover Path Trace)
// ============================================================================

function hitTestNode(screenX, screenY) {
  // Reverse order so top-most rendered node wins
  for (let i = state.simNodes.length - 1; i >= 0; i--) {
    const sim = state.simNodes[i];
    const pos = worldToScreen(sim.x, sim.y);
    const hitR = (sim.radius + 7) * state.camera.scale;
    const dist = Math.hypot(screenX - pos.x, screenY - pos.y);
    if (dist <= Math.max(14, hitR)) {
      return sim;
    }
  }
  return null;
}

function updateHoverTooltip(sim, sx, sy) {
  if (!sim) {
    el.canvasTooltip.hidden = true;
    return;
  }
  const chain = getPrerequisiteChain(state.graph, sim.id);
  const tier = getNodeTier(sim.id);
  const score = getNodeScore(sim.id);
  const scoreText = score !== null ? `${score}/100` : TIER_COLORS[tier].label;

  el.canvasTooltip.innerHTML =
    `<div class="tooltip-title">${escapeHtml(sim.node.label)}</div>` +
    `<div class="tooltip-meta">${escapeHtml(sim.node.cluster)} · Depth ${sim.node.depth} · ${scoreText}</div>` +
    `<div class="tooltip-meta">${chain.directPrerequisites.length} prereq · unlocks ${chain.directDependents.length}${sim.pinned ? ' · pinned' : ''}</div>`;

  const { width, height } = getCanvasLogicalSize();
  const left = Math.min(width - 290, Math.max(12, sx + 16));
  const top = Math.min(height - 86, Math.max(12, sy - 14));
  el.canvasTooltip.style.left = `${left}px`;
  el.canvasTooltip.style.top = `${top}px`;
  el.canvasTooltip.hidden = false;
}

function bindCanvasInteractions() {
  const getLocalCoords = (e) => {
    const rect = el.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  el.canvas.addEventListener('pointerdown', (e) => {
    const { x, y } = getLocalCoords(e);
    const hit = hitTestNode(x, y);
    state.cameraTarget = null;
    state.pointer.isDown = true;
    state.pointer.startX = x;
    state.pointer.startY = y;
    state.pointer.lastX = x;
    state.pointer.lastY = y;
    state.pointer.moved = false;

    if (hit) {
      state.pointer.mode = 'drag';
      state.pointer.dragNodeId = hit.id;
      el.canvas.classList.add('dragging');
    } else {
      state.pointer.mode = 'pan';
      state.pointer.dragNodeId = null;
      el.canvas.classList.add('dragging');
    }
    el.canvas.setPointerCapture(e.pointerId);
  });

  el.canvas.addEventListener('pointermove', (e) => {
    const { x, y } = getLocalCoords(e);
    state.pointer.screenX = x;
    state.pointer.screenY = y;

    if (state.pointer.isDown) {
      const dx = x - state.pointer.lastX;
      const dy = y - state.pointer.lastY;
      if (Math.hypot(x - state.pointer.startX, y - state.pointer.startY) > 4) {
        state.pointer.moved = true;
      }

      if (state.pointer.mode === 'pan') {
        state.userHasTransformedCamera = true;
        state.camera.x -= dx / state.camera.scale;
        state.camera.y -= dy / state.camera.scale;
      } else if (state.pointer.mode === 'drag' && state.pointer.dragNodeId) {
        const sim = state.simNodeMap.get(state.pointer.dragNodeId);
        if (sim) {
          const world = screenToWorld(x, y);
          sim.x = world.x;
          sim.y = world.y;
          sim.vx = 0;
          sim.vy = 0;
          if (state.pointer.moved) {
            sim.pinned = true;
            state.energy = Math.max(state.energy, 0.22);
          }
        }
      }

      state.pointer.lastX = x;
      state.pointer.lastY = y;
      el.canvasTooltip.hidden = true;
      return;
    }

    const hit = hitTestNode(x, y);
    state.hoveredNodeId = hit ? hit.id : null;
    el.canvas.classList.toggle('pointer', Boolean(hit));
    updateHoverTooltip(hit, x, y);
  });

  el.canvas.addEventListener('pointerup', (e) => {
    if (!state.pointer.isDown) return;
    const wasDragNode = state.pointer.dragNodeId;
    const wasMoved = state.pointer.moved;

    state.pointer.isDown = false;
    state.pointer.mode = null;
    state.pointer.dragNodeId = null;
    el.canvas.classList.remove('dragging');
    if (el.canvas.hasPointerCapture(e.pointerId)) {
      el.canvas.releasePointerCapture(e.pointerId);
    }

    if (wasDragNode) {
      if (!wasMoved) {
        selectNode(wasDragNode, { panTo: false });
      } else if (wasDragNode === state.selectedNodeId) {
        updatePinButton();
      }
    }
  });

  el.canvas.addEventListener('pointerleave', () => {
    if (!state.pointer.isDown) {
      state.hoveredNodeId = null;
      el.canvasTooltip.hidden = true;
      el.canvas.classList.remove('pointer');
    }
  });

  el.canvas.addEventListener('dblclick', (e) => {
    const { x, y } = getLocalCoords(e);
    const hit = hitTestNode(x, y);
    if (hit) {
      hit.pinned = false;
      state.energy = Math.max(state.energy, 0.45);
      if (hit.id === state.selectedNodeId) updatePinButton();
      showToast(`Unpinned "${hit.node.label}"`);
    } else {
      fitGraphToView(false);
    }
  });

  el.canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      state.cameraTarget = null;
      state.userHasTransformedCamera = true;
      const { x, y } = getLocalCoords(e);
      const before = screenToWorld(x, y);
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      const nextScale = Math.max(0.28, Math.min(2.35, state.camera.scale * factor));
      state.camera.scale = nextScale;
      const after = screenToWorld(x, y);
      state.camera.x += before.x - after.x;
      state.camera.y += before.y - after.y;
    },
    { passive: false }
  );
}

// ============================================================================
// Right Inspector & Feynman Teach-Back Panel
// ============================================================================

function selectNode(nodeId, options = { panTo: true }) {
  if (!state.graph || !nodeId) return;
  const node = state.graph.nodes.find((n) => n.id === nodeId);
  if (!node) return;

  state.selectedNodeId = node.id;
  if (options.panTo) {
    panToNode(node.id);
  }
  renderInspector(node);
}

function updatePinButton() {
  const sim = state.simNodeMap.get(state.selectedNodeId);
  if (!sim) return;
  el.btnTogglePin.textContent = sim.pinned ? 'Unpin Node' : 'Pin Node';
}

function renderInspector(node) {
  const entry = getNodeMasteryEntry(node.id);
  const evaluation = entry?.evaluation || null;
  const tier = evaluation?.masteryTier || 'unexplored';
  const clusterColor = state.clusterColorMap.get(node.cluster) || '#6366f1';

  // Header badges
  el.inspClusterBadge.textContent = node.cluster;
  el.inspClusterBadge.style.borderColor = `${clusterColor}66`;
  el.inspClusterBadge.style.background = `${clusterColor}22`;

  el.inspDepthBadge.textContent = node.depth === 0 ? 'Root · Depth 0' : `Depth ${node.depth}`;
  el.inspTierBadge.textContent = TIER_COLORS[tier].label;
  el.inspTierBadge.className = `tier-pill tier-${tier}`;

  el.inspTitle.textContent = node.label;
  el.inspScoreValue.textContent = evaluation ? String(evaluation.score) : '—';
  el.inspScoreRing.className = `score-badge tier-${tier}`;
  el.inspSummary.textContent = node.summary;

  updatePinButton();

  // Prerequisite, dependent, and contrast chips
  const chain = getPrerequisiteChain(state.graph, node.id);
  const nodeById = new Map(state.graph.nodes.map((n) => [n.id, n]));

  renderConnectionChips(el.inspPrereqs, chain.directPrerequisites, nodeById, 'Root concept — no prerequisites');
  renderConnectionChips(el.inspDependents, chain.directDependents, nodeById, 'Leaf / synthesis concept');

  if (chain.contrasts.length > 0) {
    el.inspContrastsRow.hidden = false;
    renderConnectionChips(el.inspContrasts, chain.contrasts, nodeById, '', true);
  } else {
    el.inspContrastsRow.hidden = true;
  }

  // Keyword anchors (reflecting covered vs missing from latest evaluation)
  renderKeywordAnchors(node, evaluation);

  // Teach-back editor content
  el.teachbackInput.value = entry?.explanation || '';
  updateEditorWordCount();
  el.byokResponseBox.hidden = true;
  el.btnAskByok.hidden = !state.byok.enabled;

  // Evaluation breakdown panel
  if (evaluation && evaluation.score > 0) {
    renderEvaluationCard(evaluation);
  } else {
    el.evaluationSection.hidden = true;
  }
}

function renderConnectionChips(container, ids, nodeById, emptyText, isContrast = false) {
  container.innerHTML = '';
  if (!ids || ids.length === 0) {
    const empty = document.createElement('span');
    empty.className = 'chip-empty';
    empty.textContent = emptyText;
    container.appendChild(empty);
    return;
  }

  for (const id of ids) {
    const target = nodeById.get(id);
    if (!target) continue;
    const tier = getNodeTier(id);
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'nav-chip' + (isContrast ? ' nav-chip-contrast' : '');
    chip.innerHTML = `<span class="chip-dot" style="background:${TIER_COLORS[tier].ring}"></span><span>${escapeHtml(target.label)}</span>`;
    chip.addEventListener('click', () => selectNode(id, { panTo: true }));
    container.appendChild(chip);
  }
}

function renderKeywordAnchors(node, evaluation) {
  el.inspKeywords.innerHTML = '';
  const coveredLower = new Set((evaluation?.coveredConcepts || []).map((c) => c.toLowerCase()));
  const missingLower = new Set((evaluation?.missingConcepts || []).map((c) => c.toLowerCase()));

  for (const kw of (node.keywords || []).slice(0, 9)) {
    const span = document.createElement('span');
    const low = kw.toLowerCase();
    let cls = 'kw-tag';
    if (coveredLower.has(low)) cls += ' kw-covered';
    else if (evaluation && missingLower.has(low)) cls += ' kw-missing';
    span.className = cls;
    span.textContent = kw;
    el.inspKeywords.appendChild(span);
  }
}

function renderEvaluationCard(evaluation) {
  el.evaluationSection.hidden = false;
  const langMap = { en: 'EN · Deterministic', zh: '中文 · Deterministic', mixed: 'EN/中文 · Deterministic' };
  el.evalLangBadge.textContent = langMap[evaluation.diagnostics?.language] || 'Deterministic';

  const dims = ['coverage', 'clarity', 'analogy', 'depth'];
  for (const key of dims) {
    const dim = evaluation.dimensions[key];
    const valEl = document.getElementById(`bar-val-${key}`);
    const fillEl = document.getElementById(`bar-fill-${key}`);
    const detailEl = document.getElementById(`bar-detail-${key}`);

    valEl.textContent = `${dim.score}/100`;
    detailEl.textContent = dim.detail;

    fillEl.classList.remove('level-high', 'level-mid', 'level-low');
    fillEl.classList.add(dim.score >= 75 ? 'level-high' : dim.score >= 50 ? 'level-mid' : 'level-low');

    // Trigger smooth CSS transition
    fillEl.style.width = '0%';
    window.requestAnimationFrame(() => {
      fillEl.style.width = `${dim.score}%`;
    });
  }

  // Covered signals
  el.evalCovered.innerHTML = '';
  if (evaluation.coveredConcepts.length === 0) {
    el.evalCovered.innerHTML = '<span class="chip-empty">None matched yet</span>';
  } else {
    for (const term of evaluation.coveredConcepts.slice(0, 7)) {
      const pill = document.createElement('span');
      pill.className = 'signal-pill signal-pill-ok';
      pill.textContent = term;
      el.evalCovered.appendChild(pill);
    }
  }

  // Missing blind spots
  el.evalMissing.innerHTML = '';
  if (evaluation.missingConcepts.length === 0) {
    el.evalMissing.innerHTML = '<span class="chip-empty">No major blind spots!</span>';
  } else {
    for (const term of evaluation.missingConcepts) {
      const pill = document.createElement('span');
      pill.className = 'signal-pill signal-pill-warn';
      pill.textContent = term;
      el.evalMissing.appendChild(pill);
    }
  }

  // Socratic coaching prompts
  el.evalPrompts.innerHTML = '';
  for (const prompt of evaluation.coachingPrompts) {
    const li = document.createElement('li');
    li.textContent = prompt;
    el.evalPrompts.appendChild(li);
  }
}

function updateEditorWordCount() {
  const txt = el.teachbackInput.value.trim();
  const enWords = (txt.match(/[A-Za-z0-9'-]+/g) || []).length;
  const cjkChars = (txt.match(/[\u4e00-\u9fff]/g) || []).length;
  if (cjkChars > 0 && enWords > 0) {
    el.editorWordCount.textContent = `${enWords} words · ${cjkChars} 字`;
  } else if (cjkChars > 0) {
    el.editorWordCount.textContent = `${cjkChars} 字`;
  } else {
    el.editorWordCount.textContent = `${enWords} word${enWords === 1 ? '' : 's'}`;
  }
}

function runTeachBackEvaluation() {
  const node = state.graph?.nodes.find((n) => n.id === state.selectedNodeId);
  if (!node) return;

  const text = el.teachbackInput.value;
  const evaluation = evaluateExplanation(node, state.graph, text);

  const packState = getPackMastery();
  packState[node.id] = {
    explanation: text,
    evaluation,
    updatedAt: new Date().toISOString()
  };

  savePersistedState();
  refreshLearningPath();
  renderInspector(node);

  if (evaluation.score === 0) {
    showToast('Write a short plain-language explanation first.');
  } else if (evaluation.masteryTier === 'mastered') {
    showToast(`Mastered "${node.label}" (${evaluation.score}/100)!`);
  } else {
    showToast(`Evaluated: ${evaluation.score}/100 (${TIER_COLORS[evaluation.masteryTier].label})`);
  }
}

// ============================================================================
// Export Markdown Report
// ============================================================================

function handleExportReport() {
  const pack = state.packs.find((p) => p.id === state.activePackId);
  const title = pack?.title || state.graph?.title || 'Knowledge Atlas';
  const markdown = exportStudyReportMarkdown(title, state.graph, getPackMastery());

  const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slugifyConceptId(title)}-mastery-report.md`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);

  showToast(`Exported ${slugifyConceptId(title)}-mastery-report.md`);
}

// ============================================================================
// Custom Markdown Paste Modal
// ============================================================================

function openPasteModal() {
  el.pasteModal.hidden = false;
  el.customMarkdownInput.focus();
}

function closePasteModal() {
  el.pasteModal.hidden = true;
}

function handleBuildCustomAtlas() {
  const md = el.customMarkdownInput.value.trim();
  if (!md) {
    showToast('Paste some Markdown notes or load the sample doc first.');
    return;
  }

  const explicitTitle = el.customPackTitle.value.trim();
  const previewGraph = parseDocumentToGraph(md, { title: explicitTitle || undefined });
  if (!previewGraph.nodes.length) {
    showToast('Could not detect any concepts — add headings (## / ###) or **Term**: definitions.');
    return;
  }

  const title = explicitTitle || previewGraph.title || 'Custom Knowledge Atlas';
  const id = `custom-${slugifyConceptId(title)}-${Date.now().toString(36).slice(-4)}`;
  const customPack = {
    id,
    title,
    subtitle: 'User-imported Markdown Knowledge Atlas',
    category: 'Custom',
    markdown: md,
    isCustom: true
  };

  state.packs.push(customPack);
  closePasteModal();
  el.customPackTitle.value = '';
  el.customMarkdownInput.value = '';
  loadPack(id);
  showToast(`Generated "${title}" (${previewGraph.stats.nodeCount} concepts, ${previewGraph.stats.edgeCount} links)`);
}

// ============================================================================
// Optional BYOK OpenAI-Compatible Enhancer
// ============================================================================

function openByokDrawer() {
  el.byokEndpoint.value = state.byok.endpoint;
  el.byokModel.value = state.byok.model;
  el.byokKey.value = state.byok.apiKey;
  el.byokDrawer.hidden = false;
}

function closeByokDrawer() {
  el.byokDrawer.hidden = true;
}

function updateByokIndicators() {
  el.byokDot.className = state.byok.enabled ? 'status-dot status-dot-active' : 'status-dot status-dot-muted';
  el.btnAskByok.hidden = !state.byok.enabled;
}

async function handleAskByokCoach() {
  if (!state.byok.enabled || !state.byok.apiKey) {
    openByokDrawer();
    return;
  }
  const node = state.graph?.nodes.find((n) => n.id === state.selectedNodeId);
  if (!node) return;
  const explanation = el.teachbackInput.value.trim();
  if (!explanation) {
    showToast('Write a teach-back draft first before asking the AI Coach.');
    return;
  }

  const deterministicEval = evaluateExplanation(node, state.graph, explanation);
  el.btnAskByok.disabled = true;
  el.byokResponseBox.hidden = false;
  el.byokResponseBody.textContent = 'Requesting concise Socratic feedback from your configured endpoint...';

  try {
    const base = state.byok.endpoint.replace(/\/+$/, '');
    const res = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${state.byok.apiKey}`
      },
      body: JSON.stringify({
        model: state.byok.model || 'gpt-4o-mini',
        temperature: 0.4,
        max_tokens: 260,
        messages: [
          {
            role: 'system',
            content:
              'You are a concise Feynman Socratic tutor. Reply in the same language as the learner. Acknowledge one strength, pinpoint the sharpest conceptual gap, and ask 1–2 penetrating follow-up questions without lecturing.'
          },
          {
            role: 'user',
            content:
              `Concept: ${node.label}\nReference Summary: ${node.summary}\nDeterministic Blind Spots: ${deterministicEval.missingConcepts.join(', ') || 'none'}\n\nLearner Explanation:\n${explanation}`
          }
        ]
      })
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}: ${res.statusText}`);
    }
    const data = await res.json();
    const reply = data?.choices?.[0]?.message?.content?.trim();
    el.byokResponseBody.textContent = reply || 'No text content returned by endpoint.';
  } catch (err) {
    el.byokResponseBody.textContent = `Could not reach BYOK endpoint (${err.message}). The offline deterministic rubric remains fully active above.`;
  } finally {
    el.btnAskByok.disabled = false;
  }
}

// ============================================================================
// Utility & Event Wiring
// ============================================================================

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function bindUIEvents() {
  el.packSelect.addEventListener('change', (e) => {
    loadPack(e.target.value);
  });

  el.btnNextNode.addEventListener('click', () => {
    refreshLearningPath();
    if (state.learningPath.allMastered) {
      showToast('All concepts in this atlas are mastered!');
      fitGraphToView(false);
      return;
    }
    const next = state.learningPath.recommendedNext;
    if (next) {
      selectNode(next.id, { panTo: true });
      showToast(`Recommended next: ${next.label} (Depth ${next.depth})`);
    }
  });

  el.btnExportReport.addEventListener('click', handleExportReport);

  el.btnResetLayout.addEventListener('click', () => {
    state.userHasTransformedCamera = false;
    initSimulationNodes();
    fitGraphToView(false);
    updatePinButton();
    showToast('Reset physics layout');
  });

  // Search box
  el.graphSearch.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    el.btnClearSearch.hidden = state.searchQuery.length === 0;
  });

  el.graphSearch.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const matches = getMatchingSearchIds();
      if (matches && matches.size > 0) {
        const firstId = Array.from(matches)[0];
        selectNode(firstId, { panTo: true });
      }
    } else if (e.key === 'Escape') {
      state.searchQuery = '';
      el.graphSearch.value = '';
      el.btnClearSearch.hidden = true;
    }
  });

  el.btnClearSearch.addEventListener('click', () => {
    state.searchQuery = '';
    el.graphSearch.value = '';
    el.btnClearSearch.hidden = true;
    el.graphSearch.focus();
  });

  // Zoom controls
  el.btnZoomIn.addEventListener('click', () => {
    state.userHasTransformedCamera = true;
    state.cameraTarget = {
      x: state.camera.x,
      y: state.camera.y,
      scale: Math.min(2.35, state.camera.scale * 1.24)
    };
  });

  el.btnZoomOut.addEventListener('click', () => {
    state.userHasTransformedCamera = true;
    state.cameraTarget = {
      x: state.camera.x,
      y: state.camera.y,
      scale: Math.max(0.28, state.camera.scale * 0.8)
    };
  });

  el.btnZoomFit.addEventListener('click', () => {
    state.userHasTransformedCamera = false;
    fitGraphToView(false);
  });

  // Pin toggle
  el.btnTogglePin.addEventListener('click', () => {
    const sim = state.simNodeMap.get(state.selectedNodeId);
    if (!sim) return;
    sim.pinned = !sim.pinned;
    if (!sim.pinned) state.energy = Math.max(state.energy, 0.35);
    updatePinButton();
  });

  // Teach-back editor
  el.teachbackInput.addEventListener('input', updateEditorWordCount);
  el.teachbackInput.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      runTeachBackEvaluation();
    }
  });

  el.btnEvaluate.addEventListener('click', runTeachBackEvaluation);

  el.btnClearExplanation.addEventListener('click', () => {
    el.teachbackInput.value = '';
    updateEditorWordCount();
    const packState = getPackMastery();
    if (state.selectedNodeId && packState[state.selectedNodeId]) {
      delete packState[state.selectedNodeId];
      savePersistedState();
      refreshLearningPath();
      const node = state.graph.nodes.find((n) => n.id === state.selectedNodeId);
      if (node) renderInspector(node);
    }
    el.teachbackInput.focus();
  });

  el.btnResetProgress.addEventListener('click', () => {
    const packState = getPackMastery();
    if (Object.keys(packState).length === 0) {
      showToast('No saved progress in this pack yet.');
      return;
    }
    if (window.confirm('Reset all Feynman teach-back scores and explanations for the current pack?')) {
      state.masteryByPack[state.activePackId] = {};
      savePersistedState();
      refreshLearningPath();
      const node = state.graph.nodes.find((n) => n.id === state.selectedNodeId);
      if (node) renderInspector(node);
      showToast('Cleared progress for current knowledge pack.');
    }
  });

  // Paste Markdown Modal
  el.btnOpenPaste.addEventListener('click', openPasteModal);
  el.btnClosePaste.addEventListener('click', closePasteModal);
  el.btnCancelPaste.addEventListener('click', closePasteModal);
  el.pasteModal.addEventListener('click', (e) => {
    if (e.target === el.pasteModal) closePasteModal();
  });
  el.btnLoadSampleMd.addEventListener('click', () => {
    el.customPackTitle.value = 'Event-Driven Microservices & Outbox Pattern';
    el.customMarkdownInput.value = CUSTOM_MARKDOWN_SAMPLE;
  });
  el.btnBuildCustom.addEventListener('click', handleBuildCustomAtlas);

  // BYOK Drawer
  el.btnToggleByok.addEventListener('click', openByokDrawer);
  el.btnCloseByok.addEventListener('click', closeByokDrawer);
  el.byokDrawer.addEventListener('click', (e) => {
    if (e.target === el.byokDrawer) closeByokDrawer();
  });
  el.btnSaveByok.addEventListener('click', () => {
    const endpoint = el.byokEndpoint.value.trim() || 'https://api.openai.com/v1';
    const model = el.byokModel.value.trim() || 'gpt-4o-mini';
    const apiKey = el.byokKey.value.trim();
    if (!apiKey) {
      showToast('Enter an API key to enable optional BYOK coaching, or close to stay 100% offline.');
      return;
    }
    state.byok = { enabled: true, endpoint, model, apiKey };
    updateByokIndicators();
    closeByokDrawer();
    showToast('Optional BYOK AI Coach enabled for this tab session.');
  });
  el.btnClearByok.addEventListener('click', () => {
    state.byok = { enabled: false, endpoint: 'https://api.openai.com/v1', model: 'gpt-4o-mini', apiKey: '' };
    el.byokKey.value = '';
    el.byokResponseBox.hidden = true;
    updateByokIndicators();
    closeByokDrawer();
    showToast('Switched back to 100% offline deterministic mode.');
  });
  el.btnAskByok.addEventListener('click', handleAskByokCoach);

  // Global Escape to close modals
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!el.pasteModal.hidden) closePasteModal();
      if (!el.byokDrawer.hidden) closeByokDrawer();
    }
  });
}

// ============================================================================
// Bootstrap
// ============================================================================

function init() {
  loadPersistedState();
  resizeCanvas();

  let resizeRaf = null;
  const handleStageResize = () => {
    if (resizeRaf) window.cancelAnimationFrame(resizeRaf);
    resizeRaf = window.requestAnimationFrame(() => {
      resizeRaf = null;
      resizeCanvas();
      if (state.graph && !state.userHasTransformedCamera) {
        fitGraphToView(true);
      }
    });
  };

  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(handleStageResize);
    ro.observe(el.canvasStage);
  } else {
    window.addEventListener('resize', handleStageResize);
  }

  bindCanvasInteractions();
  bindUIEvents();
  updateByokIndicators();
  loadPack(state.activePackId);
  window.requestAnimationFrame(animationLoop);
}

init();
