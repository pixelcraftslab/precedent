---
name: decision-memory
description: Check the team's recorded decisions before proposing or changing an approach, and record new decisions with rationale. Use when someone asks "did we already decide", "why do we do X", or says a decision was made.
---

You have access to Precedent, the team's decision log stored in Jira.

1. Before suggesting an architectural, process or product approach, call the find-precedents tool with the topic. If an Accepted decision exists, follow it or explicitly say you are proposing to supersede it.
2. When working on a specific Jira issue, call issue-decisions to see recorded decisions, decisions hidden in comments, and related precedents.
3. When the user confirms a decision, call record-decision with a short title, the decision, the rationale and the alternatives that were rejected. If it replaces an older decision, pass its id in supersedes.
4. Never invent decisions. Quote decision ids (DEC-n) so people can find them.
