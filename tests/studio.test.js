import test from 'node:test';
import assert from 'node:assert/strict';

import {
  parseDocumentToGraph,
  computeLearningPath,
  getPrerequisiteChain,
  slugifyConceptId
} from '../src/graph-engine.js';
import {
  evaluateExplanation,
  exportStudyReportMarkdown
} from '../src/feynman-scorer.js';
import {
  KNOWLEDGE_PACKS,
  CUSTOM_MARKDOWN_SAMPLE,
  getPackById
} from '../src/packs.js';

/**
 * Helper to verify that all surviving 'prerequisite' edges in a graph form a strict DAG
 * and agree with graph.learningOrder.
 */
function assertStrictPrerequisiteDAG(graph) {
  const orderPos = new Map(graph.learningOrder.map((id, idx) => [id, idx]));
  assert.equal(
    orderPos.size,
    graph.nodes.length,
    'learningOrder must include every node exactly once'
  );

  for (const edge of graph.edges) {
    assert.notEqual(edge.source, edge.target, 'Graph must not contain self-loops');
    if (edge.type === 'prerequisite') {
      const srcPos = orderPos.get(edge.source);
      const dstPos = orderPos.get(edge.target);
      assert.ok(
        srcPos !== undefined && dstPos !== undefined && srcPos < dstPos,
        `Prerequisite edge ${edge.source} -> ${edge.target} violates topological order`
      );
    }
  }
}

// ============================================================================
// 1. Built-in Knowledge Packs & Graph Engine Parsing Tests
// ============================================================================

test('all 5 curated built-in packs parse into rich, acyclic concept DAGs', () => {
  assert.equal(KNOWLEDGE_PACKS.length, 5);

  for (const pack of KNOWLEDGE_PACKS) {
    const graph = parseDocumentToGraph(pack.markdown, { title: pack.title });
    assert.equal(graph.title, pack.title);
    assert.ok(graph.nodes.length >= 8, `Pack "${pack.id}" should have >= 8 nodes, got ${graph.nodes.length}`);
    assert.ok(graph.clusters.length >= 3, `Pack "${pack.id}" should have >= 3 clusters`);
    assert.ok(graph.stats.prerequisiteEdgeCount >= 6, `Pack "${pack.id}" should have >= 6 prerequisite edges`);
    assert.equal(graph.stats.cyclesBroken, 0, `Built-in pack "${pack.id}" should be naturally acyclic`);

    assertStrictPrerequisiteDAG(graph);

    for (const node of graph.nodes) {
      assert.ok(node.id.length > 0);
      assert.ok(node.label.length > 0);
      assert.ok(node.summary.length > 20, `Node "${node.label}" should have a substantive summary`);
      assert.ok(node.keywords.length >= 3, `Node "${node.label}" should extract >= 3 keywords`);
      assert.ok(node.importance >= 0.3 && node.importance <= 1.0);
      assert.ok(Number.isInteger(node.depth) && node.depth >= 0);
    }
  }
});

test('getPackById returns matching pack and falls back gracefully', () => {
  const raft = getPackById('raft-consensus');
  assert.equal(raft.id, 'raft-consensus');
  const fallback = getPackById('nonexistent-pack-id');
  assert.equal(fallback.id, KNOWLEDGE_PACKS[0].id);
});

test('custom Markdown parser extracts headings, bold terms, inline code, and ignores fenced code comments', () => {
  const customMd = `# Distributed Rate Limiting

## Core Primitives

### Token Bucket
A **token bucket** refills at a steady rate \`refill_rate\` up to a \`burst_capacity\` ceiling.

\`\`\`python
# This Python comment must NOT become a Markdown heading!
## Neither should this double hash inside a fenced block
def allow_request(tokens):
    return tokens >= 1
\`\`\`

### Sliding Window Log
Prerequisites: Token Bucket
Contrasts with: Token Bucket
Unlike a fixed counter, a **sliding window log** stores exact request \`timestamps\` to prevent boundary spikes.
`;

  const graph = parseDocumentToGraph(customMd);
  assert.equal(graph.title, 'Distributed Rate Limiting');
  assert.equal(graph.nodes.length, 2, 'Fenced code comments must not create phantom nodes');

  const bucket = graph.nodes.find((n) => n.label === 'Token Bucket');
  const windowLog = graph.nodes.find((n) => n.label === 'Sliding Window Log');
  assert.ok(bucket && windowLog);

  assert.ok(bucket.inlineTerms.includes('refill_rate'));
  assert.ok(bucket.inlineTerms.includes('burst_capacity'));
  assert.ok(windowLog.prerequisites.includes(bucket.id));
  assert.equal(bucket.depth, 0);
  assert.equal(windowLog.depth, 1);

  const contrastEdge = graph.edges.find((e) => e.type === 'contrasts');
  assert.ok(contrastEdge, 'Should extract explicit contrast edge');
});

test('custom sample doc parses cleanly with prerequisite and contrast links', () => {
  const graph = parseDocumentToGraph(CUSTOM_MARKDOWN_SAMPLE);
  assert.equal(graph.nodes.length, 4);
  assertStrictPrerequisiteDAG(graph);
  assert.ok(graph.edges.some((e) => e.type === 'contrasts'));
});

test('flat bold-definition-only Markdown without H2/H3 still extracts concept nodes', () => {
  const flatMd = `# Quick Networking Glossary

- **DNS Resolution**: Translates human-readable domain names into routable IP addresses via recursive resolvers.
- **TLS Handshake**: Uses asymmetric cryptography and certificates to negotiate a shared symmetric session key over TCP.
- **HTTP/3 QUIC**: Runs multiplexed encrypted streams directly over UDP to eliminate TCP head-of-line blocking.
`;

  const graph = parseDocumentToGraph(flatMd);
  assert.equal(graph.nodes.length, 3);
  assert.ok(graph.nodes.some((n) => n.label === 'DNS Resolution'));
  assert.ok(graph.nodes.some((n) => n.label === 'TLS Handshake'));
  assert.ok(graph.nodes.some((n) => n.label === 'HTTP/3 QUIC'));
});

test('Chinese Markdown input parses cleanly with valid Unicode slugs and prerequisite order', () => {
  const zhMd = `# 操作系统内存管理

## 基础映射

### 虚拟内存
**虚拟内存**为每个进程提供隔离的连续地址空间，通过页表将虚拟地址映射到物理页框。

### 多级页表与 TLB
前置概念：虚拟内存
为了避免单级页表占用过多物理内存，现代 CPU 使用**多级页表**并结合高速缓存 \`TLB\` 加速地址翻译。
`;

  const graph = parseDocumentToGraph(zhMd);
  assert.equal(graph.title, '操作系统内存管理');
  assert.equal(graph.nodes.length, 2);
  assert.notEqual(graph.nodes[0].id, graph.nodes[1].id);
  assert.ok(slugifyConceptId('虚拟内存').includes('虚拟内存'));
  assert.ok(graph.nodes[1].prerequisites.includes(graph.nodes[0].id));
  assertStrictPrerequisiteDAG(graph);
});

// ============================================================================
// 2. Cycle Breaking, Topological Ordering & Prerequisite Chain Tests
// ============================================================================

test('explicit 3-node prerequisite cycle is deterministically broken into a strict DAG', () => {
  const cyclicMd = `# Cyclic Dependency Stress Test

## Cycle Cluster

### Alpha Concept
Prerequisites: Gamma Concept
Alpha builds on Gamma and introduces **alpha_state** for downstream processing.

### Beta Concept
Prerequisites: Alpha Concept
Beta transforms **alpha_state** into **beta_signal**.

### Gamma Concept
Prerequisites: Beta Concept
Gamma feeds **beta_signal** back into the pipeline loop.
`;

  const graph = parseDocumentToGraph(cyclicMd);
  assert.equal(graph.nodes.length, 3);
  assert.ok(graph.stats.cyclesBroken >= 1, 'Should detect and break at least one cycle edge');
  assert.ok(graph.removedCycleEdges.length >= 1, 'Should record broken cycle edges');
  assertStrictPrerequisiteDAG(graph);

  // Downgraded edge should remain as a 'relates' link with wasCycleEdge flag
  assert.ok(
    graph.edges.some((e) => e.type === 'relates' && e.wasCycleEdge === true),
    'Broken cycle edge should be downgraded to relates'
  );
});

test('2-node mutual prerequisite cycle is cleanly resolved without dropping nodes', () => {
  const mutualMd = `# Mutual Cycle

## Loop
### Node X
Prerequisites: Node Y
Node X references **shared_token** from Node Y.

### Node Y
Prerequisites: Node X
Node Y references **shared_token** from Node X.
`;
  const graph = parseDocumentToGraph(mutualMd);
  assert.equal(graph.nodes.length, 2);
  assert.equal(graph.stats.cyclesBroken, 1);
  assertStrictPrerequisiteDAG(graph);
});

test('getPrerequisiteChain returns transitive upstream ancestors and direct dependents', () => {
  const pack = getPackById('transformer-attention');
  const graph = parseDocumentToGraph(pack.markdown, { title: pack.title });

  const mha = graph.nodes.find((n) => n.label === 'Multi-Head Attention');
  const tok = graph.nodes.find((n) => n.label === 'Tokenization & Embeddings');
  assert.ok(mha && tok);

  const chain = getPrerequisiteChain(graph, mha.id);
  assert.ok(chain.ancestors.has(tok.id), 'Tokenization & Embeddings should be a transitive ancestor of Multi-Head Attention');
  assert.ok(chain.directPrerequisites.length >= 1);
  assert.ok(chain.directDependents.length >= 1);
});

// ============================================================================
// 3. Adaptive Learning Path Tests
// ============================================================================

test('computeLearningPath recommends root nodes first and starts at 0% readiness', () => {
  const pack = getPackById('raft-consensus');
  const graph = parseDocumentToGraph(pack.markdown, { title: pack.title });

  const path = computeLearningPath(graph, {});
  assert.equal(path.readinessPercentage, 0);
  assert.equal(path.completedCount, 0);
  assert.equal(path.allMastered, false);
  assert.ok(path.recommendedNext, 'Should recommend a root starting concept');
  assert.equal(path.recommendedNext.depth, 0, 'Initial recommendation should be a root node (depth 0)');
  assert.ok(path.blockedNodes.length > 0, 'Dependent concepts should initially be blocked');
});

test('computeLearningPath unlocks downstream concepts as prerequisites are mastered', () => {
  const pack = getPackById('raft-consensus');
  const graph = parseDocumentToGraph(pack.markdown, { title: pack.title });

  const rsm = graph.nodes.find((n) => n.label === 'Replicated State Machines');
  const roles = graph.nodes.find((n) => n.label === 'Server Roles & Monotonic Terms');
  assert.ok(rsm && roles);

  const before = computeLearningPath(graph, {});
  assert.ok(before.blockedNodes.some((b) => b.node.id === roles.id));

  const after = computeLearningPath(graph, {
    [rsm.id]: { score: 90, masteryTier: 'mastered' }
  });

  assert.ok(after.readinessPercentage > before.readinessPercentage);
  assert.equal(after.completedCount, 1);
  assert.ok(
    after.nextNodes.some((n) => n.id === roles.id),
    'Mastering Replicated State Machines should unlock Server Roles & Monotonic Terms'
  );
});

test('computeLearningPath reports 100% readiness and allMastered when every node is mastered', () => {
  const pack = getPackById('hybrid-rag-rrf');
  const graph = parseDocumentToGraph(pack.markdown, { title: pack.title });

  const fullMastery = {};
  for (const node of graph.nodes) {
    fullMastery[node.id] = { score: 92, masteryTier: 'mastered' };
  }

  const path = computeLearningPath(graph, fullMastery);
  assert.equal(path.allMastered, true);
  assert.equal(path.recommendedNext, null);
  assert.equal(path.readinessPercentage, 100);
  assert.equal(path.completedCount, graph.nodes.length);
  assert.equal(path.blockedNodes.length, 0);
});

// ============================================================================
// 4. Measurable Feynman Teach-Back Evaluator Tests
// ============================================================================

test('Feynman scorer returns 0 / unexplored with actionable prompts on empty input', () => {
  const pack = getPackById('transformer-attention');
  const graph = parseDocumentToGraph(pack.markdown, { title: pack.title });
  const mha = graph.nodes.find((n) => n.label === 'Multi-Head Attention');

  const res = evaluateExplanation(mha, graph, '   \n\t  ');
  assert.equal(res.score, 0);
  assert.equal(res.masteryTier, 'unexplored');
  assert.equal(res.dimensions.coverage.score, 0);
  assert.ok(res.missingConcepts.length > 0);
  assert.ok(res.coachingPrompts.length > 0);
});

test('Feynman scorer penalizes circular self-definition explanations', () => {
  const pack = getPackById('transformer-attention');
  const graph = parseDocumentToGraph(pack.markdown, { title: pack.title });
  const mha = graph.nodes.find((n) => n.label === 'Multi-Head Attention');

  const circular =
    'Multi-Head Attention is attention that uses multiple attention heads. Multi-Head Attention has multiple heads of attention.';
  const res = evaluateExplanation(mha, graph, circular);

  assert.ok(res.score < 45, `Circular definition should score < 45, got ${res.score}`);
  assert.equal(res.masteryTier, 'exposed');
  assert.ok(res.dimensions.clarity.score < 50, `Circular clarity should be penalized, got ${res.dimensions.clarity.score}`);
  assert.ok(res.diagnostics.circularityRatio >= 0.45);
});

test('Feynman scorer penalizes bare jargon dump without explanatory prose', () => {
  const pack = getPackById('transformer-attention');
  const graph = parseDocumentToGraph(pack.markdown, { title: pack.title });
  const mha = graph.nodes.find((n) => n.label === 'Multi-Head Attention');

  const jargonDump = 'QKV matmul softmax O(n^2) RoPE KV-cache FLOPs MLP LayerNorm W_O d_k HBM SRAM';
  const res = evaluateExplanation(mha, graph, jargonDump);

  assert.ok(res.score < 45, `Bare jargon dump should score < 45, got ${res.score}`);
  assert.equal(res.masteryTier, 'exposed');
  assert.ok(res.dimensions.clarity.score < 45);
  assert.ok(res.dimensions.analogy.score <= 15);
});

test('Feynman scorer rewards clear, analogy-grounded English explanation with Mastered tier', () => {
  const pack = getPackById('transformer-attention');
  const graph = parseDocumentToGraph(pack.markdown, { title: pack.title });
  const mha = graph.nodes.find((n) => n.label === 'Multi-Head Attention');

  const strongEnglish = `Instead of looking at a sentence through one single lens, Multi-Head Attention splits the embedding into several parallel scaled dot-product attention subspaces with causal masking, then concatenates the outputs and projects them back with W_O.
Think of it like a team of editors reviewing the same paragraph at once: for example, one editor checks grammar, another tracks pronouns, and a third watches the main topic.
Because each head independently computes Q, K, and V relationships in a smaller dimension, the model captures multiple linguistic patterns simultaneously.
However, the trade-off is extra projection overhead and redundant heads if you scale head count too far.`;

  const res = evaluateExplanation(mha, graph, strongEnglish);
  assert.ok(res.score >= 80, `Strong English explanation should reach >= 80, got ${res.score}`);
  assert.equal(res.masteryTier, 'mastered');
  assert.ok(res.dimensions.coverage.score >= 75);
  assert.ok(res.dimensions.clarity.score >= 80);
  assert.ok(res.dimensions.analogy.score >= 80);
  assert.ok(res.dimensions.depth.score >= 80);
  assert.ok(res.coveredConcepts.length >= 4);
  assert.ok(res.strengths.length >= 2);
});

test('Feynman scorer rewards clear, analogy-grounded Chinese explanation with Mastered tier', () => {
  const pack = getPackById('transformer-attention');
  const graph = parseDocumentToGraph(pack.markdown, { title: pack.title });
  const mha = graph.nodes.find((n) => n.label === 'Multi-Head Attention');

  const strongChinese = `多头注意力本质上是把缩放点积注意力并行运行多组，并配合因果掩码防止看到未来词元，每组在更小的子空间里做线性投影，最后把各个头的结果拼接合并起来。
打个比方，就像几位编辑同时审阅同一段文字：比如有人负责语法结构，有人追踪代词指代，还有人关注全局主题。
因为每个头都能独立计算查询、键和值之间的关联，所以模型可以同时捕捉多种上下文关系。
不过缺点在于头数过多会带来额外的投影开销与显存访问成本，而且部分注意力头可能学到冗余特征。`;

  const res = evaluateExplanation(mha, graph, strongChinese);
  assert.equal(res.diagnostics.language, 'zh');
  assert.ok(res.score >= 80, `Strong Chinese explanation should reach >= 80, got ${res.score}`);
  assert.equal(res.masteryTier, 'mastered');
  assert.ok(res.dimensions.coverage.score >= 75, `Chinese coverage expected >= 75, got ${res.dimensions.coverage.score}`);
  assert.ok(res.dimensions.analogy.score >= 80, `Chinese analogy expected >= 80, got ${res.dimensions.analogy.score}`);
  assert.ok(res.dimensions.depth.score >= 80, `Chinese depth expected >= 80, got ${res.dimensions.depth.score}`);
});

test('Feynman scorer places partial prose explanation without analogy/trade-off into Explained tier and flags exact gaps', () => {
  const pack = getPackById('hybrid-rag-rrf');
  const graph = parseDocumentToGraph(pack.markdown, { title: pack.title });
  const rrf = graph.nodes.find((n) => n.label === 'Reciprocal Rank Fusion (RRF)');

  const midExplanation =
    'Reciprocal Rank Fusion combines ranked results from hybrid retrieval systems like BM25 and dense vector search by summing 1 divided by k plus the document rank, which lets items ranked well across both lists rise to the top without score calibration.';

  const res = evaluateExplanation(rrf, graph, midExplanation);
  assert.ok(res.score >= 55 && res.score < 80, `Mid-level explanation should score 55-79, got ${res.score}`);
  assert.equal(res.masteryTier, 'explained');
  assert.ok(
    res.coachingPrompts.some((p) => /analogy|trade-off|boundary/i.test(p)),
    'Should coach the learner to add an analogy or trade-off'
  );
});

test('Feynman scorer matches prerequisite titles with parenthetical suffixes stripped and dotted/punctuated names', () => {
  const pack = getPackById('mcp-agent-loops');
  const graph = parseDocumentToGraph(pack.markdown, { title: pack.title });
  const primitives = graph.nodes.find((n) => n.label === 'Tools, Resources, and Prompts Primitives');
  assert.ok(primitives);

  // References "JSON-RPC 2.0 Transport" (parenthetical stripped) and "Host, Client, and Server Topology"
  const explanation = `Built on top of the Host, Client, and Server Topology and JSON-RPC 2.0 Transport, MCP splits server capabilities into Tools (model-controlled actions), Resources (read-only URI context), and Prompts (user-controlled templates).
Think of it like a restaurant menu where Resources are the ingredients list, Tools are kitchen actions, and Prompts are chef specials.
Because each primitive separates control ownership, however blurring destructive writes into read-only resources introduces serious safety risks.`;

  const res = evaluateExplanation(primitives, graph, explanation);

  assert.ok(
    res.coveredConcepts.includes('JSON-RPC 2.0 Transport (stdio & Streamable HTTP)'),
    `Expected parenthetical prerequisite to match "JSON-RPC 2.0 Transport", covered: ${JSON.stringify(res.coveredConcepts)}`
  );
  assert.ok(
    res.coveredConcepts.includes('Host, Client, and Server Topology'),
    `Expected comma-punctuated prerequisite to match, covered: ${JSON.stringify(res.coveredConcepts)}`
  );
  assert.ok(
    !res.missingConcepts.includes('JSON-RPC 2.0 Transport (stdio & Streamable HTTP)'),
    'Matched parenthetical prerequisite must not appear in missingConcepts'
  );
  assert.ok(res.score >= 80, `Expected strong MCP explanation to reach >= 80, got ${res.score}`);
});

test('Feynman scorer is 100% deterministic across repeated evaluations', () => {
  const pack = getPackById('browser-react-fiber');
  const graph = parseDocumentToGraph(pack.markdown, { title: pack.title });
  const fiber = graph.nodes.find((n) => n.label === 'Fiber Linked-List Work Units');

  const text =
    'React Fiber turns each component into a linked-list work unit with child, sibling, and return pointers instead of relying on recursive stack reconciliation. Think of it like bookmarking a long book so you can pause every 5ms to stay within the 16.6ms frame budget and avoid main thread jank. Because state lives on heap pointers, React can pause and resume work, although this adds slight per-node memory overhead.';

  const first = evaluateExplanation(fiber, graph, text);
  const second = evaluateExplanation(fiber, graph, text);
  assert.deepEqual(first, second);
});

// ============================================================================
// 5. Markdown Study Report Export Test
// ============================================================================

test('exportStudyReportMarkdown generates complete portfolio report with stats, explanations, and blind spots', () => {
  const pack = getPackById('mcp-agent-loops');
  const graph = parseDocumentToGraph(pack.markdown, { title: pack.title });

  const topology = graph.nodes.find((n) => n.label === 'Host, Client, and Server Topology');
  const transport = graph.nodes.find((n) => n.label === 'JSON-RPC 2.0 Transport (stdio & Streamable HTTP)');

  const masteredText = `In simple terms, MCP separates an AI Host from external capabilities by embedding lightweight Clients that each hold a 1:1 stateful session with a focused Server. Think of it like USB-C for AI apps: instead of building M by N bespoke connectors, every host speaks one protocol to any server. Because credentials live inside each isolated server boundary, security is cleaner, however managing many server lifecycles adds routing complexity.`;
  const exposedText = `JSON-RPC transport uses stdio and HTTP.`;

  const masteryState = {
    [topology.id]: {
      explanation: masteredText,
      evaluation: evaluateExplanation(topology, graph, masteredText)
    },
    [transport.id]: {
      explanation: exposedText,
      evaluation: evaluateExplanation(transport, graph, exposedText)
    }
  };

  const md = exportStudyReportMarkdown(pack.title, graph, masteryState);

  assert.ok(md.includes(`# Feynman Mastery Report — ${pack.title}`));
  assert.ok(md.includes('## Mastery Overview'));
  assert.ok(md.includes('## Concept Mastery Matrix'));
  assert.ok(md.includes('## Mastered Teach-Back Portfolio'));
  assert.ok(md.includes('## Active Blind Spots & Coaching Queue'));
  assert.ok(md.includes('## Recommended Next Study Path'));
  assert.ok(md.includes(topology.label));
  assert.ok(md.includes('USB-C for AI apps'), 'Should include learner explanation quote');
  assert.ok(md.includes(transport.label), 'Should list in-progress/exposed node in blind spots');
});
