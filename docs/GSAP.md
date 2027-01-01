# GSAP — motion and interaction

**Styleguide addendum 01 · Motion & interactive development**

GSAP is a first-class creative development tool on HaunGo.net, not a generic animation dependency. Pieces load only the plugins a piece needs; the shell keeps CSS motion tokens for shared UI.

## Platform

| Area | Use on HaunGo |
| --- | --- |
| Core | Tweens, timelines, staggers, `gsap.context`, `@gsap/react` `useGSAP` |
| Interaction | `Draggable`, elastic settle, neighbor follow (`quickTo`) |
| Scroll | `ScrollTrigger` and related plugins when a piece earns them |
| SVG / type | MorphSVG, DrawSVG, SplitText, etc. when the idea requires them |
| Easing | Built-in and custom eases; prefer named constants in piece code |

Official GSAP plugins are available on npm. Study the [GSAP docs](https://gsap.com/docs/v3/); do not install every plugin by default.

**Guiding principle:** Master the platform. Let the creative idea determine the technique.

## Motion Lab

The `/styleguide` **Motion** section hosts living GSAP specimens: adjustable parameters, replay, and copyable snippets. Pieces such as **000 Start** are the production compositions; the lab teaches the same APIs in isolation.

## Origin

Font-independent Georgia **SVG paths**: timeline-based **assembly**, a **goo** that gathers the real letter paths inside a pointer hit about 100px wide and eases from a light melt at the rim to a heavy one on the ink, and optional **fusion warp**. Letters outside the hit stay sharp vectors. The letters are not draggable. Replay remounts the stage and reruns the intro when `capabilities.intro` is true. The filter stays on while that melt eases off over a couple of seconds, then it is removed. Origin stays in the tree and off the live catalogue.
