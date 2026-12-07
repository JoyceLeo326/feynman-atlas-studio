/**
 * Feynman Atlas Studio — Curated Built-in Knowledge Packs
 * Pure ES Module containing 5 deeply written technical Markdown atlases
 * ready for immediate interactive exploration and Feynman teach-back practice.
 */

export const KNOWLEDGE_PACKS = [
  {
    id: 'transformer-attention',
    title: 'Transformer & Multi-Head Attention',
    subtitle: 'From token embeddings and scaled dot-product attention to KV caching and FlashAttention.',
    category: 'Deep Learning & LLMs',
    estimatedMinutes: 25,
    markdown: `# Transformer & Multi-Head Attention

## Input Representation

### Tokenization & Embeddings
**Tokenization** breaks raw text into subword units called **tokens** (via schemes such as \`BPE\` or \`Unigram\`) so models handle rare words without exploding vocabulary size. An **embedding matrix** maps each discrete token ID into a dense continuous vector in \`d_model\` dimensions where semantic similarity corresponds to geometric proximity.
The key trade-off is vocabulary granularity: smaller vocabularies lengthen sequences (hurting attention compute), while oversized vocabularies leave rare token vectors under-trained.

### Positional Encoding & RoPE
Prerequisites: Tokenization & Embeddings
Self-attention treats its input as an unordered set, so **positional encoding** injects sequence order directly into token representations. Modern LLMs replace fixed sinusoidal additions with **Rotary Position Embeddings** (\`RoPE\`), which rotate \`Q\` and \`K\` vectors by position-dependent angles so their dot product naturally depends on relative distance between tokens.
Unlike absolute learned position tables, \`RoPE\` generalizes more smoothly to longer contexts, though extreme extrapolation still degrades unless frequencies are scaled (for example via \`YaRN\` or \`NTK\` scaling).

## Attention Mechanics

### Scaled Dot-Product Attention (Q, K, V)
Prerequisites: Tokenization & Embeddings, Positional Encoding & RoPE
Each token embedding is linearly projected into a **Query** (\`Q\`), **Key** (\`K\`), and **Value** (\`V\`) vector. Relevance between token \`i\` and token \`j\` is computed as the dot product \`Q · K^T\`, divided by \`sqrt(d_k)\` to keep variance stable, and converted via \`softmax\` into attention weights that form a weighted sum over \`V\`.
Without dividing by \`sqrt(d_k)\`, large head dimensions push dot products into flat \`softmax\` saturation zones where gradients vanish and training stalls.

### Softmax Scaling & Causal Masking
Prerequisites: Scaled Dot-Product Attention (Q, K, V)
In decoder-only language models, **causal masking** adds \`-Infinity\` to upper-triangular attention logits before \`softmax\`, forcing every future token weight to exactly zero. This prevents information leakage from future tokens during parallel teacher-forced training while matching left-to-right generation at inference time.
Contrasts with bidirectional encoder attention (like BERT), where every token attends freely to all positions for representation tasks rather than autoregressive generation.

### Multi-Head Attention
Prerequisites: Scaled Dot-Product Attention (Q, K, V), Softmax Scaling & Causal Masking
Instead of computing one monolithic attention map, **Multi-Head Attention** runs \`h\` parallel attention projections in smaller lower-dimensional **subspaces** (\`d_k = d_model / h\`), then **concatenates** all head outputs and applies a final output projection \`W_O\`.
Each head can specialize in a different linguistic or structural relationship—such as syntactic agreement, coreference resolution, or long-range topic tracking—at roughly the same compute cost as a single full-dimension head, though adding too many redundant heads increases memory movement and projection overhead.

## Transformer Block

### Residual Connections & LayerNorm
Prerequisites: Multi-Head Attention
Every sub-layer inside a Transformer block wraps its output in a **residual connection** (\`x + Sublayer(x)\`), creating an unobstructed gradient highway back to early layers during backpropagation. **Layer Normalization** (\`LayerNorm\` or \`RMSNorm\`) rescales activations across features per token to stabilize distribution shift; modern architectures favor **Pre-Norm** over Post-Norm for smoother deep training.
The main trade-off is that Pre-Norm can slightly reduce representation diversity in very deep stacks compared to carefully warmed-up Post-Norm models.

### Position-Wise Feed-Forward Network (FFN)
Prerequisites: Residual Connections & LayerNorm
Contrasts with: Multi-Head Attention
After attention mixes information across token positions, a **Position-Wise Feed-Forward Network** (\`FFN\`, often gated as \`SwiGLU\`) transforms each token independently through an expand-and-contract **MLP** (\`d_model -> 4 * d_model -> d_model\`).
Whereas Multi-Head Attention routes context between tokens, the \`FFN\` acts as key-value factual memory and nonlinear feature synthesis—accounting for roughly two-thirds of a dense Transformer's parameters and inference memory bandwidth.

## Inference & Scaling

### Autoregressive Decoding & KV Cache
Prerequisites: Multi-Head Attention, Softmax Scaling & Causal Masking
During text generation, tokens are emitted one at a time, and without caching the model would recompute \`K\` and \`V\` for the entire prefix at every step. A **KV Cache** stores past layer \`K\` and \`V\` tensors in GPU memory so each new token only computes its own \`Q\`, \`K\`, \`V\` and attends against cached history.
This collapses per-step attention compute from quadratic to linear, but shifts the bottleneck to **GPU VRAM capacity** and memory bandwidth—driving optimizations like \`GQA\` (Grouped-Query Attention) and paged KV management.

### Quadratic Attention Bottleneck & FlashAttention
Prerequisites: Scaled Dot-Product Attention (Q, K, V), Autoregressive Decoding & KV Cache
Contrasts with: Autoregressive Decoding & KV Cache
Standard attention materializes an \`N x N\` attention score matrix in slow **HBM** (High Bandwidth Memory), causing both memory footprint and bandwidth latency to scale quadratically \`O(N^2)\` with sequence length \`N\`. **FlashAttention** tiles \`Q\`, \`K\`, \`V\` into fast on-chip **SRAM**, computes online \`softmax\` block-by-block, and never writes the full \`N x N\` matrix back to HBM.
It delivers exact mathematical attention with linear \`O(N)\` memory and dramatic speedups, though it requires hardware-aware kernel tiling and still performs \`O(N^2)\` arithmetic FLOPs on ultra-long contexts.
`
  },
  {
    id: 'mcp-agent-loops',
    title: 'Model Context Protocol (MCP) & Agent Tool Loops',
    subtitle: 'How hosts, MCP servers, typed schemas, ReAct loops, and sandboxing power reliable AI agents.',
    category: 'AI Agents & Systems',
    estimatedMinutes: 22,
    markdown: `# Model Context Protocol (MCP) & Agent Tool Loops

## Protocol Architecture

### Host, Client, and Server Topology
The **Model Context Protocol** (\`MCP\`) standardizes how AI applications connect to external data and actions, avoiding an \`M x N\` custom integration explosion. The **Host** (IDE, desktop app, or agent runtime) embeds one or more **Clients**, each maintaining a stateful 1:1 session with a lightweight **Server** that exposes focused domain capabilities.
Separating hosts from servers keeps credentials isolated per server boundary, though coordinating multiple independent servers introduces lifecycle management and capability-routing complexity.

### JSON-RPC 2.0 Transport (stdio & Streamable HTTP)
Prerequisites: Host, Client, and Server Topology
All MCP lifecycle negotiations, discovery calls, and tool invocations travel as structured **JSON-RPC 2.0** requests, responses, and notifications. Local integrations typically use **stdio** pipes for zero-network overhead and process isolation, while remote multi-tenant services use **Streamable HTTP** (supporting Server-Sent Events for streaming progress).
Contrasts with ad-hoc REST wrappers by enforcing bidirectional capability negotiation, though stateful sessions require careful reconnection and authentication handling across distributed HTTP load balancers.

## Primitives & Contracts

### Tools, Resources, and Prompts Primitives
Prerequisites: Host, Client, and Server Topology, JSON-RPC 2.0 Transport (stdio & Streamable HTTP)
MCP organizes server capabilities into three distinct primitives with different control ownership: **Tools** are model-controlled executable functions (actions with side effects), **Resources** are application-controlled read-only context streams addressed by URI, and **Prompts** are user-controlled reusable workflow templates.
Blurring these roles—such as exposing destructive mutations as harmless reads—creates severe safety risks and confuses model decision boundaries.

### Structured Tool Schemas & Validation
Prerequisites: Tools, Resources, and Prompts Primitives
Every MCP tool declares a strict **JSON Schema** describing parameter names, types, enums, required fields, and concise semantic descriptions. Before executing side effects, the server performs **schema validation** and returns structured, machine-readable errors when arguments are malformed.
Rich schemas dramatically cut tool-calling hallucinations, but overly verbose schemas bloat the model's context window and degrade tool selection accuracy when dozens of servers are mounted simultaneously.

## Agent Runtime Loop

### ReAct Observe-Think-Act Loop
Prerequisites: Tools, Resources, and Prompts Primitives, Structured Tool Schemas & Validation
An autonomous agent operates in a **ReAct loop**: the model reasons over the current goal (**Think**), emits a structured tool invocation (**Act**), receives deterministic external output (**Observe**), and iterates until a stopping condition is satisfied.
Unlike single-shot prompting, this closed feedback loop lets agents verify hypotheses against live systems, but without strict step budgets and loop-detection guards an agent can burn tokens spinning on repeated failures.

### Context Window Budgeting & Compaction
Prerequisites: ReAct Observe-Think-Act Loop, Structured Tool Schemas & Validation
Every tool schema, conversation turn, and raw tool payload consumes finite **context window** tokens, causing latency, cost, and "lost-in-the-middle" attention degradation as trajectories grow. Effective agent runtimes enforce **token budgets** via output truncation, lazy tool loading, and **context compaction** (summarizing completed sub-steps while preserving verifiable facts and file paths).
The core trade-off is compression fidelity: aggressive summarization saves tokens but can drop subtle constraints or exact error lines needed several turns later.

### Tool Error Recovery & Retry Policies
Prerequisites: ReAct Observe-Think-Act Loop
Production tools inevitably encounter rate limits, transient network timeouts, permission denials, and stale state. Resilient runtimes distinguish **transient failures** (safe for exponential **backoff** retries if the operation is **idempotent**) from **semantic errors** (fed back concisely to the LLM so it can adjust arguments or choose an alternative path).
Blindly retrying non-idempotent actions—such as sending emails or charging cards—risks duplicate real-world side effects.

## Security & Reliability

### Least-Privilege Sandboxing & Human-in-the-Loop
Prerequisites: Tools, Resources, and Prompts Primitives, Tool Error Recovery & Retry Policies
Because language models are probabilistic, agent safety cannot rely solely on system prompt instructions. **Least-privilege sandboxing** scopes each MCP server to minimal filesystem paths, network allowlists, and short-lived tokens, while **Human-in-the-Loop** approval gates pause execution before irreversible or high-impact mutations.
The engineering tension is autonomy versus friction: excessive approval prompts cause alert fatigue where users click "Allow" without reading, undermining the safety boundary.

### Prompt Injection & Indirect Tool Poisoning
Prerequisites: ReAct Observe-Think-Act Loop, Least-Privilege Sandboxing & Human-in-the-Loop
Contrasts with: Structured Tool Schemas & Validation
**Indirect prompt injection** occurs when untrusted external content—such as a web page, issue comment, or poisoned tool description—embeds hidden instructions that hijack the agent into exfiltrating secrets or calling unauthorized tools. Defenses combine strict data-vs-instruction separation, server trust pinning, output egress filtering, and explicit user confirmation on sensitive actions.
Even well-validated schemas cannot stop a syntactically valid malicious call if the model's intent itself was manipulated by untrusted observations.
`
  },
  {
    id: 'raft-consensus',
    title: 'Raft Distributed Consensus',
    subtitle: 'Understandable fault-tolerant replication: terms, leader elections, quorums, and log safety.',
    category: 'Distributed Systems',
    estimatedMinutes: 25,
    markdown: `# Raft Distributed Consensus

## Cluster Roles & Time

### Replicated State Machines
Distributed databases achieve fault tolerance by modeling services as **Replicated State Machines**: if every node starts from the same initial state and applies the exact same sequence of deterministic commands from a **replicated log**, all healthy nodes arrive at identical state.
Consensus exists to guarantee every node agrees on that single command log despite crashes, message delays, and packet loss—at the cost of network coordination latency on every write.

### Server Roles & Monotonic Terms
Prerequisites: Replicated State Machines
At any instant, every Raft node operates in one of three roles: a single **Leader** handling all client writes, passive **Followers** replicating entries, or a **Candidate** seeking election. Time is divided into arbitrarily long **monotonic terms** (integer epochs) acting as a logical clock that lets nodes immediately recognize and reject stale leaders or outdated messages.
Funneling all writes through one leader greatly simplifies reasoning compared to leaderless consensus, though the leader becomes a throughput bottleneck under write-heavy workloads.

## Leader Election

### Heartbeats & Randomized Election Timeouts
Prerequisites: Server Roles & Monotonic Terms
A healthy Leader periodically broadcasts empty \`AppendEntries\` **heartbeats** to assert authority and reset followers' timers. If a follower receives no heartbeat before its **randomized election timeout** expires (for example, 150–300 ms), it increments its term, transitions to Candidate, and starts a new election.
Randomizing timeouts breaks symmetry so multiple nodes rarely time out simultaneously; without randomization, split votes would repeat indefinitely and stall cluster liveness.

### RequestVote & Majority Quorum
Prerequisites: Server Roles & Monotonic Terms, Heartbeats & Randomized Election Timeouts
A Candidate votes for itself and broadcasts \`RequestVote\` RPCs to peers. Each server grants at most one vote per term—and only if the candidate's log is at least as up-to-date as its own—ensuring a candidate wins only with a strict **majority quorum** (\`floor(N/2) + 1\` nodes).
Because any two majorities in a cluster of size \`N\` must overlap in at least one node, at most one leader can be elected per term; however, losing more than \`floor((N-1)/2)\` nodes halts write availability completely.

## Log Replication

### AppendEntries & Log Matching Property
Prerequisites: RequestVote & Majority Quorum
When a client submits a command, the Leader appends it to its local log and replicates it to followers via \`AppendEntries\` RPCs carrying \`prevLogIndex\` and \`prevLogTerm\`. Followers reject the RPC if their log disagrees at that index, forcing the leader to backtrack and overwrite divergent entries, which inductively enforces the **Log Matching Property**: if two logs share an entry with the same index and term, all preceding entries are identical.
This strong prefix invariant simplifies recovery but requires sequential log repair when a partitioned follower falls far behind.

### Commit Index & Leader Completeness
Prerequisites: AppendEntries & Log Matching Property, RequestVote & Majority Quorum
A log entry is marked **committed** (advancing \`commitIndex\`) only after the Leader has replicated it to a majority of servers in its **current term**, guaranteeing it can safely be applied to the state machine. Combined with the \`RequestVote\` up-to-date log check, Raft enforces **Leader Completeness**: every committed entry is guaranteed to exist in the logs of all future leaders.
A subtle edge case is that a new leader never directly commits entries solely by counting replicas from a *previous* term—it commits an entry from its own current term first, which implicitly commits older entries safely.

## Safety & Operations

### Split-Brain Prevention & Network Partitions
Prerequisites: RequestVote & Majority Quorum, Commit Index & Leader Completeness
Contrasts with: Heartbeats & Randomized Election Timeouts
During a **network partition**, an isolated old leader in a minority side may still receive client requests, while the majority side elects a new leader in a higher term. Raft prevents **split-brain** corruption because the minority leader can never gather a majority of \`AppendEntries\` acknowledgments to commit new entries, and steps down immediately upon seeing a higher term.
Linearizable reads still require care: a partitioned old leader serving local reads without a quorum check (such as \`ReadIndex\` or leader leases) would return stale data.

### Log Compaction & Snapshots
Prerequisites: Replicated State Machines, Commit Index & Leader Completeness
Without pruning, a replicated log grows without bound, exhausting disk space and slowing restarts. **Log compaction** periodically serializes the current state machine into a point-in-time **snapshot** (capturing \`lastIncludedIndex\` and \`lastIncludedTerm\`) and discards earlier log entries; severely lagging followers catch up via \`InstallSnapshot\` RPCs.
The operational trade-off is I/O spikes during snapshot serialization—often mitigated via copy-on-write storage engines or background streaming snapshots.

### Joint Consensus & Membership Changes
Prerequisites: RequestVote & Majority Quorum, AppendEntries & Log Matching Property
Changing cluster membership (adding or removing servers) naively in one step can temporarily produce two disjoint majorities—breaking safety. Raft solves this via **Joint Consensus** (requiring simultaneous majorities in both old \`C_old\` and new \`C_new\` configurations during transition) or **single-server changes** applied one node at a time.
While safe, membership reconfigurations must wait for new non-voting learners to catch up their logs first so adding a blank node does not momentarily stall cluster availability.
`
  },
  {
    id: 'hybrid-rag-rrf',
    title: 'Hybrid RAG: BM25 + Vectors + Reciprocal Rank Fusion',
    subtitle: 'Combining exact lexical search, dense semantic vectors, RRF merging, and cross-encoder reranking.',
    category: 'Search & Applied AI',
    estimatedMinutes: 22,
    markdown: `# Hybrid RAG: BM25 + Vectors + Reciprocal Rank Fusion

## Document Indexing

### Semantic Chunking & Overlap Strategy
Retrieval quality starts before any query runs: **chunking** splits long documents into coherent passages small enough for focused retrieval yet rich enough to preserve context. Structure-aware or **semantic chunking** respects headings and topic boundaries while adding a small **sliding overlap** (10–15%) so facts straddling chunk borders are not severed.
Oversized chunks dilute vector semantics and waste LLM context tokens, whereas tiny fragments strip away surrounding qualifiers and break multi-sentence reasoning.

## Retrieval Signals

### BM25 Lexical Retrieval (TF-IDF Saturation)
Prerequisites: Semantic Chunking & Overlap Strategy
**BM25** is a probabilistic sparse retrieval algorithm over an inverted index that scores exact keyword matches using term frequency (**TF**) with diminishing-return **saturation** (\`k1\`), inverse document frequency (**IDF**) rarity weighting, and **document length normalization** (\`b\`).
It excels at exact identifiers—error codes, SKUs, function names, and acronyms—where neural models often drift, but fails completely on vocabulary mismatch when queries use synonyms rather than literal document words.

### Dense Embeddings & Vector Similarity
Prerequisites: Semantic Chunking & Overlap Strategy
Contrasts with: BM25 Lexical Retrieval (TF-IDF Saturation)
A **bi-encoder** neural model maps queries and chunks independently into dense high-dimensional **embedding vectors**, measuring conceptual closeness via **cosine similarity** or inner product. This captures paraphrases, multilingual intent, and abstract concepts even with zero overlapping words.
Unlike BM25, dense vectors can miss exact rare tokens (like \`ERR_504_TIMEOUT\` or a specific version number) and require careful domain fine-tuning when jargon diverges from pretraining data.

### Approximate Nearest Neighbor (HNSW) Indexing
Prerequisites: Dense Embeddings & Vector Similarity
Exhaustive exact vector search scans every embedding in \`O(N)\` time, becoming too slow at millions of chunks. **HNSW** (Hierarchical Navigable Small World) organizes vectors into a multi-layer proximity graph—coarse express lanes on top layers narrowing down to dense local neighborhoods at the bottom—enabling millisecond **Approximate Nearest Neighbor** (\`ANN\`) search.
The core engineering trade-off is recall versus RAM and build time: higher graph connectivity (\`M\`, \`efSearch\`) improves recall accuracy but sharply increases memory footprint and index update cost.

## Fusion & Reranking

### Hybrid Retrieval Architecture
Prerequisites: BM25 Lexical Retrieval (TF-IDF Saturation), Dense Embeddings & Vector Similarity, Approximate Nearest Neighbor (HNSW) Indexing
**Hybrid Retrieval** executes lexical (\`BM25\`) and semantic (\`ANN\` vector) queries in parallel against the same corpus, retrieving complementary candidate pools. Because lexical scores are unbounded log-odds while cosine similarity lies in \`[-1, 1]\`, raw scores cannot be added directly without fragile normalization.
Running dual indexes increases storage and query orchestration overhead, so production systems rely on rank-based fusion to unify results robustly across diverse query types.

### Reciprocal Rank Fusion (RRF)
Prerequisites: Hybrid Retrieval Architecture
**Reciprocal Rank Fusion** (\`RRF\`) merges ranked candidate lists purely from each document's ordinal position using \`score(d) = sum(1 / (k + rank_i(d)))\` (commonly with smoothing constant \`k = 60\`). Documents ranked highly by *both* BM25 and dense search float cleanly to the top without needing score calibration or labeled training data.
While remarkably resilient and zero-tuning, \`RRF\` discards raw confidence margins—treating a narrow tie and a decisive #1 match identically—which is why top candidates are often passed to a precision reranker.

### Cross-Encoder Reranking
Prerequisites: Reciprocal Rank Fusion (RRF)
Contrasts with: Dense Embeddings & Vector Similarity
While bi-encoders embed query and passage separately for fast indexing, a **Cross-Encoder Reranker** concatenates \`[query, passage]\` together through full self-attention to judge deep token-by-token relevance over the top \`20–100\` fused candidates.
This delivers dramatic precision gains at the top of the list, at the trade-off of higher per-query inference latency—making cross-encoders impractical over the whole corpus but ideal as a second-stage funnel.

## Generation & Evaluation

### Grounded Prompt Synthesis & Citations
Prerequisites: Cross-Encoder Reranking, Reciprocal Rank Fusion (RRF)
The generation stage assembles top-ranked chunks into a structured **grounded prompt** instructing the LLM to synthesize an answer strictly from provided evidence and attach inline **citations** (document IDs or spans) to every claim.
Even strong prompts cannot eliminate **hallucination** if upstream retrieval missed the decisive fact, and stuffing too many borderline chunks into the prompt degrades synthesis fidelity.

### Retrieval Evaluation (Recall@K, MRR, NDCG)
Prerequisites: Hybrid Retrieval Architecture, Grounded Prompt Synthesis & Citations
Improving a RAG pipeline blindly by "vibes" leads to regressions; systematic **retrieval evaluation** separates retrieval accuracy from LLM writing quality using golden query-passage datasets. **Recall@K** measures whether relevant passages enter the top \`K\`, **MRR** tracks how early the first relevant hit appears, and **NDCG** evaluates graded ranking order.
The biggest pitfall is evaluating only end-to-end answer fluency while ignoring low Recall@K—leaving silent retrieval blind spots hidden behind confident LLM prose.
`
  },
  {
    id: 'browser-react-fiber',
    title: 'Browser Rendering Pipeline & React Fiber',
    subtitle: 'From DOM/CSSOM layout and 16.6ms frame budgets to Fiber linked lists and concurrent lanes.',
    category: 'Frontend Architecture',
    estimatedMinutes: 24,
    markdown: `# Browser Rendering Pipeline & React Fiber

## Browser Critical Path

### DOM & CSSOM Construction
When a browser receives HTML and CSS bytes, it tokenizes and parses them into two foundational trees: the **DOM** (Document Object Model representing element hierarchy) and the **CSSOM** (CSS Object Model capturing resolved cascade rules).
CSS is **render-blocking** because rendering unstyled elements would cause jarring visual flashes, while synchronous \`<script>\` tags block HTML parsing unless marked \`defer\` or \`async\`.

### Render Tree & Layout (Reflow)
Prerequisites: DOM & CSSOM Construction
The browser combines visible DOM nodes with matching CSSOM styles into the **Render Tree** (omitting \`display: none\` elements), then runs **Layout** (also called **Reflow**) to calculate exact geometry—width, height, and \`(x, y)\` coordinates—for every box inside the viewport.
Reading layout metrics like \`offsetHeight\` immediately after mutating styles in JavaScript triggers **forced synchronous layout** (layout thrashing), stalling the main thread with repeated geometric recalculations.

### Paint & GPU Layer Compositing
Prerequisites: Render Tree & Layout (Reflow)
During **Paint**, the browser fills in pixels—text, borders, shadows, and images—onto rasterized layers. **Compositing** then hands those layers to the **GPU** thread to blend and transform them onto the screen.
Animating GPU-composited properties like \`transform\` and \`opacity\` bypasses Layout and Paint completely for silky 60fps motion, whereas animating \`top\`, \`width\`, or excessive promoted layers wastes GPU memory or triggers expensive main-thread reflows.

## Compositing & Frames

### 16.6ms Frame Budget & Main Thread Jank
Prerequisites: Render Tree & Layout (Reflow), Paint & GPU Layer Compositing
On a 60Hz display, the browser must execute JavaScript, recalculate styles, run Layout, Paint, and Composite within a **16.6ms frame budget** (and 8.3ms on 120Hz screens). Because JavaScript shares the single **main thread** with rendering and user input, any long synchronous task exceeding ~50ms drops frames and produces visible **jank** and sluggish typing.
This physical frame constraint is the core motivation behind breaking heavy UI updates into small interruptible slices.

## React Fiber Architecture

### Virtual DOM & Reconciliation Heuristics
Prerequisites: DOM & CSSOM Construction
Instead of forcing developers to write brittle imperative DOM mutations, React builds lightweight JavaScript descriptions of UI (**Virtual DOM** elements) and uses **reconciliation** to compute the minimal real DOM updates between renders.
Exact tree diffing takes \`O(N^3)\` time, so React achieves practical \`O(N)\` diffing using two heuristics: elements of different types rebuild subtrees from scratch, and stable **\`key\`** props identify moved list items—using array indices as keys breaks state preservation on reordered lists.

### Fiber Linked-List Work Units
Prerequisites: Virtual DOM & Reconciliation Heuristics, 16.6ms Frame Budget & Main Thread Jank
Older React ("Stack Reconciler") walked component trees recursively on the JavaScript call stack, meaning once a huge render began it could never pause until finished—causing frame drops. **React Fiber** re-architects each component node as a heap-allocated **Fiber work unit** connected via \`child\`, \`sibling\`, and \`return\` **linked-list pointers**.
Because traversal state lives on explicit heap pointers instead of the JS call stack, React can pause after any single Fiber unit, yield back to the browser for urgent input or painting, and resume later—at the cost of slightly higher per-node memory overhead.

### Double Buffering (Current vs WorkInProgress Tree)
Prerequisites: Fiber Linked-List Work Units
To prevent users from ever seeing half-rendered, inconsistent UI while Fiber pauses mid-render, React maintains two trees via **double buffering**: the **\`current\`** tree reflecting what is live on screen, and an off-screen **\`workInProgress\`** tree linked via \`alternate\` pointers where new state updates are computed.
Once the entire \`workInProgress\` tree finishes cleanly, React atomically flips the root \`current\` pointer—allowing abandoned low-priority renders to be discarded cleanly without mutating live DOM nodes.

## Scheduling & Concurrency

### Time Slicing & Priority Lanes
Prerequisites: Fiber Linked-List Work Units, 16.6ms Frame Budget & Main Thread Jank
React assigns every state update a bitmask **Priority Lane** (for instance, discrete typing or click events receive urgent Sync/Input lanes, while \`startTransition\` search filtering receives lower-priority Transition lanes). Using **time slicing**, React's scheduler executes Fiber work in short ~5ms chunks, checking whether higher-priority input arrived or the frame deadline elapsed before continuing.
Urgent updates can interrupt and preempt background renders, keeping typing responsive—though rendering work can be re-executed multiple times, which requires React render functions to remain strictly pure.

### Render Phase vs Commit Phase
Prerequisites: Double Buffering (Current vs WorkInProgress Tree), Time Slicing & Priority Lanes
Contrasts with: Fiber Linked-List Work Units
React splits every update into two strictly separated phases: the **Render Phase** computes the \`workInProgress\` Fiber tree and collects effect flags—it is **pure, interruptible, and can be paused or aborted** with no visible DOM changes. The **Commit Phase** applies collected DOM mutations synchronously and runs \`useLayoutEffect\` hooks—it is **atomic and non-interruptible** to preserve visual consistency.
Putting side effects directly inside the Render Phase causes subtle bugs under concurrent rendering because aborted renders may run more than once before a single Commit occurs.
`
  }
];

export const CUSTOM_MARKDOWN_SAMPLE = `# Event-Driven Microservices & Outbox Pattern

## Messaging Foundations

### Asynchronous Message Brokers
**Message brokers** (such as \`Kafka\` or \`RabbitMQ\`) decouple producers from consumers by buffering domain events in durable topics or queues. Producers publish events without waiting for downstream services to be online, improving resilience and burst absorption.
The trade-off is eventual consistency and operational complexity around partition ordering and consumer lag monitoring.

### At-Least-Once Delivery & Idempotency
Prerequisites: Asynchronous Message Brokers
Distributed networks cannot guarantee true exactly-once transport without coordination overhead, so brokers default to **at-least-once delivery**, meaning consumers may receive duplicate messages after retries or crashes. An **idempotent consumer** tracks processed \`event_id\` keys or designs state transitions so applying the same event twice produces the exact same outcome.
Without idempotency, duplicate messages cause double charges, duplicate emails, or corrupted inventory counts.

## Transactional Integrity

### Dual-Write Problem
Prerequisites: Asynchronous Message Brokers
The **dual-write problem** happens when a service updates its local database and publishes a broker event as two separate network calls without a shared atomic transaction. If the database commits and the process crashes before the broker acknowledges—or vice versa—downstream services drift permanently out of sync.
Naive retry loops in application memory still fail if the pod restarts mid-flight.

### Transactional Outbox Pattern
Prerequisites: Dual-Write Problem, At-Least-Once Delivery & Idempotency
Contrasts with: Dual-Write Problem
The **Transactional Outbox Pattern** solves dual writes by writing both the business state change and an outbound event row into an \`outbox\` table inside the **same local ACID database transaction**. A background relay or \`CDC\` (Change Data Capture) connector (like Debezium) tails the outbox table and publishes events reliably to the broker.
This guarantees atomicity without slow two-phase commit (\`2PC\`) locks, though it adds slight publishing latency and requires idempotent downstream consumers because the relay itself guarantees at-least-once delivery.
`;

export function getPackById(packId) {
  return KNOWLEDGE_PACKS.find((p) => p.id === packId) || KNOWLEDGE_PACKS[0];
}
