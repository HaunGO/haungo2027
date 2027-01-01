---
name: record-decision
description: Records a HaunGo.net architectural or creative decision in the ADR log and updates living docs. Use when a real choice is made, a previous decision is superseded, or DECISIONS.md needs a new ADR.
---

# Record a decision

Write only real decisions. Do not rewrite historical ADR wording.

## ADR format

Add the next free number to `docs/DECISIONS.md`:

```markdown
**ADR-0XX · Short title.** _Context:_ why this came up. _Choice:_ what was decided. _Alternatives:_ what was rejected. _Consequences:_ what this changes.
```

Include the date in a nearby heading when starting a new group. Mark superseded decisions instead of editing the old text.

## Living docs

Update the docs whose facts changed:

- `docs/PRD.md` for product scope and catalogue status
- `docs/ARCHITECTURE.md` for structure and contracts
- `docs/CREATIVE_DIRECTION.md` for creative rules
- `docs/ROADMAP.md` for sequence and status
- `docs/GSAP.md` when motion platform choices change
- `README.md` when scaffold steps change
- `AGENTS.md` when agent-facing vocabulary or commands change

`docs/PIECES.md` is the private backlog. Never expose it as site content.

Use the locked vocabulary in `AGENTS.md`.
