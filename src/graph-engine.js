/**
 * Feynman Atlas Studio — Core Knowledge Graph Engine
 * Pure ES Module (zero dependencies, runs identically in Browser and Node.js >= 20).
 *
 * Deterministically transforms Markdown technical notes or documentation into a
 * directed concept graph with guaranteed acyclic prerequisite ordering, cluster
 * groupings, keyword extraction, and adaptive learning path computation.
 */

const ENGLISH_STOPWORDS = new Set([
  'a', 'about', 'above', 'across', 'after', 'again', 'against', 'all', 'almost',
  'alone', 'along', 'already', 'also', 'although', 'always', 'among', 'an', 'and',
  'another', 'any', 'are', 'around', 'as', 'at', 'back', 'be', 'because', 'been',
  'before', 'being', 'below', 'between', 'both', 'but', 'by', 'can', 'cannot',
  'could', 'did', 'do', 'does', 'doing', 'done', 'down', 'during', 'each', 'either',
  'else', 'enough', 'even', 'ever', 'every', 'few', 'first', 'for', 'from', 'further',
  'get', 'gets', 'getting', 'give', 'given', 'go', 'goes', 'had', 'has', 'have',
  'having', 'he', 'her', 'here', 'hers', 'herself', 'him', 'himself', 'his', 'how',
  'however', 'i', 'if', 'in', 'into', 'is', 'it', 'its', 'itself', 'just', 'keep',
  'keeps', 'kind', 'know', 'large', 'last', 'later', 'less', 'let', 'like', 'likely',
  'long', 'made', 'make', 'makes', 'making', 'many', 'may', 'me', 'mean', 'means',
  'might', 'more', 'most', 'mostly', 'much', 'must', 'my', 'need', 'needs', 'neither',
  'never', 'new', 'next', 'no', 'non', 'nor', 'not', 'now', 'of', 'off', 'often',
  'on', 'once', 'one', 'only', 'onto', 'or', 'other', 'others', 'our', 'out', 'over',
  'own', 'part', 'per', 'put', 'quite', 'rather', 'really', 'same', 'see', 'seem',
  'seems', 'set', 'several', 'shall', 'she', 'should', 'show', 'shows', 'since',
  'small', 'so', 'some', 'someone', 'something', 'sometimes', 'still', 'such',
  'take', 'takes', 'taking', 'than', 'that', 'the', 'their', 'theirs', 'them',
  'themselves', 'then', 'there', 'therefore', 'these', 'they', 'thing', 'things',
  'think', 'this', 'those', 'though', 'through', 'throughout', 'thus', 'to',
  'together', 'too', 'toward', 'towards', 'two', 'under', 'until', 'up', 'upon',
  'us', 'use', 'used', 'uses', 'using', 'very', 'via', 'want', 'was', 'way', 'we',
  'well', 'were', 'what', 'whatever', 'when', 'where', 'whereas', 'whether', 'which',
  'while', 'who', 'whole', 'whose', 'why', 'will', 'with', 'within', 'without',
  'work', 'works', 'would', 'yet', 'you', 'your', 'yours'
]);

const CHINESE_STOPWORDS = new Set([
  '的', '了', '和', '是', '在', '有', '为', '与', '对', '中', '上', '下', '以',
  '及', '或', '而', '但', '并', '也', '就', '都', '很', '把', '被', '让', '给',
  '从', '到', '用', '于', '之', '其', '这', '那', '一个', '一种', '通过', '可以',
  '需要', '使用', '进行', '实现', '用于', '不会', '不是', '没有', '如果', '因为',
  '所以', '因此', '从而', '然后', '接着', '同时', '其中', '通常', '一般', '主要'
]);

const CONTRAST_CUE_RE = /\b(unlike|whereas|compared\s+to|compared\s+with|versus|vs\.?|contrasts?\s+with|instead\s+of|rather\s+than|differs?\s+from|in\s+contrast\s+to|opposite\s+of)\b|不同于|相比于|相比|对比|而非|而不是|区别在于/i;

const PREREQ_CUE_RE = /\b(builds?\s+on|depends?\s+on|relies?\s+on|requires?|uses?|takes?|feeds?\s+into|computed\s+from|derived\s+from|extends?|wraps?|sits\s+on\s+top\s+of|powered\s+by|after)\b|基于|依赖|建立在|使用|需要|利用|来自|通过/i;

const META_PREFIX_PATTERNS = {
  prerequisites: /^\s*(?:[-*]\s*)?(?:\*\*)?(?:prerequisites?|requires?|depends?\s+on|builds?\s+on|前置概念|前置依赖|前置)(?:\*\*)?\s*[:：]\s*(.+)$/i,
  contrasts: /^\s*(?:[-*]\s*)?(?:\*\*)?(?:contrasts?\s+with|contrasts?|versus|vs\.?|unlike|对比概念|对比)(?:\*\*)?\s*[:：]\s*(.+)$/i,
  relates: /^\s*(?:[-*]\s*)?(?:\*\*)?(?:related(?:\s+to)?|see\s+also|connects?\s+to|相关概念|相关)(?:\*\*)?\s*[:：]\s*(.+)$/i
};

const CLUSTER_PALETTE = [
  '#6366f1', // indigo
  '#38bdf8', // sky
  '#a855f7', // violet
  '#f43f5e', // rose
  '#14b8a6', // teal
  '#f59e0b', // amber
  '#ec4899', // pink
  '#22c55e'  // green
];

/**
 * Create a deterministic URL-safe slug supporting both ASCII and Unicode/CJK.
 * @param {string} text
 * @returns {string}
 */
export function slugifyConceptId(text) {
  const cleaned = String(text || '')
    .trim()
    .toLowerCase()
    .replace(/[`*_~[\]()]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'concept';
}

/**
 * Strip basic inline Markdown markers for clean human-readable display.
 * @param {string} text
 * @returns {string}
 */
function stripMarkdownInline(text) {
  return String(text || '')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/_([^_]+)_/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Remove fenced code blocks while preserving prose lines outside fences.
 * @param {string} rawBody
 * @returns {{ proseText: string, codeBlocks: string[] }}
 */
function separateCodeBlocks(rawBody) {
  const lines = String(rawBody || '').split(/\r?\n/);
  const proseLines = [];
  const codeBlocks = [];
  let inFence = false;
  let fenceMarker = '';
  let currentBlock = [];

  for (const line of lines) {
    const fenceMatch = line.match(/^\s*(```+|~~~+)/);
    if (fenceMatch) {
      const markerChar = fenceMatch[1][0];
      if (!inFence) {
        inFence = true;
        fenceMarker = markerChar;
        currentBlock = [];
      } else if (markerChar === fenceMarker) {
        inFence = false;
        codeBlocks.push(currentBlock.join('\n'));
        currentBlock = [];
      } else {
        currentBlock.push(line);
      }
      continue;
    }

    if (inFence) {
      currentBlock.push(line);
    } else {
      proseLines.push(line);
    }
  }

  if (inFence && currentBlock.length > 0) {
    codeBlocks.push(currentBlock.join('\n'));
  }

  return { proseText: proseLines.join('\n'), codeBlocks };
}

/**
 * Split a comma/semicolon-delimited directive value without splitting inside parentheses.
 * e.g. "Scaled Dot-Product Attention (Q, K, V), Softmax Scaling" -> 2 clean items.
 * @param {string} raw
 * @returns {string[]}
 */
function splitDirectiveList(raw) {
  const items = [];
  let buf = '';
  let depth = 0;

  for (const ch of String(raw || '')) {
    if (ch === '(' || ch === '（' || ch === '[') {
      depth++;
      buf += ch;
    } else if (ch === ')' || ch === '）' || ch === ']') {
      depth = Math.max(0, depth - 1);
      buf += ch;
    } else if (depth === 0 && /[,;、，；]/.test(ch)) {
      const cleaned = stripMarkdownInline(buf).trim();
      if (cleaned) items.push(cleaned);
      buf = '';
    } else {
      buf += ch;
    }
  }

  const tail = stripMarkdownInline(buf).trim();
  if (tail) items.push(tail);
  return items;
}

/**
 * Parse metadata directive lines (`Prerequisites:`, `Contrasts with:`, `Related:`)
 * out of a section body and return cleaned body prose.
 * @param {string} proseText
 */
function extractDirectives(proseText) {
  const directives = {
    prerequisites: [],
    contrasts: [],
    relates: []
  };
  const bodyLines = [];

  for (const line of proseText.split(/\r?\n/)) {
    let matched = false;
    for (const [key, pattern] of Object.entries(META_PREFIX_PATTERNS)) {
      const m = line.match(pattern);
      if (m) {
        const items = splitDirectiveList(m[1]);
        directives[key].push(...items);
        matched = true;
        break;
      }
    }
    if (!matched) {
      bodyLines.push(line);
    }
  }

  return {
    directives,
    cleanBody: bodyLines.join('\n').trim()
  };
}

/**
 * Extract bold terms and optional bold definitions (`**Term**: description`).
 * @param {string} text
 */
function extractBoldTerms(text) {
  const boldTerms = [];
  const definitions = [];

  const defRe = /(?:^|\n)\s*(?:[-*+]\s+|\d+\.\s+)?\*\*([^*\n]{2,80})\*\*\s*(?:[:：—–-]\s*)(.+)/g;
  let m;
  while ((m = defRe.exec(text)) !== null) {
    const term = stripMarkdownInline(m[1]).trim();
    const desc = stripMarkdownInline(m[2]).trim();
    if (term) {
      definitions.push({ term, description: desc });
      boldTerms.push(term);
    }
  }

  const inlineBoldRe = /\*\*([^*\n]{2,60})\*\*/g;
  while ((m = inlineBoldRe.exec(text)) !== null) {
    const term = stripMarkdownInline(m[1]).trim();
    if (term && !boldTerms.includes(term)) {
      boldTerms.push(term);
    }
  }

  return { boldTerms, definitions };
}

/**
 * Extract inline code tokens like `` `softmax` `` or `` `AppendEntries` ``.
 * @param {string} text
 * @returns {string[]}
 */
function extractInlineCodeTerms(text) {
  const seen = new Set();
  const terms = [];
  const re = /`([^`\n]{1,48})`/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const token = m[1].trim();
    if (!token) continue;
    // Skip very long command strings or pure punctuation
    if (token.split(/\s+/).length > 4) continue;
    if (!/[\p{L}\p{N}]/u.test(token)) continue;
    const key = token.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      terms.push(token);
    }
  }
  return terms;
}

/**
 * Build a concise 1-3 sentence summary from cleaned section prose.
 * @param {string} cleanBody
 * @param {string} fallbackLabel
 * @returns {string}
 */
function buildSummary(cleanBody, fallbackLabel) {
  const plainLines = cleanBody
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-*+>]|\d+\.)\s+/, '').trim())
    .filter((line) => line.length > 0 && !/^\|[-:\s|]+\|$/.test(line));

  const joined = stripMarkdownInline(plainLines.join(' '));
  if (!joined) {
    return `Core concept covering ${fallbackLabel}.`;
  }

  const sentences = joined
    .split(/(?<=[.!?。！？])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (sentences.length === 0) return joined.slice(0, 260);

  let summary = '';
  for (const sentence of sentences) {
    if (summary.length === 0) {
      summary = sentence;
    } else if ((summary.length + sentence.length) <= 320 && summary.split(/[.!?。！？]/).length <= 3) {
      summary += ' ' + sentence;
    } else {
      break;
    }
  }

  return summary.length > 340 ? summary.slice(0, 337).trimEnd() + '...' : summary;
}

/**
 * Extract ranked, meaningful concept keywords from label, bold terms,
 * inline code tokens, and body text (supporting English + Chinese).
 */
function extractKeywords(label, boldTerms, inlineTerms, cleanBody) {
  const scoreMap = new Map();
  const canonicalKey = (word) => {
    const low = String(word || '').trim().toLowerCase();
    if (/^[a-z]{4,}s$/.test(low) && !low.endsWith('ss') && !low.endsWith('us')) {
      return low.slice(0, -1);
    }
    return low;
  };

  const isAlgebraicVar = (term) =>
    /^[a-z]$/.test(term) ||
    /^[A-Za-z]_[A-Za-z0-9]+$/.test(term) ||
    /^[A-Z]\s*x\s*[A-Z]$/i.test(term) ||
    /^sqrt\(/i.test(term);

  const addTerm = (raw, weight) => {
    const clean = String(raw || '').trim();
    if (!clean) return;
    const lower = clean.toLowerCase();
    if (ENGLISH_STOPWORDS.has(lower) || CHINESE_STOPWORDS.has(clean)) return;
    if (/^\d+$/.test(lower)) return;
    if (isAlgebraicVar(clean)) return;
    // Allow single-letter uppercase Q, K, V only
    if (clean.length === 1 && !['Q', 'K', 'V'].includes(clean)) return;
    const key = canonicalKey(clean);
    const existing = scoreMap.get(key);
    if (existing) {
      existing.score += weight;
      // Prefer shorter/cleaner display form if equivalent
      if (clean.length < existing.display.length) existing.display = clean;
    } else {
      scoreMap.set(key, { display: clean, score: weight });
    }
  };

  // 1. Bold terms (high domain signal — keep whole term, avoid fragmenting multi-word acronyms)
  for (const term of boldTerms) {
    addTerm(term, 4.6);
  }

  // 2. Inline code terms (high technical signal)
  for (const term of inlineTerms) {
    const clean = term.replace(/[()[\]{}]/g, '').trim();
    if (clean.length >= 1 && clean.length <= 32) {
      addTerm(clean, 4.2);
    }
  }

  // 3. Body tokens frequency (rewards rich technical nouns/verbs & longer domain terms)
  const plainBody = stripMarkdownInline(cleanBody);
  const bodyFreq = new Map();
  for (const token of tokenizeWords(plainBody)) {
    const key = canonicalKey(token);
    if (ENGLISH_STOPWORDS.has(key) || CHINESE_STOPWORDS.has(token)) continue;
    if (token.length < 3 && !/[\u4e00-\u9fff]{2,}/.test(token)) continue;
    const prev = bodyFreq.get(key);
    if (prev) {
      prev.count += 1;
    } else {
      bodyFreq.set(key, { display: token, count: 1 });
    }
  }

  for (const { display, count } of bodyFreq.values()) {
    const lenBonus = display.length >= 6 ? 0.55 : display.length >= 4 ? 0.25 : 0;
    addTerm(display, Math.min(count * 1.35 + lenBonus, 4.4));
  }

  // 4. Heading tokens (light weight so they don't crowd out explanatory mechanism keywords)
  for (const token of tokenizeWords(label)) {
    addTerm(token, 1.8);
  }

  // Deduplicate and rank (prefer higher score, then longer/more specific term)
  const ranked = Array.from(scoreMap.values())
    .sort((a, b) => b.score - a.score || b.display.length - a.display.length || a.display.localeCompare(b.display))
    .map((entry) => entry.display);

  const normalizedLabel = label.toLowerCase().trim();
  const filtered = [];
  const seenKey = new Set();

  for (const kw of ranked) {
    const key = canonicalKey(kw);
    if (seenKey.has(key)) continue;
    if (kw.toLowerCase() === normalizedLabel && ranked.length > 5) continue;
    seenKey.add(key);
    filtered.push(kw);
    if (filtered.length >= 10) break;
  }

  if (filtered.length === 0) {
    filtered.push(label);
  }

  return filtered;
}

/**
 * Tokenize English technical words (preserving hyphenated terms and acronyms)
 * and Chinese 2-4 character phrases.
 * @param {string} text
 * @returns {string[]}
 */
function tokenizeWords(text) {
  const tokens = [];
  const str = String(text || '');

  // Latin / alphanumeric / hyphenated domain terms (e.g. multi-head, tf-idf, bm25, O(n^2) -> tokens)
  const latinRe = /[A-Za-z][A-Za-z0-9]*(?:[-_/][A-Za-z0-9]+)*/g;
  let m;
  while ((m = latinRe.exec(str)) !== null) {
    if (m[0].length >= 2) {
      tokens.push(m[0]);
    }
  }

  // Chinese sequences: keep short runs (2-6 chars) directly, or split longer clauses cleanly
  const cjkRe = /[\u4e00-\u9fff]{2,}/g;
  while ((m = cjkRe.exec(str)) !== null) {
    const run = m[0];
    if (run.length <= 6) {
      tokens.push(run);
    } else {
      // Extract 2-char and 3-char meaningful slices gently without explosion
      for (let i = 0; i < run.length - 1 && i < 16; i += 2) {
        const chunk = run.slice(i, i + 2);
        if (!CHINESE_STOPWORDS.has(chunk)) tokens.push(chunk);
      }
    }
  }

  return tokens;
}

/**
 * Parse raw Markdown text into raw section descriptors, respecting fenced code blocks.
 * @param {string} markdownText
 * @param {object} options
 */
function extractRawSections(markdownText, options) {
  const lines = String(markdownText || '').split(/\r?\n/);
  let docTitle = options.title || '';
  let inFence = false;
  let fenceChar = '';

  const h2Sections = [];
  let currentH2 = null;
  let currentH3 = null;
  const preambleLines = [];

  for (const line of lines) {
    const fenceMatch = line.match(/^\s*(```+|~~~+)/);
    if (fenceMatch) {
      const ch = fenceMatch[1][0];
      if (!inFence) {
        inFence = true;
        fenceChar = ch;
      } else if (ch === fenceChar) {
        inFence = false;
      }
      if (currentH3) currentH3.lines.push(line);
      else if (currentH2) currentH2.lines.push(line);
      else preambleLines.push(line);
      continue;
    }

    if (!inFence) {
      const headingMatch = line.match(/^\s*(#{1,4})\s+(.+?)\s*#*$/);
      if (headingMatch) {
        const level = headingMatch[1].length;
        const headingText = stripMarkdownInline(headingMatch[2]);

        if (level === 1) {
          if (!docTitle) docTitle = headingText;
          continue;
        }

        if (level === 2) {
          currentH2 = {
            title: headingText,
            lines: [],
            children: []
          };
          h2Sections.push(currentH2);
          currentH3 = null;
          continue;
        }

        if (level === 3 || level === 4) {
          if (!currentH2) {
            currentH2 = {
              title: options.defaultCluster || 'Core Concepts',
              lines: [],
              children: []
            };
            h2Sections.push(currentH2);
          }
          currentH3 = {
            title: headingText,
            level,
            lines: []
          };
          currentH2.children.push(currentH3);
          continue;
        }
      }
    }

    if (currentH3) currentH3.lines.push(line);
    else if (currentH2) currentH2.lines.push(line);
    else preambleLines.push(line);
  }

  const rawNodes = [];
  let docOrder = 0;

  for (const h2 of h2Sections) {
    if (h2.children.length > 0) {
      // H2 acts as the cluster; each H3/H4 child becomes a concept node
      for (const child of h2.children) {
        rawNodes.push({
          label: child.title,
          cluster: h2.title,
          rawBody: child.lines.join('\n').trim(),
          sectionLevel: child.level,
          docOrder: docOrder++
        });
      }
    } else {
      // H2 with no H3 children becomes a concept node itself
      const colonSplit = h2.title.match(/^([^:：]{2,28})\s*[:：]\s*(.+)$/);
      const cluster = colonSplit ? colonSplit[1].trim() : (options.defaultCluster || docTitle || 'Core Concepts');
      const label = colonSplit ? colonSplit[2].trim() : h2.title;
      rawNodes.push({
        label,
        cluster,
        rawBody: h2.lines.join('\n').trim(),
        sectionLevel: 2,
        docOrder: docOrder++
      });
    }
  }

  // Fallback: if fewer than 2 heading nodes exist, promote bold definitions (`**Term**: ...`)
  if (rawNodes.length < 2) {
    const fullProse = separateCodeBlocks(markdownText).proseText;
    const { definitions } = extractBoldTerms(fullProse);
    if (definitions.length >= 2) {
      rawNodes.length = 0;
      for (const def of definitions) {
        rawNodes.push({
          label: def.term,
          cluster: options.defaultCluster || docTitle || 'Key Definitions',
          rawBody: def.description,
          sectionLevel: 3,
          docOrder: docOrder++
        });
      }
    } else if (rawNodes.length === 0) {
      const cleanedPreamble = stripMarkdownInline(separateCodeBlocks(preambleLines.join('\n')).proseText);
      if (cleanedPreamble) {
        rawNodes.push({
          label: docTitle || 'Overview',
          cluster: options.defaultCluster || 'Overview',
          rawBody: preambleLines.join('\n').trim(),
          sectionLevel: 1,
          docOrder: 0
        });
      }
    }
  }

  return {
    docTitle: docTitle || 'Untitled Knowledge Atlas',
    rawNodes
  };
}

/**
 * Generate match aliases for a concept node to enable accurate cross-reference resolution.
 * @param {object} node
 * @returns {string[]}
 */
function buildNodeAliases(node) {
  const aliases = new Set();
  const label = node.label.trim();
  const lowerLabel = label.toLowerCase();
  aliases.add(lowerLabel);

  // Without parenthetical annotation
  const withoutParen = label.replace(/\s*[（(][^）)]+[）)]/g, '').trim();
  if (withoutParen.length >= 3) {
    aliases.add(withoutParen.toLowerCase());
  }

  // Inside parenthetical annotation if specific (e.g. "RRF", "HNSW", "Reflow", "RoPE")
  const parenRe = /[（(]([^）)]{2,36})[）)]/g;
  let m;
  while ((m = parenRe.exec(label)) !== null) {
    const inner = m[1].trim();
    if (inner.length >= 3 && !/^[qkv,\s]+$/i.test(inner)) {
      aliases.add(inner.toLowerCase());
    }
  }

  // Split composite headings like "Paint & GPU Layer Compositing" or "Positional Encoding & RoPE"
  const parts = withoutParen.split(/\s*(?:&|\/|\+|and|与|和|及)\s*/i);
  if (parts.length > 1) {
    for (const part of parts) {
      const p = part.trim();
      const words = p.split(/\s+/).filter(Boolean);
      if (p.length >= 4 && (words.length >= 2 || /^[A-Z][A-Za-z0-9-]+$/.test(p) || /[\u4e00-\u9fff]{2,}/.test(p))) {
        aliases.add(p.toLowerCase());
      }
    }
  }

  return Array.from(aliases).sort((a, b) => b.length - a.length);
}

/**
 * Check if `textLower` mentions `alias` at safe word boundaries (or substring for CJK).
 * @param {string} textLower
 * @param {string} alias
 * @returns {boolean}
 */
function matchesAlias(textLower, alias) {
  if (!alias || alias.length < 2) return false;
  if (/[\u4e00-\u9fff]/.test(alias)) {
    return textLower.includes(alias);
  }
  const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, 'i');
  return re.test(textLower);
}

/**
 * Resolve a directive target string (e.g. from `Prerequisites: Tokenization`) to a node id.
 */
function resolveDirectiveTarget(query, nodes, aliasMap, excludeId) {
  const qLower = query.toLowerCase().trim();
  if (!qLower) return null;

  // 1. Exact label or slug match
  for (const node of nodes) {
    if (node.id === excludeId) continue;
    if (node.label.toLowerCase() === qLower || node.id === slugifyConceptId(qLower)) {
      return node.id;
    }
  }

  // 2. Exact alias match
  for (const node of nodes) {
    if (node.id === excludeId) continue;
    const aliases = aliasMap.get(node.id) || [];
    if (aliases.includes(qLower)) {
      return node.id;
    }
  }

  // 3. Substring / best token overlap match (require >= 3 chars to avoid stray 1-letter hits)
  let bestId = null;
  let bestScore = 0;
  const qTokens = new Set(tokenizeWords(qLower).map((t) => t.toLowerCase()));

  if (qLower.length >= 3) {
    for (const node of nodes) {
      if (node.id === excludeId) continue;
      const aliases = aliasMap.get(node.id) || [];
      for (const alias of aliases) {
        if (alias.length >= 3 && (alias.includes(qLower) || qLower.includes(alias))) {
          const overlapRatio = Math.min(alias.length, qLower.length) / Math.max(alias.length, qLower.length);
          const score = 0.65 + overlapRatio * 0.35;
          if (score > bestScore) {
            bestScore = score;
            bestId = node.id;
          }
        }
      }

      if (qTokens.size > 0) {
        const labelTokens = tokenizeWords(node.label.toLowerCase()).map((t) => t.toLowerCase());
        const matches = labelTokens.filter((t) => qTokens.has(t)).length;
        if (matches > 0) {
          const jaccard = matches / new Set([...qTokens, ...labelTokens]).size;
          if (jaccard >= 0.45 && jaccard > bestScore) {
            bestScore = jaccard;
            bestId = node.id;
          }
        }
      }
    }
  }

  return bestScore >= 0.45 ? bestId : null;
}

/**
 * Deterministically break any cycles in prerequisite edges via iterative Kahn's algorithm,
 * downgrading cycle-closing edges to 'relates' so the prerequisite graph is a strict DAG.
 */
function breakCyclesAndSort(nodes, edges) {
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const docOrderMap = new Map(nodes.map((n, idx) => [n.id, idx]));

  // Clone edges so we can downgrade cycle edges cleanly
  const finalEdges = edges.map((e) => ({ ...e }));
  const removedCycleEdges = [];

  const unvisited = new Set(nodes.map((n) => n.id));
  const learningOrder = [];

  const getActivePrereqEdges = () =>
    finalEdges.filter((e) => e.type === 'prerequisite' && unvisited.has(e.source) && unvisited.has(e.target));

  while (unvisited.size > 0) {
    const activeEdges = getActivePrereqEdges();
    const inDegree = new Map();
    for (const id of unvisited) inDegree.set(id, 0);
    for (const edge of activeEdges) {
      inDegree.set(edge.target, (inDegree.get(edge.target) || 0) + 1);
    }

    const ready = Array.from(unvisited)
      .filter((id) => inDegree.get(id) === 0)
      .sort((a, b) => (docOrderMap.get(a) - docOrderMap.get(b)) || a.localeCompare(b));

    if (ready.length > 0) {
      // Pick earliest ready node deterministically
      const nextId = ready[0];
      learningOrder.push(nextId);
      unvisited.delete(nextId);
      continue;
    }

    // Cycle detected among remaining unvisited nodes!
    // Deterministically choose the most foundational node (lowest inDegree, earliest docOrder).
    const candidates = Array.from(unvisited).sort((a, b) => {
      const degDiff = (inDegree.get(a) || 0) - (inDegree.get(b) || 0);
      if (degDiff !== 0) return degDiff;
      const orderDiff = (docOrderMap.get(a) || 0) - (docOrderMap.get(b) || 0);
      if (orderDiff !== 0) return orderDiff;
      return a.localeCompare(b);
    });

    const breakNodeId = candidates[0];
    for (const edge of finalEdges) {
      if (edge.type === 'prerequisite' && edge.target === breakNodeId && unvisited.has(edge.source)) {
        edge.type = 'relates';
        edge.weight = Math.min(edge.weight, 0.55);
        edge.reason = 'Downgraded from cyclic prerequisite to preserve DAG order';
        edge.wasCycleEdge = true;
        edge.id = `${edge.source}->${edge.target}:relates`;
        removedCycleEdges.push({
          source: edge.source,
          target: edge.target,
          sourceLabel: nodeById.get(edge.source)?.label || edge.source,
          targetLabel: nodeById.get(edge.target)?.label || edge.target
        });
      }
    }
  }

  return { finalEdges, learningOrder, removedCycleEdges };
}

/**
 * Parse any Markdown document or technical notes into a structured Concept Knowledge Graph.
 *
 * @param {string} markdownText
 * @param {{ maxNodes?: number, defaultCluster?: string, title?: string }} [options]
 * @returns {object} graph
 */
export function parseDocumentToGraph(markdownText, options = {}) {
  const maxNodes = Number.isFinite(options.maxNodes) ? Math.max(1, options.maxNodes) : 32;
  const { docTitle, rawNodes } = extractRawSections(markdownText, options);

  const usedIds = new Set();
  const nodes = [];
  const nodeDirectives = new Map();
  const nodeCleanBodies = new Map();

  for (const raw of rawNodes.slice(0, maxNodes)) {
    const baseId = slugifyConceptId(raw.label);
    let id = baseId;
    let suffix = 2;
    while (usedIds.has(id)) {
      id = `${baseId}-${suffix++}`;
    }
    usedIds.add(id);

    const { proseText } = separateCodeBlocks(raw.rawBody);
    const { directives, cleanBody } = extractDirectives(proseText);
    const { boldTerms, definitions } = extractBoldTerms(cleanBody);
    const inlineTerms = extractInlineCodeTerms(cleanBody);
    const summary = buildSummary(cleanBody, raw.label);
    const keywords = extractKeywords(raw.label, boldTerms, inlineTerms, cleanBody);

    nodes.push({
      id,
      label: raw.label,
      cluster: raw.cluster,
      summary,
      keywords,
      inlineTerms,
      definitions,
      prerequisites: [],
      depth: 0,
      importance: 0.5,
      sectionLevel: raw.sectionLevel,
      docOrder: raw.docOrder
    });

    nodeDirectives.set(id, directives);
    nodeCleanBodies.set(id, cleanBody);
  }

  // Build alias map for reference resolution
  const aliasMap = new Map();
  for (const node of nodes) {
    aliasMap.set(node.id, buildNodeAliases(node));
  }

  // Edge deduplication store
  const edgeMap = new Map();
  const addEdge = (source, target, type, weight, reason) => {
    if (!source || !target || source === target) return;

    // For prerequisite edges, upgrade any existing relates edge between same ordered pair
    const prereqKey = `${source}->${target}:prerequisite`;
    const relatesKey = `${source}->${target}:relates`;
    const revRelatesKey = `${target}->${source}:relates`;
    const contrastKey = source < target ? `${source}<->${target}:contrasts` : `${target}<->${source}:contrasts`;

    if (type === 'prerequisite') {
      edgeMap.delete(relatesKey);
      const existing = edgeMap.get(prereqKey);
      if (!existing || weight > existing.weight) {
        edgeMap.set(prereqKey, {
          id: `${source}->${target}:prerequisite`,
          source,
          target,
          type: 'prerequisite',
          weight: Number(weight.toFixed(2)),
          reason
        });
      }
      return;
    }

    if (type === 'contrasts') {
      const existing = edgeMap.get(contrastKey);
      if (!existing || weight > existing.weight) {
        edgeMap.set(contrastKey, {
          id: `${source}->${target}:contrasts`,
          source,
          target,
          type: 'contrasts',
          weight: Number(weight.toFixed(2)),
          reason
        });
      }
      return;
    }

    // 'relates'
    if (edgeMap.has(prereqKey) || edgeMap.has(`${target}->${source}:prerequisite`)) return;
    if (edgeMap.has(revRelatesKey)) return;
    const existing = edgeMap.get(relatesKey);
    if (!existing || weight > existing.weight) {
      edgeMap.set(relatesKey, {
        id: `${source}->${target}:relates`,
        source,
        target,
        type: 'relates',
        weight: Number(weight.toFixed(2)),
        reason
      });
    }
  };

  // Pass 1: Explicit metadata directives
  const explicitPrereqCounts = new Map();
  for (const node of nodes) {
    const directives = nodeDirectives.get(node.id);
    if (!directives) continue;

    for (const targetQuery of directives.prerequisites) {
      const sourceId = resolveDirectiveTarget(targetQuery, nodes, aliasMap, node.id);
      if (sourceId) {
        addEdge(sourceId, node.id, 'prerequisite', 1.0, 'Explicit prerequisite');
        explicitPrereqCounts.set(node.id, (explicitPrereqCounts.get(node.id) || 0) + 1);
      }
    }

    for (const targetQuery of directives.contrasts) {
      const otherId = resolveDirectiveTarget(targetQuery, nodes, aliasMap, node.id);
      if (otherId) {
        addEdge(node.id, otherId, 'contrasts', 0.9, 'Explicit contrast');
      }
    }

    for (const targetQuery of directives.relates) {
      const otherId = resolveDirectiveTarget(targetQuery, nodes, aliasMap, node.id);
      if (otherId) {
        addEdge(node.id, otherId, 'relates', 0.72, 'Explicit cross-reference');
      }
    }
  }

  // Pass 2: Prose cross-reference & contrast extraction
  for (const node of nodes) {
    const cleanBody = nodeCleanBodies.get(node.id) || '';
    if (!cleanBody) continue;

    const sentences = stripMarkdownInline(cleanBody)
      .split(/(?<=[.!?。！？])\s+|\n+/)
      .map((s) => s.trim())
      .filter(Boolean);

    let inferredPrereqs = 0;

    for (const other of nodes) {
      if (other.id === node.id) continue;
      const otherAliases = aliasMap.get(other.id) || [];

      for (const sentence of sentences) {
        const sentLower = sentence.toLowerCase();
        const hit = otherAliases.some((alias) => matchesAlias(sentLower, alias));
        if (!hit) continue;

        if (CONTRAST_CUE_RE.test(sentence)) {
          addEdge(node.id, other.id, 'contrasts', 0.84, `Contrasted in "${node.label}"`);
        } else if (other.docOrder < node.docOrder) {
          const hasPrereqCue = PREREQ_CUE_RE.test(sentence);
          const currentExplicit = explicitPrereqCounts.get(node.id) || 0;
          if ((hasPrereqCue && inferredPrereqs < 3) || (currentExplicit === 0 && inferredPrereqs < 2)) {
            addEdge(other.id, node.id, 'prerequisite', hasPrereqCue ? 0.78 : 0.66, `Referenced in "${node.label}"`);
            inferredPrereqs++;
          } else {
            addEdge(other.id, node.id, 'relates', 0.62, `Mentioned in "${node.label}"`);
          }
        } else {
          addEdge(node.id, other.id, 'relates', 0.58, `Forward reference to "${other.label}"`);
        }
        break; // One edge determination per node pair from prose
      }
    }
  }

  // Pass 3: Connect completely isolated nodes softly within their cluster so the atlas stays coherent
  const connectedIds = new Set();
  for (const edge of edgeMap.values()) {
    connectedIds.add(edge.source);
    connectedIds.add(edge.target);
  }

  for (let i = 1; i < nodes.length; i++) {
    const node = nodes[i];
    if (connectedIds.has(node.id)) continue;
    // Find nearest earlier node in the same cluster (or immediately preceding node)
    let anchor = null;
    for (let j = i - 1; j >= 0; j--) {
      if (nodes[j].cluster === node.cluster) {
        anchor = nodes[j];
        break;
      }
    }
    if (!anchor) anchor = nodes[i - 1];
    if (anchor) {
      addEdge(anchor.id, node.id, 'relates', 0.45, 'Cluster sequence progression');
      connectedIds.add(anchor.id);
      connectedIds.add(node.id);
    }
  }

  // Pass 4: Cycle breaking & topological ordering on prerequisite edges
  const rawEdges = Array.from(edgeMap.values());
  const { finalEdges, learningOrder, removedCycleEdges } = breakCyclesAndSort(nodes, rawEdges);

  // Deduplicate any relates edges that collided after cycle downgrade
  const dedupedEdges = [];
  const seenEdgeIds = new Set();
  for (const edge of finalEdges) {
    if (seenEdgeIds.has(edge.id)) continue;
    seenEdgeIds.add(edge.id);
    dedupedEdges.push(edge);
  }

  // Populate node.prerequisites and topological depth
  const prereqsByTarget = new Map(nodes.map((n) => [n.id, []]));
  const outDegree = new Map(nodes.map((n) => [n.id, 0]));
  const totalDegree = new Map(nodes.map((n) => [n.id, 0]));

  for (const edge of dedupedEdges) {
    totalDegree.set(edge.source, (totalDegree.get(edge.source) || 0) + 1);
    totalDegree.set(edge.target, (totalDegree.get(edge.target) || 0) + 1);
    if (edge.type === 'prerequisite') {
      prereqsByTarget.get(edge.target)?.push(edge.source);
      outDegree.set(edge.source, (outDegree.get(edge.source) || 0) + 1);
    }
  }

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const depthMap = new Map();

  for (const id of learningOrder) {
    const node = nodeMap.get(id);
    if (!node) continue;
    const prereqs = prereqsByTarget.get(id) || [];
    node.prerequisites = prereqs;
    const depth = prereqs.length === 0
      ? 0
      : 1 + Math.max(...prereqs.map((pid) => depthMap.get(pid) ?? 0));
    node.depth = depth;
    depthMap.set(id, depth);
  }

  // Compute normalized importance (0.30 - 1.00)
  const maxTotalDeg = Math.max(1, ...Array.from(totalDegree.values()));
  const maxOutDeg = Math.max(1, ...Array.from(outDegree.values()));

  for (const node of nodes) {
    const degNorm = (totalDegree.get(node.id) || 0) / maxTotalDeg;
    const unlockNorm = (outDegree.get(node.id) || 0) / maxOutDeg;
    const kwNorm = Math.min(node.keywords.length / 8, 1);
    const rootBonus = node.depth === 0 ? 0.08 : 0;
    const rawImportance = 0.30 + degNorm * 0.28 + unlockNorm * 0.24 + kwNorm * 0.10 + rootBonus;
    node.importance = Number(Math.min(1, Math.max(0.3, rawImportance)).toFixed(2));
  }

  // Cluster catalog with deterministic palette colors
  const clusterNames = [];
  for (const node of nodes) {
    if (!clusterNames.includes(node.cluster)) {
      clusterNames.push(node.cluster);
    }
  }
  const clusters = clusterNames.map((name, index) => ({
    name,
    color: CLUSTER_PALETTE[index % CLUSTER_PALETTE.length],
    count: nodes.filter((n) => n.cluster === name).length
  }));

  const maxDepth = nodes.reduce((acc, n) => Math.max(acc, n.depth), 0);
  const prerequisiteEdgeCount = dedupedEdges.filter((e) => e.type === 'prerequisite').length;

  return {
    title: docTitle,
    nodes,
    edges: dedupedEdges,
    clusters,
    learningOrder,
    removedCycleEdges,
    stats: {
      nodeCount: nodes.length,
      edgeCount: dedupedEdges.length,
      prerequisiteEdgeCount,
      clusterCount: clusters.length,
      maxDepth,
      cyclesBroken: removedCycleEdges.length
    }
  };
}

/**
 * Inspect upstream prerequisite ancestry, downstream dependents, and lateral connections for a node.
 * Useful for interactive path highlighting and coaching.
 *
 * @param {object} graph
 * @param {string} nodeId
 */
export function getPrerequisiteChain(graph, nodeId) {
  const ancestors = new Set();
  const descendants = new Set();
  const directPrerequisites = [];
  const directDependents = [];
  const related = [];
  const contrasts = [];

  if (!graph || !nodeId) {
    return { ancestors, descendants, directPrerequisites, directDependents, related, contrasts };
  }

  const prereqEdges = graph.edges.filter((e) => e.type === 'prerequisite');

  for (const edge of graph.edges) {
    if (edge.type === 'prerequisite') {
      if (edge.target === nodeId) directPrerequisites.push(edge.source);
      if (edge.source === nodeId) directDependents.push(edge.target);
    } else if (edge.type === 'relates') {
      if (edge.source === nodeId) related.push(edge.target);
      else if (edge.target === nodeId) related.push(edge.source);
    } else if (edge.type === 'contrasts') {
      if (edge.source === nodeId) contrasts.push(edge.target);
      else if (edge.target === nodeId) contrasts.push(edge.source);
    }
  }

  // BFS upstream
  const upQueue = [...directPrerequisites];
  while (upQueue.length > 0) {
    const cur = upQueue.shift();
    if (ancestors.has(cur)) continue;
    ancestors.add(cur);
    for (const edge of prereqEdges) {
      if (edge.target === cur && !ancestors.has(edge.source)) {
        upQueue.push(edge.source);
      }
    }
  }

  // BFS downstream
  const downQueue = [...directDependents];
  while (downQueue.length > 0) {
    const cur = downQueue.shift();
    if (descendants.has(cur)) continue;
    descendants.add(cur);
    for (const edge of prereqEdges) {
      if (edge.source === cur && !descendants.has(edge.target)) {
        downQueue.push(edge.target);
      }
    }
  }

  return {
    ancestors,
    descendants,
    directPrerequisites,
    directDependents,
    related: Array.from(new Set(related)),
    contrasts: Array.from(new Set(contrasts))
  };
}

/**
 * Normalize a mastery entry (object, tier string, or numeric score) into { score, tier }.
 */
function normalizeMasteryEntry(entry) {
  if (!entry) return { score: 0, tier: 'unexplored' };
  if (typeof entry === 'number') {
    const score = Math.max(0, Math.min(100, Math.round(entry)));
    const tier = score >= 80 ? 'mastered' : score >= 55 ? 'explained' : score > 0 ? 'exposed' : 'unexplored';
    return { score, tier };
  }
  if (typeof entry === 'string') {
    const tierScore = { unexplored: 0, exposed: 35, explained: 68, mastered: 92 };
    const tier = Object.prototype.hasOwnProperty.call(tierScore, entry) ? entry : 'unexplored';
    return { score: tierScore[tier], tier };
  }
  const score = Number.isFinite(entry.score) ? Math.max(0, Math.min(100, Math.round(entry.score))) : 0;
  const tier = entry.masteryTier || entry.tier ||
    (score >= 80 ? 'mastered' : score >= 55 ? 'explained' : score > 0 ? 'exposed' : 'unexplored');
  return { score, tier };
}

/**
 * Compute optimal next concepts to study based on prerequisite satisfaction
 * and return overall mastery readiness metrics.
 *
 * A prerequisite is satisfied once it reaches `explained` or `mastered` (score >= 55).
 *
 * @param {object} graph
 * @param {Record<string, object|number|string>} [masteryMap]
 */
export function computeLearningPath(graph, masteryMap = {}) {
  const nodes = graph?.nodes || [];
  if (nodes.length === 0) {
    return {
      nextNodes: [],
      recommendedNext: null,
      blockedNodes: [],
      masteredIds: [],
      completedCount: 0,
      explainedCount: 0,
      totalCount: 0,
      readinessPercentage: 0,
      unlockedPercentage: 0,
      allMastered: false
    };
  }

  const orderIndex = new Map((graph.learningOrder || []).map((id, idx) => [id, idx]));
  const statusById = new Map();

  let scoreSum = 0;
  const masteredIds = [];
  let explainedCount = 0;

  for (const node of nodes) {
    const status = normalizeMasteryEntry(masteryMap[node.id]);
    statusById.set(node.id, status);
    scoreSum += status.score;
    if (status.tier === 'mastered') {
      masteredIds.push(node.id);
      explainedCount++;
    } else if (status.tier === 'explained') {
      explainedCount++;
    }
  }

  const isSatisfied = (id) => {
    const st = statusById.get(id);
    return st && (st.tier === 'mastered' || st.tier === 'explained' || st.score >= 55);
  };

  const nextNodes = [];
  const blockedNodes = [];

  for (const node of nodes) {
    const st = statusById.get(node.id);
    if (st.tier === 'mastered') continue;

    const missingPrerequisites = (node.prerequisites || []).filter((pid) => !isSatisfied(pid));
    if (missingPrerequisites.length === 0) {
      nextNodes.push(node);
    } else {
      blockedNodes.push({ node, missingPrerequisites });
    }
  }

  // Sort ready nextNodes:
  // 1. Lower topological depth first (foundational concepts first)
  // 2. Unexplored / exposed before already-explained (broaden foundation before polishing)
  // 3. Higher importance first (high-leverage hubs)
  // 4. Deterministic topological learningOrder index
  const tierPriority = { unexplored: 0, exposed: 1, explained: 2, mastered: 3 };
  nextNodes.sort((a, b) => {
    const depthDiff = a.depth - b.depth;
    if (depthDiff !== 0) return depthDiff;
    const tierDiff = (tierPriority[statusById.get(a.id).tier] ?? 0) - (tierPriority[statusById.get(b.id).tier] ?? 0);
    if (tierDiff !== 0) return tierDiff;
    const impDiff = b.importance - a.importance;
    if (Math.abs(impDiff) > 0.001) return impDiff;
    return (orderIndex.get(a.id) ?? 0) - (orderIndex.get(b.id) ?? 0);
  });

  // Compute readinessPercentage (0-100): reaches 100 when all nodes are mastered,
  // scales smoothly with mastery scores across the atlas.
  const allMastered = masteredIds.length === nodes.length;
  const rawReadiness = Math.round(scoreSum / nodes.length);
  const readinessPercentage = allMastered ? 100 : Math.min(99, Math.max(0, rawReadiness));
  const unlockedPercentage = Math.round(((masteredIds.length + nextNodes.length) / nodes.length) * 100);

  return {
    nextNodes,
    recommendedNext: nextNodes[0] || null,
    blockedNodes,
    masteredIds,
    completedCount: masteredIds.length,
    explainedCount,
    totalCount: nodes.length,
    readinessPercentage,
    unlockedPercentage,
    allMastered
  };
}
