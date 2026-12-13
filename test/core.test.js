import test from 'node:test';
import assert from 'node:assert';
import { detectDecisionSentences, draftFromSentence, rankDecisions } from '../src/core.js';
import { SAMPLE_DECISIONS } from '../src/sample.js';
test('detects decisions', () => {
  const h = detectDecisionSentences('Looked at logs. We agreed to raise the webhook timeout to 30 seconds because their gateway cold-starts. Thanks!');
  assert.equal(h.length, 1);
  const d = draftFromSentence(h[0]);
  assert.match(d.decision, /^Raise the webhook timeout/);
  assert.match(d.rationale, /gateway cold-starts/);
});
test('ignores chatter', () => { assert.equal(detectDecisionSentences('I think we should maybe look at retries?').length, 0); });
test('ranks webhook precedent first', () => {
  const r = rankDecisions('Partner webhooks fail silently when endpoint times out; need retry policy', SAMPLE_DECISIONS.map((d,i)=>({...d,id:'D'+i})));
  assert.match(r[0].decision.title, /webhook/i);
});
