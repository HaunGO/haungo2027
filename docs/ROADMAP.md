# Roadmap — HaunGo.net
**v1.2 · Proposed sequence, no fixed calendar**

**Status (December 2026):** steps 1–3 are done. `main` is the source of truth (ADR-050). The live published catalogue is 000 Start through 008 NASA. 009 2O27 — The Sky Clock is in the lab. Preview deployment waits for authorization to push. Step 4 is next.

1. **Plan and art direction.** Review the PRD; settle the minimal shell, visual direction, route conventions, registry contract and first piece. Sketch the styleguide and signature preloader. Agree on a small implementation slice before building.
2. **Foundation.** Set up React/TS/Vite, linting, formatting and tests. Establish shared tokens/UI, accessible shell, routes, Gallery, About/Contact, styleguide, lazy piece loading, error handling and reusable scaffold. Verify preview deployment when repository and hosting details are provided.
3. **Vertical slice.** Build one excellent piece end to end, including responsive behavior, documentation, replay where relevant, cleanup, loading and performance checks. Use it to refine the contract before expanding.
4. **Initial collection.** Select and build remaining launch pieces; prioritize creative distinction over count. Add optional autoplay, variant support and the Archive of lab and published work as needed for the confirmed experience.
5. **Release review.** Check original art direction, navigation/transition polish, accessibility, all device classes and modern browsers, Lighthouse and relevant CWV. Verify Gallery, direct links, audio, replay and error recovery. Refine styleguide as a genuine portfolio specimen. Launch only when the collection is sufficiently polished.
6. **Continuous development.** Add pieces in short sessions; update PRD/backlog/decision log. Revisit award submissions, Gallery outreach and promotion when the work is ready; choices remain open.

## Working rhythm
One clear objective per session. Review existing work, plan a small change, implement only the agreed scope, verify, record meaningful decisions and update docs. Avoid premature generalization. Do not let documentation become a second project.
