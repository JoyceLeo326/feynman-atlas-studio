<p align="center">
  <img src="./assets/hero.svg" alt="Feynman Atlas Studio — Interactive Concept Graph and Feynman Teach-Back Studio" width="100%" />
</p>

# Feynman Atlas Studio

[![CI](https://github.com/JoyceLeo326/feynman-atlas-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/JoyceLeo326/feynman-atlas-studio/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-10b981.svg)](./LICENSE)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-0%20Runtime%20%7C%200%20Build-06b6d4.svg)](#architecture)
[![Node.js Tests](https://img.shields.io/badge/Node.js-%3E%3D20%20node%20--test-818cf8.svg)](#quickstart--testing)
[![Live Demo](https://img.shields.io/badge/GitHub%20Pages-Live%20Demo-f59e0b.svg)](https://joyceleo326.github.io/feynman-atlas-studio/)

> **Turn any Markdown notes or technical documentation into an interactive prerequisite knowledge graph — and prove real mastery through measurable, offline-first Feynman Teach-Back evaluation.**

**Live Studio:** [https://joyceleo326.github.io/feynman-atlas-studio/](https://joyceleo326.github.io/feynman-atlas-studio/)

---

## Why Feynman Atlas Studio?

Passive reading creates an illusion of competence: you nod along to diagrams of Multi-Head Attention, Raft leader elections, or React Fiber, yet struggle to explain them from a blank page. **Feynman Atlas Studio** combines two proven mental models into a single **zero-backend, browser-first** workspace:

1. **Structural Concept Mapping (DAG-Guaranteed):** Deterministically parses any Markdown document (headings, bold definitions, inline code terms, explicit directives, and prose cross-references) into an interactive force-directed concept graph with **automatic cycle breaking** and **topological learning order**.
2. **Measurable Feynman Teach-Back:** Write plain-language explanations in **English or Chinese (中文)** and receive an instant, deterministic 0–100 score across 4 transparent rubric dimensions, highlighted blind spots, and Socratic follow-up prompts — with **zero API keys required**.

---

## Architecture

```mermaid
flowchart LR
    MD["Markdown Docs / Curated Packs"] --> GE["src/graph-engine.js<br/>Parser + Cross-Ref + Cycle Breaker"]
    GE --> DAG["Acyclic Concept Graph<br/>Nodes, Clusters, Depth, Learning Order"]
    DAG --> UI["index.html + app.js<br/>HTML5 Canvas Force Physics + Inspector"]
    UI --> LP["computeLearningPath()<br/>Optimal Next Node & Readiness %"]
    UI --> TB["Learner Plain-Language Teach-Back<br/>(English / 中文)"]
    TB --> FS["src/feynman-scorer.js<br/>4-Dimension Deterministic Rubric"]
    DAG --> FS
    FS --> OUT["Score (0-100), Mastery Aura,<br/>Blind Spots & Socratic Prompts"]
    OUT --> LS["Browser localStorage"]
    OUT --> EXP["exportStudyReportMarkdown()<br/>Portfolio Card (.md)"]
    OUT -. "Optional Session BYOK" .-> LLM["OpenAI-Compatible Coach"]
```

---

## Key Features

- **Editorial Knowledge Studio Canvas (`app.js` + `styles.css`):**
  - Custom HiDPI HTML5 Canvas physics force-directed layout with topological left-to-right depth lanes and cluster cohesion.
  - Smooth pan, cursor-centered zoom, drag-to-pin nodes (`double-click` to unpin), search/keyword filtering, cluster filtering, and **hover prerequisite ancestry tracing**.
  - **Luminous Mastery Aura Rings:** Visual mastery state directly on the graph:
    - **Slate** (`0`): Unexplored
    - **Amber** (`1–54`): Exposed — needs clearer mechanics or non-circular phrasing
    - **Cyan** (`55–79`): Explained — solid core grasp, refine analogies or boundaries
    - **Emerald** (`80–100`): Mastered — crisp, grounded, trade-off-aware teach-back
- **Zero-Dependency Dual-Runtime Core (`src/`):**
  - Pure ES Modules with zero npm packages and zero bundler step — identical modules power both the browser app and Node.js `node --test` suite.
- **Paste Your Own Markdown Modal:**
  - Drop in any architecture RFC, study notes, or README (`#`, `##`, `###`, `**Term**: ...`, `` `inline code` ``, `Prerequisites:`, `Contrasts with:`) and generate a live interactive atlas in milliseconds.
- **Markdown Mastery Portfolio Export (`.md`):**
  - One-click export of a clean study report containing overall readiness bar, concept mastery matrix, quoted mastered teach-backs, blind spots queue, and recommended next steps.
- **100% Offline Deterministic Engine by Default (+ Optional BYOK Coach):**
  - Works completely offline with no backend and no telemetry. An optional **BYOK OpenAI-Compatible Coach** drawer is included for learners who want supplementary Socratic dialogue using a session-memory API key.

---

## Measurable 4-Dimension Feynman Rubric

Every teach-back submission is scored deterministically (`0–100`) by `evaluateExplanation(node, graph, explanationText)`:

| Dimension | Weight | What It Measures |
| :--- | :---: | :--- |
| **Core Concept Coverage** | **35%** | Matches node keywords, inline technical terms, and prerequisite/neighbor bridges in explanatory prose (with anti-keyword-stuffing guards and English↔Chinese concept bridging). |
| **Plain-Language Clarity** | **25%** | Penalizes circular self-definitions (repeating the title term) and bare unexplained acronym dumps; rewards clear, well-paced explanatory sentences. |
| **Analogy & Concrete Grounding** | **20%** | Detects real-world analogies (`like a`, `think of it as`, `就像`, `打个比方`), concrete walkthroughs (`for example`, `比如`), and explicit causal reasoning (`because`, `therefore`, `因为`, `所以`). |
| **Structural Depth & Boundaries** | **20%** | Evaluates conceptual substance, multi-step structure, and explicit awareness of trade-offs, failure modes, or contrasts (`however`, `trade-off`, `unlike`, `缺点`, `局限`, `代价`). |

---

## Built-in Curated Knowledge Packs (`src/packs.js`)

Explore 5 deeply authored technical atlases right out of the box:

1. **Transformer & Multi-Head Attention** — Tokenization, RoPE, Scaled Dot-Product Attention (`Q, K, V`), Causal Masking, Multi-Head Attention, Residual/LayerNorm, FFN, KV Cache, and FlashAttention.
2. **Model Context Protocol (MCP) & Agent Tool Loops** — Host/Client/Server topology, JSON-RPC 2.0 (`stdio` & Streamable HTTP), Tools/Resources/Prompts primitives, Schema Validation, ReAct loops, Context Compaction, Retry Policies, Sandboxing, and Indirect Prompt Injection.
3. **Raft Distributed Consensus** — Replicated State Machines, Roles & Monotonic Terms, Randomized Election Timeouts, RequestVote & Quorums, AppendEntries & Log Matching, Leader Completeness, Split-Brain Prevention, Snapshots, and Joint Consensus.
4. **Hybrid RAG: BM25 + Vectors + Reciprocal Rank Fusion** — Semantic Chunking, BM25 Saturation, Dense Embeddings, HNSW Indexing, Hybrid Retrieval, Reciprocal Rank Fusion (`RRF`), Cross-Encoder Reranking, Grounded Citations, and Recall@K / MRR / NDCG.
5. **Browser Rendering Pipeline & React Fiber** — DOM & CSSOM, Render Tree & Reflow, Paint & GPU Compositing, 16.6ms Frame Budget, Virtual DOM Heuristics, Fiber Linked Lists, Double Buffering, Time Slicing & Priority Lanes, and Render vs Commit Phases.

---

## Quickstart & Testing

### Requirements
- Any modern browser (Chrome, Edge, Firefox, Safari)
- Node.js `>= 20` (for running the built-in test suite)

### Run Locally
Serve the repository root with any static server (ES modules require HTTP rather than `file://`):

```bash
# Using Python 3
python -m http.server 8080

# Or using Node.js (npx serve)
npx serve .
```

Then open `http://localhost:8080`.

### Run Automated Tests & Syntax Checks

```bash
npm test
npm run check
```

No `npm install` step is needed — the project has **zero external dependencies**.

---

## Project Structure

```text
feynman-atlas-studio/
├── index.html             # Editorial Knowledge Studio shell, modals & BYOK drawer
├── styles.css             # Midnight-ink theme, aura tokens & responsive layout
├── app.js                 # HiDPI HTML5 Canvas force physics & UI controller
├── .nojekyll              # Clean static GitHub Pages serving
├── package.json           # Pure ES module metadata & Node built-in test script
├── src/
│   ├── graph-engine.js    # Markdown parser, cross-ref linker, cycle breaker, learning path
│   ├── feynman-scorer.js  # Deterministic 4-dimension bilingual rubric & Markdown exporter
│   └── packs.js           # 5 curated technical knowledge packs + custom sample doc
├── tests/
│   └── studio.test.js     # 21 automated Node.js tests (node:test + node:assert/strict)
└── LICENSE                # MIT License
```

---

## Inspiration & Attribution

This project was inspired by two remarkable open-source learning & knowledge-graph projects:

- **[`beltromatti/get-it`](https://github.com/beltromatti/get-it)** *("Read it. See it. Get it.")* for championing visual Feynman mastery maps where understanding is verified by teaching concepts back.
- **[`Graphify-Labs/graphify`](https://github.com/Graphify-Labs/graphify)** for demonstrating how raw codebases and technical documentation can be transformed into queryable, structured knowledge graphs.

**Feynman Atlas Studio** was independently designed, architected, and implemented from scratch as a **zero-backend, zero-dependency, browser-first** interactive concept graph and measurable bilingual Feynman Teach-Back Studio deployable directly on static hosting such as GitHub Pages.

---

## Author & License

- **Author:** Jiarui Liu ([`@JoyceLeo326`](https://github.com/JoyceLeo326) · `jrleo326@gmail.com`)
- **License:** [MIT License](./LICENSE) — Copyright (c) 2026 Jiarui Liu
