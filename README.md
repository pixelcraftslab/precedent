# Precedent — decision memory for Jira

> Teams make decisions in comment threads, then forget them. Months later someone re-opens the same debate, or ships against it.

**Precedent** is an Atlassian Forge app that gives every Jira issue the context of what your team has *already decided*:

1. **Spots unrecorded decisions in comments.** Phrases like "we agreed to…", "Decision: …", "let's go with…" are detected on every issue, and a Jira comment trigger queues new ones into a *Spotted in comments* inbox.
2. **Captures them in one click.** A pre-filled draft (title, decision, rationale) becomes a structured decision record with status, owner, alternatives considered, tags and a revisit date. Optionally posts a "📌 Decision recorded" comment on the issue.
3. **Surfaces related precedents on every issue.** TF-IDF ranking over the decision log shows decisions from other work that match this issue, with the matched terms, so you see "we already decided on a webhook retry policy" before you design a new one.
4. **Decision Log (global page).** Search in plain words, filter by status, follow supersede chains (old decision → what replaced it), and review decisions whose revisit date has passed.
5. **Rovo agent, skill and MCP server.** The *Precedent* Rovo agent answers "Have we already decided how to handle webhook retries?" and records new decisions. The same actions (`find-precedents`, `issue-decisions`, `record-decision`, `revisit-due`) are exposed as a reusable `rovo:skill` and as a `rovo:mcp` server for any MCP-compatible agent.

Runs entirely on Atlassian: Forge functions, Forge hosted storage (KVS), no external services, no egress, no LLM costs.

## Modules

| Module | Purpose |
| --- | --- |
| `jira:issuePanel` (Custom UI) | Decisions on this issue, decisions spotted in comments, related precedents, record/supersede/reject |
| `jira:globalPage` (Custom UI) | Decision Log: stats, search, status filters, revisit queue, comment inbox, one-click sample data |
| `rovo:agent` | *Precedent* agent with 4 actions and the decision-memory skill |
| `rovo:skill` | `skills/decision-memory/SKILL.md` — reusable instructions any agent can use |
| `rovo:mcp` | "Precedent decisions" MCP server exposing the 4 actions as tools |
| `action` ×4 | find-precedents, issue-decisions, record-decision, revisit-due |
| `trigger` | `avi:jira:commented:issue` — queues decision candidates from new comments |
| `webtrigger` | Token-protected admin endpoint used for automated seeding and self-tests |

Scopes: `read:jira-work`, `write:jira-work` (only to post the optional "Decision recorded" comment), `storage:app`.

## Try it

1. Install the app on a Jira site (installation link in the Devpost submission).
2. Open **Apps → Precedent — Decision Log** and click **Load sample decisions** (clearly labelled; **Remove sample data** deletes them).
3. Open any issue, open the Precedent panel from **View app actions → Precedent**, and add a comment such as *"We agreed to raise the webhook timeout to 30 seconds because the partner gateway cold-starts."* The Precedent panel shows it under *Spotted in comments*; click **Capture as decision**.
4. In Rovo chat, pick the **Precedent** agent and ask *"Have we already decided how to handle webhook retries?"*

On the Pixelcraft dev site the Decision Log is at https://pixelcraft-dev.atlassian.net/jira/apps/e97b9599-8ca6-4494-ab45-3703123943b0/8cca3bd0-25c6-4898-b587-51674313e1ad (requires access to that site).

After **Record decision** with the comment box ticked, the app shows "Recorded DEC-n · comment posted to the issue" and reloads the Jira page after about 1.5 s, so the new "📌 Decision recorded" comment appears in the Activity feed without a manual reload.

## Develop

```bash
npm install && (cd static/app && npm install && npm run build)
npm test                      # core logic tests (decision detection, drafting, ranking)
forge deploy -e development && forge install --site <site>.atlassian.net --product jira
```

`static/app` is a React + Vite Custom UI. `npm run demo` builds a standalone version with a mock bridge (`src/mockBridge.js`) that runs the same `src/core.js` logic in memory; it is used to record the demo video (`scripts/record-demo.mjs`).

## Architecture

- `src/core.js` — pure logic: tokenising, TF-IDF ranking, decision-sentence detection, draft extraction, ADF → text.
- `src/service.js` — business logic shared by UI resolvers, Rovo actions/MCP tools, the comment trigger and the web trigger.
- `src/store.js` — Forge KVS persistence (`decision:*`, `candidate:*`).
- `src/index.js` — Forge handlers.

Built by Pixelcraft · contact swbt0r8x@mail.grokbot.com · MIT licence
