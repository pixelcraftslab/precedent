// Pure logic shared by the Forge backend and the standalone demo build.
// No Forge imports here so it can run anywhere (tests, mock bridge).

const STOP = new Set('a an the and or but of to in on for with is are was were be been it this that we our us you they them i as at by from into not no yes do does did will would should can could have has had just so than then there here about over also use using'.split(' '));

export function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .map((t) => t.replace(/^-+|-+$/g, ''))
    .filter((t) => t.length > 2 && !STOP.has(t))
    .map((t) => (t.length > 4 && t.endsWith('s') ? t.slice(0, -1) : t));
}

export function decisionText(d) {
  return [d.title, d.title, d.decision, d.rationale, d.alternatives, (d.tags || []).join(' '), d.issueSummary].join(' ');
}

// TF-IDF cosine ranking of decisions against a free-text query.
export function rankDecisions(query, decisions, { excludeIssueKey, limit = 5, minScore = 0.08 } = {}) {
  const docs = decisions.map((d) => ({ d, toks: tokenize(decisionText(d)) }));
  const df = new Map();
  for (const { toks } of docs) for (const t of new Set(toks)) df.set(t, (df.get(t) || 0) + 1);
  const N = docs.length + 1;
  const idf = (t) => Math.log(1 + N / (1 + (df.get(t) || 0)));
  const vec = (toks) => {
    const tf = new Map();
    for (const t of toks) tf.set(t, (tf.get(t) || 0) + 1);
    const v = new Map();
    let norm = 0;
    for (const [t, c] of tf) { const w = (1 + Math.log(c)) * idf(t); v.set(t, w); norm += w * w; }
    return { v, norm: Math.sqrt(norm) || 1 };
  };
  const q = vec(tokenize(query));
  const out = [];
  for (const { d, toks } of docs) {
    if (excludeIssueKey && d.issueKey === excludeIssueKey) continue;
    const dv = vec(toks);
    let dot = 0; const shared = [];
    for (const [t, w] of q.v) { const w2 = dv.v.get(t); if (w2) { dot += w * w2; shared.push([t, w * w2]); } }
    const score = dot / (q.norm * dv.norm);
    if (score >= minScore) out.push({ decision: d, score: Math.round(score * 100) / 100, matched: shared.sort((a, b) => b[1] - a[1]).slice(0, 4).map((s) => s[0]) });
  }
  // Superseded/rejected decisions still matter as history, but rank active ones first on ties.
  const weight = (s) => (s === 'Accepted' ? 1 : s === 'Proposed' ? 0.95 : 0.85);
  return out.sort((a, b) => b.score * weight(b.decision.status) - a.score * weight(a.decision.status)).slice(0, limit);
}

// Phrases people use in comments when a decision is made.
const DECISION_PATTERNS = [
  /\bwe(?:'ve| have)? (?:decided|agreed|chose|chosen|settled on|are going with|will go with|'re going with)\b/i,
  /\b(?:decision|agreed|consensus)\s*[:\-]/i,
  /\blet'?s go with\b/i,
  /\bgoing forward,? we(?:'ll| will)\b/i,
  /\bfinal call\b/i,
  /\bwe will not\b|\bwe won'?t\b.*\binstead\b/i,
  /\bapproved\b.*\b(?:approach|option|plan|proposal)\b/i,
];

export function detectDecisionSentences(text) {
  const sentences = String(text || '').replace(/\s+/g, ' ').split(/(?<=[.!?])\s+/);
  const hits = [];
  for (const s of sentences) {
    if (s.length < 15) continue;
    if (DECISION_PATTERNS.some((re) => re.test(s))) hits.push(s.trim());
  }
  return hits;
}

// Draft a decision record from a detected sentence (deterministic, no LLM).
export function draftFromSentence(sentence) {
  let core = sentence
    .replace(/^.*?\b(?:decision|agreed|consensus)\s*[:\-]\s*/i, '')
    .replace(/^.*?\bwe(?:'ve| have)? (?:decided|agreed)(?: to| that| on)?\s*/i, '')
    .replace(/^.*?\blet'?s go with\s*/i, 'Go with ')
    .trim();
  const because = core.split(/\b(?:because|since|so that)\b/i);
  const decision = because[0].replace(/[,;\s]+$/, '').trim();
  const rationale = because.length > 1 ? because.slice(1).join(' ').replace(/^[,\s]+/, '').trim() : '';
  const title = decision.charAt(0).toUpperCase() + decision.slice(1, 80).replace(/[.!]$/, '');
  return { title, decision: decision.charAt(0).toUpperCase() + decision.slice(1), rationale };
}

export function adfToText(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (node.type === 'text') return node.text || '';
  const inner = (node.content || []).map(adfToText).join(node.type === 'doc' ? '\n' : '');
  return ['paragraph', 'heading', 'listItem', 'blockquote', 'codeBlock'].includes(node.type) ? inner + '\n' : inner;
}

export function isRevisitDue(d, today = new Date()) {
  if (!d.revisitOn || d.status === 'Superseded' || d.status === 'Rejected') return false;
  return d.revisitOn <= today.toISOString().slice(0, 10);
}

export function summarizeDecision(d) {
  return d.id + ' [' + d.status + '] ' + d.title + ' — ' + d.decision + (d.rationale ? ' (why: ' + d.rationale + ')' : '') + (d.issueKey ? ' on ' + d.issueKey : '') + ' · ' + (d.decidedOn || '');
}
