// Business logic used by UI resolvers, Rovo actions/MCP tools, triggers and webtriggers.
import api, { route } from '@forge/api';
import * as store from './store';
import { rankDecisions, detectDecisionSentences, draftFromSentence, adfToText, isRevisitDue, summarizeDecision } from './core';
import { SAMPLE_DECISIONS } from './sample';

const STATUSES = ['Proposed', 'Accepted', 'Superseded', 'Rejected'];
const today = () => new Date().toISOString().slice(0, 10);

// asUser when a user is present (permission-checked); asApp for triggers/webtriggers.
const jira = (asApp) => (asApp ? api.asApp() : api.asUser());

export async function fetchIssue(issueKey, { asApp = false } = {}) {
  const res = await jira(asApp).requestJira(route`/rest/api/3/issue/${issueKey}?fields=summary,description,status,comment,project`);
  if (!res.ok) throw new Error('Could not read ' + issueKey + ' (' + res.status + ')');
  const j = await res.json();
  return {
    key: j.key,
    summary: j.fields.summary,
    description: adfToText(j.fields.description),
    status: j.fields.status && j.fields.status.name,
    projectKey: j.fields.project && j.fields.project.key,
    comments: ((j.fields.comment && j.fields.comment.comments) || []).map((c) => ({
      id: c.id,
      author: c.author && c.author.displayName,
      created: c.created,
      text: adfToText(c.body),
    })),
  };
}

export function scanComments(issue, dismissed = new Set(), recordedFrom = new Set()) {
  const out = [];
  for (const c of issue.comments) {
    if (/^📌 Decision recorded/.test(c.text)) continue; // our own comments
    detectDecisionSentences(c.text).forEach((sentence, idx) => {
      const key = store.candidateKey(issue.key, c.id, idx);
      if (dismissed.has(key) || recordedFrom.has(key)) return;
      out.push({ key, issueKey: issue.key, commentId: c.id, author: c.author, created: c.created, sentence, draft: draftFromSentence(sentence) });
    });
  }
  return out;
}

export async function getIssueView(issueKey, opts = {}) {
  const [issue, all, cands] = await Promise.all([fetchIssue(issueKey, opts), store.listDecisions(), store.listCandidates()]);
  const dismissed = new Set(cands.filter((c) => c.state === 'dismissed').map((c) => c.key));
  const recordedFrom = new Set(all.map((d) => d.sourceCandidate).filter(Boolean));
  const mine = all.filter((d) => d.issueKey === issueKey).sort((a, b) => (b.decidedOn || '').localeCompare(a.decidedOn || ''));
  const precedents = rankDecisions(issue.summary + ' ' + issue.summary + ' ' + issue.description, all, { excludeIssueKey: issueKey, limit: 5 });
  return { issue: { key: issue.key, summary: issue.summary, status: issue.status, projectKey: issue.projectKey }, decisions: mine, candidates: scanComments(issue, dismissed, recordedFrom), precedents };
}

export async function recordDecision(input, { asApp = false, accountId } = {}) {
  const title = String(input.title || '').trim();
  const decision = String(input.decision || '').trim();
  if (!title || !decision) throw new Error('A decision needs a title and the decision itself.');
  const status = STATUSES.includes(input.status) ? input.status : 'Accepted';
  let issueSummary = '';
  let projectKey = input.projectKey || '';
  if (input.issueKey) {
    try { const i = await fetchIssue(input.issueKey, { asApp }); issueSummary = i.summary; projectKey = i.projectKey; } catch (e) { /* keep going: issue may be unavailable */ }
  }
  const d = {
    id: await store.nextId(),
    title, decision,
    rationale: String(input.rationale || '').trim(),
    alternatives: String(input.alternatives || '').trim(),
    status,
    tags: Array.isArray(input.tags) ? input.tags : String(input.tags || '').split(',').map((t) => t.trim().toLowerCase()).filter(Boolean),
    owner: String(input.owner || '').trim(),
    issueKey: input.issueKey || '', issueSummary, projectKey,
    decidedOn: input.decidedOn || today(),
    revisitOn: input.revisitOn || '',
    supersedes: input.supersedes || '',
    sourceCandidate: input.sourceCandidate || '',
    sample: !!input.sample,
    createdBy: accountId || '',
    createdAt: new Date().toISOString(),
  };
  if (d.supersedes) {
    const old = await store.getDecision(d.supersedes);
    if (old) { old.status = 'Superseded'; old.supersededBy = d.id; await store.putDecision(old); }
  }
  await store.putDecision(d);
  if (input.postComment && d.issueKey) {
    const body = { type: 'doc', version: 1, content: [
      { type: 'paragraph', content: [{ type: 'text', text: '📌 Decision recorded (' + d.id + '): ', marks: [{ type: 'strong' }] }, { type: 'text', text: d.title }] },
      { type: 'paragraph', content: [{ type: 'text', text: d.decision + (d.rationale ? ' Why: ' + d.rationale : '') }] },
    ] };
    await jira(asApp).requestJira(route`/rest/api/3/issue/${d.issueKey}/comment`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ body }) });
  }
  return d;
}

export async function updateDecision(id, patch) {
  const d = await store.getDecision(id);
  if (!d) throw new Error('No decision ' + id);
  for (const k of ['status', 'revisitOn', 'owner', 'rationale', 'alternatives', 'title', 'decision']) if (patch[k] !== undefined) d[k] = patch[k];
  if (patch.status && !STATUSES.includes(patch.status)) throw new Error('Unknown status');
  if (patch.revisited) d.revisitOn = patch.revisitOn || '';
  d.updatedAt = new Date().toISOString();
  await store.putDecision(d);
  return d;
}

export async function dismissCandidate(c) {
  await store.putCandidate({ ...c, state: 'dismissed', dismissedAt: new Date().toISOString() });
  return { ok: true };
}

export async function searchDecisions({ query = '', status = '', projectKey = '' } = {}) {
  let all = await store.listDecisions();
  if (status) all = all.filter((d) => d.status === status);
  if (projectKey) all = all.filter((d) => d.projectKey === projectKey);
  if (query.trim()) return rankDecisions(query, all, { limit: 20, minScore: 0.05 }).map((r) => ({ ...r.decision, score: r.score, matched: r.matched }));
  return all.sort((a, b) => (b.decidedOn || '').localeCompare(a.decidedOn || ''));
}

export async function getLog() {
  const [all, cands] = await Promise.all([store.listDecisions(), store.listCandidates()]);
  const sorted = all.sort((a, b) => (b.decidedOn || '').localeCompare(a.decidedOn || ''));
  const counts = Object.fromEntries(STATUSES.map((s) => [s, all.filter((d) => d.status === s).length]));
  return {
    decisions: sorted,
    due: sorted.filter((d) => isRevisitDue(d)),
    pending: cands.filter((c) => c.state === 'open'),
    counts,
    total: all.length,
    hasSample: all.some((d) => d.sample),
  };
}

export async function loadSample() {
  const existing = await store.listDecisions();
  if (existing.some((d) => d.sample)) return { added: 0 };
  let flagsId = '';
  for (const s of SAMPLE_DECISIONS) {
    const d = await recordDecision({ ...s, sample: true, supersedes: s.title.startsWith('In-house flag') ? flagsId : '' }, { asApp: true });
    if (s.title.startsWith('Feature flags via')) flagsId = d.id;
  }
  return { added: SAMPLE_DECISIONS.length };
}

export async function clearSample() {
  const all = await store.listDecisions();
  const s = all.filter((d) => d.sample);
  for (const d of s) await store.deleteDecision(d.id);
  return { removed: s.length };
}

// Trigger: watch new comments and queue decision candidates for the inbox.
export async function onComment(event) {
  const issueKey = event.issue && event.issue.key;
  const comment = event.comment;
  if (!issueKey || !comment) return;
  let text = typeof comment.body === 'string' ? comment.body : adfToText(comment.body);
  if (!text) {
    const r = await api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}/comment/${comment.id}`);
    if (r.ok) text = adfToText((await r.json()).body);
  }
  if (/^📌 Decision recorded/.test(text)) return;
  const hits = detectDecisionSentences(text);
  for (let i = 0; i < hits.length; i++) {
    const key = store.candidateKey(issueKey, comment.id, i);
    if (await store.getCandidate(key)) continue;
    await store.putCandidate({ key, issueKey, commentId: comment.id, author: comment.author && comment.author.displayName, created: comment.created || new Date().toISOString(), sentence: hits[i], draft: draftFromSentence(hits[i]), state: 'open' });
  }
}

export { summarizeDecision };

// Admin maintenance (web trigger, token protected): remove a decision, optionally its "Decision recorded" comment.
export async function deleteDecision(id, { deleteComment = false } = {}) {
  const d = await store.getDecision(id);
  if (!d) throw new Error('No decision ' + id);
  await store.deleteDecision(id);
  const commentsDeleted = [];
  if (deleteComment && d.issueKey) {
    const issue = await fetchIssue(d.issueKey, { asApp: true });
    for (const c of issue.comments) {
      if (c.text.startsWith('📌 Decision recorded (' + id + ')')) {
        const r = await api.asApp().requestJira(route`/rest/api/3/issue/${d.issueKey}/comment/${c.id}`, { method: 'DELETE' });
        commentsDeleted.push(c.id + ':' + r.status);
      }
    }
  }
  return { deleted: id, commentsDeleted };
}

export async function patchDecision(id, patch) {
  const d = await store.getDecision(id);
  if (!d) throw new Error('No decision ' + id);
  Object.assign(d, patch);
  await store.putDecision(d);
  return d;
}
