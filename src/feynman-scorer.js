/**
 * Feynman Atlas Studio — Measurable Feynman Teach-Back Evaluator
 * Pure ES Module (zero dependencies, runs identically in Browser and Node.js >= 20).
 *
 * Scores a learner's plain-language explanation deterministically across 4 transparent
 * rubric dimensions (Core Concept Coverage, Plain-Language Clarity, Analogy & Grounding,
 * and Structural Depth & Boundary Awareness), supporting English and Chinese.
 */

import { computeLearningPath, getPrerequisiteChain } from './graph-engine.js';

/**
 * Bilingual concept equivalence bridge so Chinese explanations of English-authored
 * knowledge packs (and vice versa) accurately match domain concepts.
 */
const BILINGUAL_CONCEPT_MAP = {
  attention: ['注意力', '关注'],
  'multi-head': ['多头'],
  'scaled dot-product': ['缩放点积', '点积注意力'],
  'dot-product': ['点积', '内积'],
  query: ['查询', '提问'],
  key: ['键', '索引'],
  value: ['值', '内容'],
  q: ['查询', 'query'],
  k: ['键', 'key'],
  v: ['值', 'value'],
  softmax: ['归一化', '概率分布', '权重分布'],
  mask: ['掩码', '遮蔽'],
  masking: ['掩码', '遮蔽'],
  causal: ['因果', '自回归'],
  parallel: ['并行', '同时'],
  subspace: ['子空间', '视角'],
  subspaces: ['子空间', '视角'],
  projection: ['投影', '映射'],
  projections: ['投影', '映射'],
  concatenate: ['拼接', '合并'],
  concatenated: ['拼接', '合并'],
  concat: ['拼接', '合并'],
  token: ['词元', '令牌', '分词'],
  tokens: ['词元', '令牌', '分词'],
  tokenization: ['分词', '词元化'],
  embedding: ['嵌入', '向量表示'],
  embeddings: ['嵌入', '向量表示'],
  positional: ['位置', '顺序'],
  position: ['位置', '顺序'],
  rope: ['旋转位置编码', '旋转'],
  residual: ['残差', '跳跃连接'],
  layernorm: ['层归一化', '归一化'],
  normalization: ['归一化', '标准化'],
  gradient: ['梯度'],
  'feed-forward': ['前馈', '前馈网络'],
  ffn: ['前馈', '前馈网络'],
  autoregressive: ['自回归', '逐词生成'],
  cache: ['缓存'],
  'kv cache': ['键值缓存', '缓存'],
  quadratic: ['平方', '二次方'],
  flashattention: ['分块注意力', '显存优化', '闪存注意力'],
  sram: ['片上缓存', '高速缓存'],
  hbm: ['显存', '高带宽内存'],
  memory: ['内存', '显存'],
  overhead: ['开销', '成本'],
  redundant: ['冗余', '重复'],
  dimension: ['维度'],
  output: ['输出', '结果'],
  linguistic: ['语言', '语法', '语义'],
  session: ['会话'],
  stateful: ['有状态'],
  credentials: ['凭证', '密钥'],
  isolated: ['隔离'],
  boundary: ['边界'],
  routing: ['路由'],

  // MCP & Agent loops
  host: ['宿主', '主机'],
  client: ['客户端'],
  server: ['服务端', '服务器'],
  protocol: ['协议'],
  'json-rpc': ['远程过程调用', '消息格式'],
  transport: ['传输', '通信通道'],
  stdio: ['标准输入输出', '本地进程'],
  http: ['网络传输', '超文本协议'],
  tool: ['工具', '函数'],
  tools: ['工具', '函数'],
  resource: ['资源', '只读数据'],
  resources: ['资源', '只读数据'],
  prompt: ['提示', '提示词'],
  prompts: ['提示', '提示词'],
  schema: ['模式', '结构定义', '参数规范'],
  validation: ['校验', '验证'],
  react: ['推理行动', '思考行动'],
  loop: ['循环', '闭环'],
  observe: ['观察', '观测'],
  context: ['上下文'],
  compaction: ['压缩', '摘要'],
  budget: ['预算', '配额'],
  retry: ['重试', '恢复'],
  backoff: ['退避', '延迟重试'],
  sandbox: ['沙箱', '隔离'],
  sandboxing: ['沙箱', '隔离'],
  privilege: ['权限'],
  approval: ['审批', '人工确认'],
  injection: ['注入', '提示注入'],
  poisoning: ['投毒', '污染'],

  // Raft consensus
  state: ['状态', '状态机'],
  replicated: ['复制', '副本'],
  leader: ['领导者', '主节点'],
  follower: ['跟随者', '从节点'],
  candidate: ['候选人', '候选节点'],
  term: ['任期', '逻辑时钟'],
  terms: ['任期', '逻辑时钟'],
  heartbeat: ['心跳'],
  heartbeats: ['心跳'],
  election: ['选举'],
  timeout: ['超时'],
  randomized: ['随机', '随机化'],
  quorum: ['多数派', '法定人数', '过半'],
  majority: ['多数', '过半'],
  vote: ['投票', '选票'],
  requestvote: ['请求投票', '投票请求'],
  appendentries: ['追加日志', '日志复制'],
  log: ['日志'],
  commit: ['提交'],
  consensus: ['共识', '一致性'],
  'split-brain': ['脑裂', '双主'],
  partition: ['分区', '网络分区'],
  snapshot: ['快照'],
  snapshots: ['快照'],
  membership: ['成员变更', '节点变更'],

  // Hybrid RAG & RRF
  chunk: ['分块', '切片'],
  chunking: ['分块', '切片'],
  overlap: ['重叠'],
  bm25: ['关键词检索', '字面匹配', '词频'],
  lexical: ['词法', '字面', '关键词'],
  sparse: ['稀疏'],
  dense: ['稠密', '语义'],
  vector: ['向量'],
  vectors: ['向量'],
  similarity: ['相似度', '余弦相似度'],
  cosine: ['余弦'],
  hnsw: ['分层导航小世界', '近邻图', '近似最近邻'],
  ann: ['近似最近邻'],
  hybrid: ['混合', '融合'],
  retrieval: ['检索', '召回'],
  fusion: ['融合'],
  rrf: ['倒数排名融合', '排名融合'],
  rank: ['排名', '排序'],
  ranking: ['排序', '排名'],
  reranking: ['重排', '精排'],
  'cross-encoder': ['交叉编码器', '精排模型'],
  citation: ['引用', '溯源'],
  citations: ['引用', '溯源'],
  grounded: ['有据可依', '基于事实', '锚定'],
  hallucination: ['幻觉', '胡编'],
  recall: ['召回率'],
  precision: ['精确率'],
  ndcg: ['排序指标', '折损累计增益'],

  // Browser & React Fiber
  dom: ['文档对象模型', '节点树'],
  cssom: ['样式对象模型', '样式树'],
  render: ['渲染'],
  layout: ['布局', '重排'],
  reflow: ['重排', '回流'],
  paint: ['绘制', '重绘'],
  compositing: ['合成', '图层合成'],
  gpu: ['显卡', '图形处理器'],
  frame: ['帧'],
  jank: ['卡顿', '掉帧'],
  'main thread': ['主线程'],
  'virtual dom': ['虚拟dom', '虚拟树'],
  reconciliation: ['协调', '差异比较'],
  diff: ['差异比较', '比对'],
  fiber: ['纤程', '纤维', '工作单元'],
  'linked list': ['链表'],
  'double buffering': ['双缓冲', '双树切换'],
  'time slicing': ['时间切片', '时间分片'],
  priority: ['优先级'],
  lanes: ['车道', '优先级车道'],
  interrupt: ['中断', '打断'],
  interruptible: ['可中断', '可暂停'],
  atomic: ['原子', '不可中断']
};

const STOPWORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'for', 'from', 'has', 'have',
  'in', 'into', 'is', 'it', 'its', 'of', 'on', 'or', 'that', 'the', 'their',
  'this', 'to', 'was', 'were', 'will', 'with', 'how', 'what', 'when', 'where',
  'which', 'who', 'why', 'using', 'used', 'uses', 'via', 'vs', 'versus'
]);

const PROSE_CONNECTOR_RE = /\b(is|are|was|were|be|means|refers|works|allows|enables|lets|helps|makes|takes|gives|sends|stores|checks|splits|combines|merges|computes|tracks|prevents|ensures|keeps|runs|uses|builds|maps|finds|ranks|renders|updates|because|since|so|that|when|while|before|after|where|which|who|instead|rather|each|every|into|through|between|during|without|about)\b|是|把|将|通过|用来|可以|能够|让|使|会|先|再|从而|保证|防止|计算|合并|拆分|选择|因为|所以|比如|就像|相当于|本质上|核心|机制|过程|结果|然后|接着|如果|当|为了/gi;

const ANALOGY_PATTERNS = [
  /\b(like\s+a|like\s+an|just\s+like|acts?\s+like|works?\s+like|behaves?\s+like|is\s+like|similar\s+to|as\s+if|think\s+of(?:\s+it)?\s+(?:as|like)|imagine\s+(?:a|an|you|that)|analogy|metaphor|comparable\s+to|akin\s+to|same\s+way\s+as)\b/i,
  /就像|好比|相当于|打个比方|打比方|类比|如同|仿佛|想象一下|可以想象|把.{1,16}(?:看作|看成|当作|比作)/
];

const EXAMPLE_PATTERNS = [
  /\b(for\s+example|for\s+instance|e\.g\.|such\s+as|suppose|say\s+you|consider\s+a|walk\s+through|concrete(?:ly)?|in\s+practice|scenario|case\s+in\s+point|step\s+1|first[, ]+.*?(?:then|next))\b/i,
  /比如|例如|举个例子|举例来说|假设|假如|具体来说|实际中|第一步|首先.*?(?:然后|接着|最后)/
];

const CAUSAL_PATTERNS = [
  /\b(because|therefore|so\s+that|which\s+causes?|leads?\s+to|results?\s+in|in\s+order\s+to|this\s+ensures?|this\s+prevents?|as\s+a\s+result|thus|hence|consequently|by\s+[a-z]+ing)\b/i,
  /因为|所以|因此|从而|导致|为了|使得|于是|这样就能|才能|进而|避免|确保/
];

const BOUNDARY_PATTERNS = [
  /\b(however|trade-?off|limitation|drawback|downside|caveat|cost|expensive|overhead|bottleneck|risk|fails?\s+when|breaks?\s+when|unlike|whereas|compared\s+(?:to|with)|versus|vs\.?|instead\s+of|rather\s+than|at\s+the\s+expense\s+of|but\s+(?:it|this|they|if|when)|although|though|challenge|problem\s+(?:is|with)|redundant|latency|memory\s+overhead|o\(n[\^²]2\))\b/i,
  /缺点|局限|代价|权衡|瓶颈|开销|成本|风险|不足|弊端|不同于|相比|区别在于|但是|不过|然而|反之|问题在于|冗余|卡顿|延迟|失败|失效|如果.{1,14}(?:过多|太长|失败|断开)/
];

const PLAIN_FRAMING_RE = /\b(in\s+simple\s+terms|simply\s+put|essentially|in\s+plain|at\s+its\s+core|works\s+by|the\s+core\s+idea|basically|in\s+other\s+words|means\s+that|instead\s+of)\b|简单来说|通俗地说|本质上|核心思想|换句话说|其实就是|工作原理/i;

const MULTI_STEP_RE = /\b(first|second|third|next|then|finally|meanwhile|while|during|before|after|once|step)\b|首先|其次|再次|然后|接着|最后|同时|随后|一旦/gi;

/**
 * Simple light stemmer for English words so plurals / -ing / -ed match reliably.
 * @param {string} word
 * @returns {string}
 */
function lightStem(word) {
  const w = String(word || '').toLowerCase();
  if (w.length <= 3) return w;
  if (w.endsWith('ies') && w.length > 4) return w.slice(0, -3) + 'y';
  if (w.endsWith('ing') && w.length > 5) return w.slice(0, -3);
  if (w.endsWith('ed') && w.length > 4) return w.slice(0, -2);
  if (w.endsWith('es') && w.length > 4 && !w.endsWith('tes') && !w.endsWith('nes')) return w.slice(0, -2);
  if (w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us') && w.length > 3) return w.slice(0, -1);
  return w;
}

/**
 * Extract English word tokens and CJK character counts cleanly.
 */
function analyzeTextStats(text) {
  const trimmed = String(text || '').trim();
  const englishWords = trimmed.match(/[A-Za-z][A-Za-z0-9'-]*/g) || [];
  const cjkChars = trimmed.match(/[\u4e00-\u9fff]/g) || [];
  const sentences = trimmed
    .split(/(?:[.!?。！？;；]+|\r?\n)+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 1);

  const wordCount = englishWords.length;
  const cjkCharCount = cjkChars.length;
  const effectiveUnits = Math.round(wordCount + cjkCharCount / 1.8);

  let language = 'en';
  if (cjkCharCount > 0 && wordCount === 0) language = 'zh';
  else if (cjkCharCount >= 8 && cjkCharCount >= wordCount * 1.2) language = 'zh';
  else if (cjkCharCount >= 4 && wordCount >= 4) language = 'mixed';

  return {
    trimmed,
    englishWords,
    cjkChars,
    sentences,
    wordCount,
    cjkCharCount,
    effectiveUnits,
    sentenceCount: sentences.length,
    language
  };
}

/**
 * Strip parenthetical qualifiers from a concept or prerequisite title, e.g.
 * "JSON-RPC 2.0 Transport (stdio & Streamable HTTP)" -> "JSON-RPC 2.0 Transport".
 * @param {string} text
 * @returns {string}
 */
function stripParentheticalSuffix(text) {
  return String(text || '')
    .replace(/\s*[（(][^）)]*[）)]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Determine whether `explanationLower` mentions `conceptTerm` (either directly,
 * with parenthetical suffixes stripped, via punctuation-normalized phrase/stemmed
 * sub-tokens, or via bilingual equivalents).
 */
function matchesConcept(explanationLower, explanationStems, conceptTerm) {
  const rawTerm = String(conceptTerm || '').trim().toLowerCase();
  if (!rawTerm) return false;

  const strippedTerm = stripParentheticalSuffix(rawTerm).toLowerCase();
  const variants = strippedTerm && strippedTerm !== rawTerm
    ? [rawTerm, strippedTerm]
    : [rawTerm];

  // Normalize punctuation in explanation once for fuzzy phrase comparisons
  const normalizedExpl = explanationLower
    .replace(/[,:&+;/\\]+/g, ' ')
    .replace(/\s+/g, ' ');

  for (const term of variants) {
    // 1. Direct CJK substring match
    if (/[\u4e00-\u9fff]/.test(term)) {
      if (explanationLower.includes(term)) return true;
    }

    // 2. Direct English / alphanumeric technical phrase match (supports dots, commas, &, +, :)
    if (term.length === 1) {
      const symRe = new RegExp(`(?<![a-z0-9])${term}(?![a-z0-9])`, 'i');
      if (symRe.test(explanationLower)) return true;
    } else if (/[a-z0-9]/i.test(term)) {
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, 'i');
      if (re.test(explanationLower)) return true;

      // Punctuation-normalized direct phrase match (e.g. "Host Client and Server Topology")
      const normTerm = term
        .replace(/[,:&+;/\\]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (normTerm && normTerm !== term) {
        const normEscaped = normTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const normRe = new RegExp(`(?<![a-z0-9])${normEscaped}(?![a-z0-9])`, 'i');
        if (normRe.test(normalizedExpl)) return true;
      }

      // Token-level / stemmed match supporting version numbers & hyphenated terms (e.g. "json-rpc", "2.0", "16.6ms")
      const parts = normTerm
        .split(/[\s/_]+/)
        .map((p) => p.replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, ''))
        .filter((p) => p.length >= 2 && !STOPWORDS.has(p));

      if (parts.length > 1) {
        const matchedParts = parts.filter((p) => {
          if (explanationStems.has(lightStem(p))) return true;
          const escP = p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          if (new RegExp(`(?<![a-z0-9])${escP}(?![a-z0-9])`, 'i').test(explanationLower)) return true;
          // Also allow hyphenated tokens like "json-rpc" to match if both halves appear
          if (p.includes('-')) {
            const sub = p.split('-').filter((s) => s.length >= 2);
            return sub.length > 0 && sub.every((s) => explanationStems.has(lightStem(s)) || explanationLower.includes(s));
          }
          return false;
        });
        if (matchedParts.length === parts.length) return true;
        if (parts.length >= 3 && matchedParts.length >= Math.ceil(parts.length * 0.66)) return true;
      } else if (parts.length === 1 && parts[0].length >= 4) {
        const single = parts[0];
        if (explanationStems.has(lightStem(single))) return true;
        if (single.includes('-')) {
          const sub = single.split('-').filter((s) => s.length >= 2 && !STOPWORDS.has(s));
          if (sub.length > 0 && sub.every((s) => explanationStems.has(lightStem(s)) || explanationLower.includes(s))) {
            return true;
          }
        }
      }
    }

    // 3. Bilingual concept bridge lookup (exact term or sub-tokens)
    const candidatesToBridge = [term, ...term.split(/[\s,:/_&-]+/).filter((p) => p.length >= 1)];
    for (const cand of candidatesToBridge) {
      const equivalents = BILINGUAL_CONCEPT_MAP[cand] || BILINGUAL_CONCEPT_MAP[lightStem(cand)];
      if (equivalents) {
        for (const eq of equivalents) {
          if (explanationLower.includes(eq.toLowerCase())) return true;
        }
      }
    }
  }

  return false;
}

/**
 * Build the target concept bank for a node: core non-title-echo concepts + prerequisite links.
 */
function buildTargetConceptBank(node, graph) {
  const labelTokens = new Set(
    (String(node?.label || '').toLowerCase().match(/[a-z0-9]+|[\u4e00-\u9fff]{2,}/g) || [])
      .map((t) => lightStem(t))
  );

  const isPureLabelEcho = (term) => {
    const low = String(term || '').toLowerCase().trim();
    if (!low) return true;
    if (low === String(node?.label || '').toLowerCase().trim()) return true;
    const tokens = low.match(/[a-z0-9]+|[\u4e00-\u9fff]{2,}/g) || [];
    if (tokens.length === 0) return false;
    return tokens.every((t) => STOPWORDS.has(t) || labelTokens.has(lightStem(t)));
  };

  const isFormulaSymbol = (term) =>
    /^[a-z]$/.test(term) ||
    /^[A-Za-z]_[A-Za-z0-9]+$/.test(term) ||
    /^[A-Z]\s*x\s*[A-Z]$/i.test(term);

  const coreTargets = [];
  const seen = new Set();
  const pushCore = (term) => {
    const clean = String(term || '').trim();
    const low = clean.toLowerCase();
    if (!clean || seen.has(low) || isFormulaSymbol(clean)) return;
    seen.add(low);
    coreTargets.push(clean);
  };

  // Prefer keywords that aren't just echoing the node title
  for (const kw of node?.keywords || []) {
    if (!isPureLabelEcho(kw)) pushCore(kw);
  }
  for (const inline of node?.inlineTerms || []) {
    if (!isPureLabelEcho(inline)) pushCore(inline);
  }
  // If very few non-label keywords exist (tiny custom doc), allow label keywords as fallback
  if (coreTargets.length < 3) {
    for (const kw of node?.keywords || []) {
      pushCore(kw);
    }
  }

  // Gather prerequisite & neighbor nodes
  const nodeMap = new Map((graph?.nodes || []).map((n) => [n.id, n]));
  const chain = getPrerequisiteChain(graph, node?.id);

  const prerequisiteTargets = chain.directPrerequisites
    .map((pid) => nodeMap.get(pid))
    .filter(Boolean)
    .map((pNode) => {
      const coreTitle = stripParentheticalSuffix(pNode.label);
      const matchTerms = [pNode.label];
      if (coreTitle && coreTitle !== pNode.label) matchTerms.push(coreTitle);
      for (const kw of (pNode.keywords || []).slice(0, 3)) {
        if (!matchTerms.includes(kw)) matchTerms.push(kw);
      }
      return {
        id: pNode.id,
        label: pNode.label,
        matchTerms
      };
    });

  const neighborTargets = [...chain.directDependents, ...chain.contrasts, ...chain.related]
    .map((nid) => nodeMap.get(nid))
    .filter(Boolean)
    .slice(0, 3);

  return {
    coreTargets: coreTargets.slice(0, 8),
    prerequisiteTargets,
    neighborTargets,
    labelTokens
  };
}

/**
 * Evaluate a learner's plain-language explanation across 4 deterministic Feynman rubric dimensions.
 *
 * @param {object} node - Concept node from `parseDocumentToGraph`
 * @param {object} graph - Full concept graph
 * @param {string} explanationText - Learner's teach-back explanation (English or Chinese)
 */
export function evaluateExplanation(node, graph, explanationText) {
  const stats = analyzeTextStats(explanationText);
  const bank = buildTargetConceptBank(node, graph);

  // Fast path: empty or whitespace-only explanation
  if (stats.trimmed.length === 0) {
    const missing = [
      ...bank.prerequisiteTargets.map((p) => p.label),
      ...bank.coreTargets.slice(0, 4)
    ].slice(0, 5);

    return {
      score: 0,
      masteryTier: 'unexplored',
      dimensions: {
        coverage: { score: 0, weight: 0.35, label: 'Core Concept Coverage', detail: 'No explanation submitted yet.' },
        clarity: { score: 0, weight: 0.25, label: 'Plain-Language Clarity', detail: 'Write in your own plain words.' },
        analogy: { score: 0, weight: 0.20, label: 'Analogy & Grounding', detail: 'Add a concrete example or everyday analogy.' },
        depth: { score: 0, weight: 0.20, label: 'Structural Depth & Boundaries', detail: 'Explain how it works and one key trade-off.' }
      },
      coveredConcepts: [],
      missingConcepts: missing,
      coachingPrompts: [
        `Start by explaining "${node.label}" in two plain sentences as if teaching a smart beginner.`,
        bank.prerequisiteTargets[0]
          ? `Connect it to its prerequisite "${bank.prerequisiteTargets[0].label}" — why is that foundation needed here?`
          : `Give one concrete example or analogy that shows "${node.label}" in action.`
      ],
      strengths: [],
      diagnostics: {
        wordCount: 0,
        cjkCharCount: 0,
        effectiveUnits: 0,
        sentenceCount: 0,
        circularityRatio: 0,
        jargonRatio: 0,
        language: 'en'
      }
    };
  }

  const lower = stats.trimmed.toLowerCase();
  const stems = new Set(stats.englishWords.map((w) => lightStem(w)));

  // Measure explanatory prose glue (prevents bare keyword-list stuffing!)
  const connectorMatches = stats.trimmed.match(PROSE_CONNECTOR_RE) || [];
  const connectorRatio = connectorMatches.length / Math.max(1, stats.effectiveUnits);
  const isBareList =
    connectorMatches.length <= 1 &&
    stats.sentenceCount <= 1 &&
    stats.effectiveUnits >= 4;

  // ---------------------------------------------------------------------------
  // DIMENSION 1: Core Concept Coverage (35%)
  // ---------------------------------------------------------------------------
  const coveredConcepts = [];
  const missingCore = [];

  for (const term of bank.coreTargets) {
    if (matchesConcept(lower, stems, term)) {
      coveredConcepts.push(term);
    } else {
      missingCore.push(term);
    }
  }

  const coveredPrereqs = [];
  const missingPrereqs = [];
  for (const prereq of bank.prerequisiteTargets) {
    const hit = prereq.matchTerms.some((t) => matchesConcept(lower, stems, t));
    if (hit) {
      coveredPrereqs.push(prereq.label);
      if (!coveredConcepts.includes(prereq.label)) coveredConcepts.push(prereq.label);
    } else {
      missingPrereqs.push(prereq.label);
    }
  }

  let neighborBonusHits = 0;
  for (const neighbor of bank.neighborTargets) {
    const nLabel = neighbor.label.replace(/\s*[（(][^）)]+[）)]/g, '').trim();
    if (matchesConcept(lower, stems, nLabel)) {
      neighborBonusHits++;
    }
  }

  // Reach full core coverage at ~62% of core targets (learners shouldn't memorize every synonym)
  const targetDenominator = Math.max(1, Math.min(bank.coreTargets.length, Math.ceil(bank.coreTargets.length * 0.62)));
  const coreHitCount = coveredConcepts.filter((c) => bank.coreTargets.includes(c)).length;
  const coreRatio = Math.min(1, coreHitCount / targetDenominator);

  let coverageScore = Math.round(coreRatio * 80);

  if (bank.prerequisiteTargets.length > 0) {
    const prereqRatio = coveredPrereqs.length / bank.prerequisiteTargets.length;
    coverageScore += Math.round(prereqRatio * 20);
  } else {
    // Root node: award remaining 20 pts from core richness or neighbor linkage
    coverageScore += Math.round(Math.min(1, coreRatio + neighborBonusHits * 0.25) * 20);
  }

  if (neighborBonusHits > 0) {
    coverageScore = Math.min(100, coverageScore + Math.min(8, neighborBonusHits * 4));
  }

  // Anti-keyword-stuffing guard
  if (isBareList || connectorRatio < 0.04) {
    coverageScore = Math.min(coverageScore, 38);
  }
  if (stats.effectiveUnits < 8) {
    coverageScore = Math.min(coverageScore, 35);
  }
  coverageScore = Math.max(0, Math.min(100, coverageScore));

  // ---------------------------------------------------------------------------
  // DIMENSION 2: Plain-Language Clarity & Jargon Control (25%)
  // ---------------------------------------------------------------------------
  const contentEnglish = stats.englishWords
    .map((w) => w.toLowerCase())
    .filter((w) => w.length >= 2 && !STOPWORDS.has(w));

  const titleRepeatCount = contentEnglish.filter((w) => bank.labelTokens.has(lightStem(w))).length;

  // Also check Chinese label repetition
  let cjkTitleRepeatBoost = 0;
  const cjkLabelChunks = String(node.label || '').match(/[\u4e00-\u9fff]{2,}/g) || [];
  for (const chunk of cjkLabelChunks) {
    const occurrences = lower.split(chunk).length - 1;
    if (occurrences >= 2 && stats.cjkCharCount < chunk.length * occurrences * 2.2) {
      cjkTitleRepeatBoost = 0.45;
    }
  }

  const circularityRatio = Math.min(
    1,
    Math.max(
      contentEnglish.length > 0 ? titleRepeatCount / contentEnglish.length : 0,
      cjkTitleRepeatBoost
    )
  );

  // Detect explicit circular phrasing ("X is X", "X is a kind of X", "X就是X")
  const simpleLabel = String(node.label || '').replace(/\s*[（(][^）)]+[）)]/g, '').trim().toLowerCase();
  const escapedLabel = simpleLabel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const tautologyPattern = simpleLabel.length >= 4
    ? new RegExp(`${escapedLabel}\\s+(?:is|means|refers\\s+to)\\s+(?:a|an|the)?\\s*[^.!?]{0,24}${escapedLabel.split(/\s+/)[0]}`, 'i')
    : null;
  const isTautological = Boolean(tautologyPattern && tautologyPattern.test(lower)) || circularityRatio >= 0.48;

  // Detect unexplained dense acronyms/jargon tokens
  const acronymTokens = stats.trimmed.match(/\b[A-Z]{2,}[0-9A-Za-z-]*\b|\bO\([^)]+\)/g) || [];
  const uniqueAcronyms = new Set(acronymTokens);
  // Acronym is considered explained if followed by parenthetical or framing phrase
  const hasParentheticalDef = /[（(][^）)]{3,40}[）)]/.test(stats.trimmed);
  const acronymDensity = acronymTokens.length / Math.max(1, stats.effectiveUnits);
  const jargonRatio = Number(Math.min(1, acronymDensity + (isBareList ? 0.4 : 0)).toFixed(2));

  let clarityScore = 82;

  // Circularity penalties
  if (circularityRatio >= 0.55) {
    clarityScore -= 56;
  } else if (circularityRatio >= 0.40) {
    clarityScore -= 38;
  } else if (circularityRatio >= 0.28) {
    clarityScore -= 18;
  }
  if (isTautological && stats.effectiveUnits < 28) {
    clarityScore = Math.min(clarityScore, 28);
  }

  // Unexplained jargon / bare list penalties
  if (isBareList) {
    clarityScore -= 48;
  } else if (acronymDensity >= 0.32 && !hasParentheticalDef) {
    clarityScore -= 38;
  } else if (acronymDensity >= 0.20 && uniqueAcronyms.size >= 4 && !hasParentheticalDef) {
    clarityScore -= 20;
  }

  // Readability / sentence pacing adjustments
  const avgUnitsPerSentence = stats.effectiveUnits / Math.max(1, stats.sentenceCount);
  if (stats.sentenceCount >= 2 && avgUnitsPerSentence >= 7 && avgUnitsPerSentence <= 42) {
    clarityScore += 10;
  } else if (stats.sentenceCount === 1 && stats.effectiveUnits > 55) {
    clarityScore -= 12; // Run-on wall of text
  } else if (stats.effectiveUnits < 10) {
    clarityScore -= 26;
  }

  // Reward clear plain-language framing
  if (PLAIN_FRAMING_RE.test(stats.trimmed) && !isBareList) {
    clarityScore += 8;
  }
  if (connectorRatio >= 0.10 && !isTautological) {
    clarityScore += 4;
  }

  clarityScore = Math.max(0, Math.min(100, Math.round(clarityScore)));

  // ---------------------------------------------------------------------------
  // DIMENSION 3: Analogy & Concrete Grounding (20%)
  // ---------------------------------------------------------------------------
  const hasAnalogy = ANALOGY_PATTERNS.some((re) => re.test(stats.trimmed));
  const hasExample = EXAMPLE_PATTERNS.some((re) => re.test(stats.trimmed));
  const hasCausal = CAUSAL_PATTERNS.some((re) => re.test(stats.trimmed));

  let analogyScore = 0;
  if (hasAnalogy) analogyScore += 46;
  if (hasExample) analogyScore += 36;
  if (hasCausal) analogyScore += 30;

  // Small baseline if multi-sentence concrete prose even without explicit cue words
  if (analogyScore === 0 && !isBareList && !isTautological && stats.effectiveUnits >= 22) {
    analogyScore = 18;
  }
  if (isBareList || stats.effectiveUnits < 8) {
    analogyScore = Math.min(analogyScore, 10);
  }
  analogyScore = Math.max(0, Math.min(100, Math.round(analogyScore)));

  // ---------------------------------------------------------------------------
  // DIMENSION 4: Structural Depth & Boundary Awareness (20%)
  // ---------------------------------------------------------------------------
  let lengthPoints = 5;
  if (stats.effectiveUnits >= 50) lengthPoints = 40;
  else if (stats.effectiveUnits >= 32) lengthPoints = 33;
  else if (stats.effectiveUnits >= 18) lengthPoints = 22;
  else if (stats.effectiveUnits >= 10) lengthPoints = 14;

  const multiStepMatches = stats.trimmed.match(MULTI_STEP_RE) || [];
  let structurePoints = 0;
  if (stats.sentenceCount >= 3) structurePoints = 25;
  else if (stats.sentenceCount === 2) structurePoints = 18;
  else if (multiStepMatches.length >= 2) structurePoints = 14;
  else if (!isBareList && stats.effectiveUnits >= 14) structurePoints = 8;

  const hasBoundary = BOUNDARY_PATTERNS.some((re) => re.test(stats.trimmed));
  const boundaryPoints = hasBoundary ? 35 : 0;

  let depthScore = lengthPoints + structurePoints + boundaryPoints;
  if (isBareList || isTautological) {
    depthScore = Math.min(depthScore, 26);
  }
  depthScore = Math.max(0, Math.min(100, Math.round(depthScore)));

  // ---------------------------------------------------------------------------
  // Composite Score & Mastery Tier
  // ---------------------------------------------------------------------------
  let composite = Math.round(
    coverageScore * 0.35 +
    clarityScore * 0.25 +
    analogyScore * 0.20 +
    depthScore * 0.20
  );

  // Guardrails against trivial or circular answers sneaking into high tiers
  if (stats.effectiveUnits < 8) {
    composite = Math.min(composite, 25);
  }
  if (isTautological && stats.effectiveUnits < 28) {
    composite = Math.min(composite, 38);
  }
  if (isBareList) {
    composite = Math.min(composite, 36);
  }

  composite = Math.max(0, Math.min(100, composite));

  const masteryTier =
    composite >= 80
      ? 'mastered'
      : composite >= 55
        ? 'explained'
        : composite > 0
          ? 'exposed'
          : 'unexplored';

  // Priority blind spots: missing prerequisites first, then missing core concepts
  const missingConcepts = [...missingPrereqs, ...missingCore].slice(0, 5);

  // ---------------------------------------------------------------------------
  // Actionable Socratic Coaching Prompts & Strengths
  // ---------------------------------------------------------------------------
  const coachingPrompts = [];
  const strengths = [];

  if (coverageScore >= 75) {
    strengths.push(`Strong conceptual coverage (${coveredConcepts.length} core concepts connected).`);
  }
  if (clarityScore >= 80) {
    strengths.push('Clear, non-circular plain-language explanation.');
  }
  if (analogyScore >= 70) {
    strengths.push('Grounded abstract mechanics with concrete intuition and causality.');
  }
  if (depthScore >= 75) {
    strengths.push('Good structural depth with explicit trade-off or boundary awareness.');
  }

  if (isBareList) {
    coachingPrompts.push(
      `Your response reads like a keyword list. Rewrite it as 2–3 complete sentences explaining how "${node.label}" actually works step by step.`
    );
  } else if (isTautological || clarityScore < 65) {
    coachingPrompts.push(
      `Avoid defining "${node.label}" using its own name or unexplained acronyms — how would you describe its job using everyday verbs?`
    );
  }

  if (missingPrereqs.length > 0) {
    coachingPrompts.push(
      `How does "${node.label}" depend on "${missingPrereqs[0]}"? Add one sentence bridging that prerequisite.`
    );
  }

  if (missingCore.length > 0 && coverageScore < 85) {
    const focusTerms = missingCore.slice(0, 2).map((t) => `"${t}"`).join(' and ');
    coachingPrompts.push(
      `Blind spot check: your explanation didn't mention ${focusTerms}. What role does it play inside "${node.label}"?`
    );
  }

  if (!hasAnalogy && analogyScore < 75) {
    coachingPrompts.push(
      `Feynman grounding challenge: what real-world analogy ("think of it like...") or concrete walkthrough makes "${node.label}" immediately intuitive?`
    );
  } else if (!hasCausal && analogyScore < 75) {
    coachingPrompts.push(
      `Make the cause-and-effect explicit: *because* "${node.label}" does X, *what* problem does it solve?`
    );
  }

  if (!hasBoundary && depthScore < 80) {
    const contrastNeighbor = bank.neighborTargets[0];
    coachingPrompts.push(
      contrastNeighbor
        ? `Boundary check: what is a key trade-off or failure mode of "${node.label}", and how does it contrast with "${contrastNeighbor.label}"?`
        : `Boundary check: when does "${node.label}" become expensive, risky, or break down? State one concrete trade-off.`
    );
  }

  if (coachingPrompts.length === 0) {
    const nextNeighbor = bank.neighborTargets[0];
    coachingPrompts.push(
      nextNeighbor
        ? `Mastery stretch: explain how "${node.label}" unlocks or interacts with "${nextNeighbor.label}" in a real production system.`
        : `Mastery achieved! Try explaining "${node.label}" under a strict 2-sentence constraint without losing its core trade-off.`
    );
  }

  const coverageDetail = `${coreHitCount}/${bank.coreTargets.length} core concepts` +
    (bank.prerequisiteTargets.length > 0 ? ` · ${coveredPrereqs.length}/${bank.prerequisiteTargets.length} prerequisites` : '');

  const clarityDetail = isBareList
    ? 'Detected bare keyword list without explanatory sentences'
    : isTautological
      ? 'Circular self-definition detected'
      : acronymDensity >= 0.25 && !hasParentheticalDef
        ? 'High unexplained acronym density'
        : `${stats.sentenceCount} readable sentence${stats.sentenceCount === 1 ? '' : 's'}`;

  const analogySignals = [
    hasAnalogy ? 'analogy' : null,
    hasExample ? 'concrete example' : null,
    hasCausal ? 'causality' : null
  ].filter(Boolean);
  const analogyDetail = analogySignals.length > 0
    ? `Detected: ${analogySignals.join(' + ')}`
    : 'No analogy, concrete example, or causal bridge detected';

  const depthDetail = `${stats.effectiveUnits} conceptual units` +
    (hasBoundary ? ' · trade-off/boundary identified' : ' · missing limitation/trade-off');

  return {
    score: composite,
    masteryTier,
    dimensions: {
      coverage: { score: coverageScore, weight: 0.35, label: 'Core Concept Coverage', detail: coverageDetail },
      clarity: { score: clarityScore, weight: 0.25, label: 'Plain-Language Clarity', detail: clarityDetail },
      analogy: { score: analogyScore, weight: 0.20, label: 'Analogy & Grounding', detail: analogyDetail },
      depth: { score: depthScore, weight: 0.20, label: 'Structural Depth & Boundaries', detail: depthDetail }
    },
    coveredConcepts,
    missingConcepts,
    coachingPrompts: coachingPrompts.slice(0, 4),
    strengths,
    diagnostics: {
      wordCount: stats.wordCount,
      cjkCharCount: stats.cjkCharCount,
      effectiveUnits: stats.effectiveUnits,
      sentenceCount: stats.sentenceCount,
      circularityRatio: Number(circularityRatio.toFixed(2)),
      jargonRatio,
      language: stats.language
    }
  };
}

/**
 * Format a clean, GitHub-ready Markdown Mastery Portfolio Report from the learner's session state.
 *
 * @param {string} packTitle
 * @param {object} graph
 * @param {Record<string, { explanation?: string, evaluation?: object, score?: number, masteryTier?: string }>} masteryState
 * @returns {string}
 */
export function exportStudyReportMarkdown(packTitle, graph, masteryState = {}) {
  const title = packTitle || graph?.title || 'Knowledge Atlas';
  const nodes = graph?.nodes || [];
  const state = masteryState || {};

  // Build normalized lookup for computeLearningPath
  const normalizedMap = {};
  for (const node of nodes) {
    const entry = state[node.id];
    if (!entry) continue;
    normalizedMap[node.id] = entry.evaluation || entry;
  }

  const path = computeLearningPath(graph, normalizedMap);
  const tiers = { mastered: [], explained: [], exposed: [], unexplored: [] };

  for (const node of nodes) {
    const entry = state[node.id];
    const evalObj = entry?.evaluation || entry || null;
    const tier = evalObj?.masteryTier || 'unexplored';
    if (tiers[tier]) {
      tiers[tier].push({ node, entry, evalObj });
    } else {
      tiers.unexplored.push({ node, entry, evalObj });
    }
  }

  const timestamp = new Date().toISOString().split('T')[0];
  const barWidth = 20;
  const filled = Math.round((path.readinessPercentage / 100) * barWidth);
  const progressBar = '█'.repeat(filled) + '░'.repeat(Math.max(0, barWidth - filled));

  const lines = [];
  lines.push(`# Feynman Mastery Report — ${title}`);
  lines.push('');
  lines.push(`> Generated by **Feynman Atlas Studio** on ${timestamp}`);
  lines.push('');
  lines.push('## Mastery Overview');
  lines.push('');
  lines.push(`- **Overall Readiness:** \`[${progressBar}]\` **${path.readinessPercentage}%**`);
  lines.push(`- **Mastered:** ${tiers.mastered.length} / ${nodes.length} concepts`);
  lines.push(`- **Explained (In Progress):** ${tiers.explained.length}`);
  lines.push(`- **Exposed (Needs Revision):** ${tiers.exposed.length}`);
  lines.push(`- **Unexplored:** ${tiers.unexplored.length}`);
  lines.push('');

  // Concept table
  lines.push('## Concept Mastery Matrix');
  lines.push('');
  lines.push('| Concept | Cluster | Depth | Tier | Score |');
  lines.push('| :--- | :--- | :---: | :--- | :---: |');
  const orderedNodes = (graph?.learningOrder || nodes.map((n) => n.id))
    .map((id) => nodes.find((n) => n.id === id))
    .filter(Boolean);

  const tierBadge = {
    mastered: 'Mastered',
    explained: 'Explained',
    exposed: 'Exposed',
    unexplored: 'Unexplored'
  };

  for (const node of orderedNodes) {
    const entry = state[node.id];
    const evalObj = entry?.evaluation || entry;
    const tier = evalObj?.masteryTier || 'unexplored';
    const score = Number.isFinite(evalObj?.score) ? `${evalObj.score}/100` : '—';
    lines.push(`| ${node.label} | ${node.cluster} | ${node.depth} | ${tierBadge[tier] || 'Unexplored'} | ${score} |`);
  }
  lines.push('');

  // Mastered teach-backs
  lines.push('## Mastered Teach-Back Portfolio');
  lines.push('');
  if (tiers.mastered.length === 0) {
    lines.push('_No concepts have reached the Mastered tier (80+) yet. Teach back a root concept to earn your first mastery badge._');
    lines.push('');
  } else {
    for (const { node, entry, evalObj } of tiers.mastered) {
      lines.push(`### ${node.label} — ${evalObj.score}/100`);
      lines.push('');
      if (entry?.explanation) {
        const quoted = String(entry.explanation)
          .trim()
          .split(/\r?\n/)
          .map((l) => `> ${l}`)
          .join('\n');
        lines.push(quoted);
        lines.push('');
      }
      if (evalObj?.dimensions) {
        const d = evalObj.dimensions;
        lines.push(
          `- **Rubric:** Coverage ${d.coverage.score} · Clarity ${d.clarity.score} · Analogy ${d.analogy.score} · Depth ${d.depth.score}`
        );
      }
      if (evalObj?.coveredConcepts?.length) {
        lines.push(`- **Covered Concepts:** ${evalObj.coveredConcepts.join(', ')}`);
      }
      lines.push('');
    }
  }

  // Blind spots & active revisions
  const needsWork = [...tiers.explained, ...tiers.exposed];
  lines.push('## Active Blind Spots & Coaching Queue');
  lines.push('');
  if (needsWork.length === 0) {
    lines.push('_No active blind spots recorded._');
    lines.push('');
  } else {
    for (const { node, evalObj } of needsWork) {
      lines.push(`### ${node.label} (${evalObj.masteryTier}, ${evalObj.score}/100)`);
      if (evalObj?.missingConcepts?.length) {
        lines.push(`- **Blind Spots:** ${evalObj.missingConcepts.join(', ')}`);
      }
      if (evalObj?.coachingPrompts?.length) {
        lines.push(`- **Next Socratic Prompt:** ${evalObj.coachingPrompts[0]}`);
      }
      lines.push('');
    }
  }

  // Recommended next steps
  lines.push('## Recommended Next Study Path');
  lines.push('');
  if (path.allMastered) {
    lines.push('All concepts in this atlas are mastered! Consider pasting your own design doc or research paper to synthesize a new knowledge atlas.');
  } else if (path.nextNodes.length > 0) {
    for (const nextNode of path.nextNodes.slice(0, 4)) {
      lines.push(`1. **${nextNode.label}** _(${nextNode.cluster}, Depth ${nextNode.depth})_ — ${nextNode.summary}`);
    }
  } else {
    lines.push('_Review prerequisite foundations to unlock remaining concepts._');
  }
  lines.push('');

  return lines.join('\n');
}
