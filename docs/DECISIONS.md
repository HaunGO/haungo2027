# Architectural Decision Log
**v1.0 · Initial confirmed decisions**

| ID | Decision | Rationale |
|---|---|---|
| ADR-001 | React + strict TypeScript + Vite | Lean shared shell and maintainable isolated modules |
| ADR-002 | Tailwind, CSS/SCSS, CSS Modules, custom properties; minimal tokens | Consistent shell with unrestricted experiment art direction |
| ADR-003 | GSAP preferred, optional; native and third-party techniques as justified | Creative flexibility without mandatory dependency overhead |
| ADR-004 | File registry + Markdown; static hosting; no backend unless justified | Simple content workflow and portable deployment |
| ADR-005 | Independently lazy-load only required experiments/assets | Keep the entry and navigation snappy |
| ADR-006 | Signature preloader only for meaningful loading | Necessary waits become polished without artificial delays |
| ADR-007 | GitHub + Vercel preferred; automatic preview deployments | Align with existing personal project workflow |
| ADR-008 | Responsive support for every experiment; WCAG 2.2 AA target; modern browsers | Creative work remains usable and professionally credible |
| ADR-009 | Public styleguide of real shared components | Living reference and design-system portfolio demonstration |

Record future decisions with date, context, choice, alternatives and consequences in a few lines. Mark changed decisions superseded instead of silently rewriting history. Suggested implementation details in ARCHITECTURE.md remain proposals until agreed.
