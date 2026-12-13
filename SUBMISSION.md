# Codegeist 2026 — Devpost submission: Precedent

Deadline: Dec 22, 2026 @ 12:00pm PST (21:00 Europe/Skopje). Submitter profile/team name: **Pixelcraft** (no real name/country anywhere).

## Project name
Precedent

## Elevator pitch (tagline, ≤200 chars)
Decision memory for Jira: spots decisions buried in comments, surfaces related precedents on every issue, and gives Rovo agents and MCP clients the same memory.

## Category
Apps for Software Teams

## Bonus prizes entered
- Best Agents — Rovo/Assignable agents: `rovo:agent` (Precedent) + reusable `rovo:skill` (decision-memory) + 4 `action` modules other agents can invoke.
- Best app with Atlassian MCP: `rovo:mcp` module "Precedent decisions" exposing find-precedents, issue-decisions, record-decision, revisit-due; open-source SKILL.md in `skills/decision-memory`.

## About the project (Devpost story)

### Inspiration
Every team has had the meeting where someone asks "didn't we already decide this?" Decisions get made in Jira comment threads ("we agreed to raise the timeout to 30s because…"), then vanish. New people re-open settled debates, or worse, ship against a decision nobody remembers. Codegeist's theme is context; the most valuable context a team has is *what it already decided and why*.

### What it does
- **Jira issue panel:** shows decisions on this issue, flags decision sentences in comments that were never recorded ("Spotted in comments"), and ranks **related precedents** from other work with the matched terms. One click turns a spotted sentence into a pre-filled decision record (title, decision, rationale, alternatives, owner, tags, revisit date) and optionally posts a "📌 Decision recorded" comment. Decisions can be accepted, rejected or superseded (the old one is marked Superseded and links to its replacement).
- **Decision Log global page:** stats, plain-language search, status filters, a revisit queue for decisions whose review date has passed, an inbox of decisions captured from new comments, and clearly-labelled one-click sample data (and removal).
- **Comment trigger:** `avi:jira:commented:issue` watches new comments and queues decision candidates.
- **Rovo agent "Precedent":** "Have we already decided how to handle webhook retries?", "What decisions are hidden in this issue's comments?", "Record a decision for this issue", "Which decisions are due for revisit?"
- **Rovo skill + MCP server:** the same four actions are available as a reusable skill and as MCP tools for Rovo Studio agents and MCP-compatible clients.

### How we built it
Forge (Node.js 24 runtime), Custom UI (React + Vite) for the issue panel and global page, Forge KVS hosted storage, `@forge/api` asUser calls (asApp only in the trigger), a pure-JS core (`src/core.js`) for decision-sentence detection, deterministic draft extraction and TF-IDF ranking. No external services, no egress, no LLM costs — the "AI" layer is Rovo, which brings its own reasoning to our tools. Unit tests cover detection, drafting and ranking.

### Challenges
Making detection precise enough to be useful without an LLM (pattern families for "we agreed/decided", "Decision:", "let's go with", "going forward we'll"), extracting a clean decision and rationale from one sentence, and designing one service layer shared by UI resolvers, Rovo actions, MCP tools, triggers and a self-test web trigger.

### Accomplishments
A complete product loop — detect → capture → surface → revisit — that works in the Jira UI, through Rovo chat, and from external MCP agents, all on Atlassian-hosted infrastructure.

### What we learned
Rovo actions are a great "API for agents": one well-described action powers an agent, a skill and an MCP server at once.

### What's next
Confluence ADR page export, Teamwork Graph links from decisions to goals and teams, JQL function "issues affected by DEC-n", and Marketplace listing.

## Built with
forge, atlassian-forge, jira, rovo, rovo-agent, rovo-mcp, react, vite, javascript, node.js, forge-kvs

## How the project meets the main technology requirement (Explanation field)
Precedent is a Forge app (manifest.yml with 11 modules) that integrates with Jira (issue panel, global page, comment trigger, REST API v3 via asUser) and Rovo (rovo:agent, rovo:skill, rovo:mcp, 4 actions). All data is stored in Forge hosted storage; it runs on the Forge Node.js runtime with no external egress.

## Installation link
https://developer.atlassian.com/console/install/e97b9599-8ca6-4494-ab45-3703123943b0?signature=AYABeGljAwvW06C9XnCYDgLVK6kAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBwcxVM6oMk1oz0OGOKcNm%2FAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDOV%2FO2UJEDGjHyhzfgIBEIA79QnbMyVA2W3KJYvfwpntNrAKWs3DegkGub5yCQpyd2kVXS7UaRyR4jo1xgzLA%2FInxfoXbgsCUPqazf8AB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgFzit8dbBVstw%2Fffy%2FNaf1XAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMIYAB%2FW85yD9c7Dv1AgEQgDsnyTO1oHv%2FLVFRq5z9zCbgyvZzqVB6OWK1PhYbSmeHNPCe%2BxKIvPlOJBk0%2Bg1QeRGQDdF61%2FA4OUfcgAAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAbhy25r0MiaS8nXZC%2B5mLt8AAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAwn0%2BiRM8HTgfCrUBMCARCAO0DV0trYAaxUP9jfyU8qvPHNzfyl1hCxfb9zBNqexk6ONAHsk4xPkJCII8F1%2FlIlY6W0aLkEJDt3v0ZjAgAAAAAMAAAQAAAAAAAAAAAAAAAAALI4O3qkW9C7QTda70Z17Ib%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADLOHniulLo0bRSzSF%2B%2BjDLuUYkyMvAwo2FLTktziDGmg7GYXfW1b3xycqyTlZf1YTc2xYGloD871nFHRoltg3KQy44%3D&product=jira

## Testing instructions for judges
1. Open the installation link, choose your site and **Jira**, and approve the scopes (read:jira-work, write:jira-work, storage:app).
2. Go to **Apps → Precedent — Decision Log** (on the Pixelcraft dev site: https://pixelcraft-dev.atlassian.net/jira/apps/e97b9599-8ca6-4494-ab45-3703123943b0/8cca3bd0-25c6-4898-b587-51674313e1ad) and click **Load sample decisions** (8 clearly-labelled sample decisions; **Remove sample data** deletes them).
3. Open any issue. Add a comment such as: *"We agreed to raise the webhook timeout to 30 seconds because the partner gateway cold-starts."* Refresh the issue: open the **Precedent** panel from **View app actions → Precedent**; it lists it under *Spotted in comments*. Click **Capture as decision** → **Record decision**. The page reloads by itself after about 1.5 s and the "📌 Decision recorded" comment appears in the Activity feed.
4. Create an issue titled *"Webhooks fail when partner endpoint times out"* — the panel shows the sample decision "Retry webhooks with exponential backoff" as a related precedent.
5. Decision Log → search *"which flag system for rollouts"*: the superseded LaunchDarkly decision and its replacement appear. Open **Due for revisit**.
6. Rovo chat → choose the **Precedent** agent → ask *"Have we already decided how to handle webhook retries?"* or, on an issue, *"What decisions are hidden in this issue's comments?"*
7. MCP: in Rovo Studio, add the "Precedent decisions" MCP tools to a custom agent.

## Video (YouTube only, public, < 5 min)
Codegeist 2026 requires YouTube: "must be uploaded to and made publicly visible on YouTube". Vimeo and Youku are not mentioned.
<PASTE YouTube URL> — file: /workspace/codegeist/media/precedent-demo.mp4 (≈1:43)

## Code repository
https://github.com/pixelcraftslab/precedent (MIT)

## App ID (Developer console)
e97b9599-8ca6-4494-ab45-3703123943b0

## Contact
Pixelcraft — swbt0r8x@mail.grokbot.com
