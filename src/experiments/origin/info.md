### Story

HaunGo began as a hand-drawn mark: the letters HAUNGO built from branching twigs on a navy night sky full of stars. The name nods to _hongo_, Spanish for mushroom, and the twigs grew out of that idea.

A run of street-style variations followed: brush lettering, stencils, cracked gothic, torn-paper ransom notes, tape and ink drips. Each one asked how far the name could bend and still read as HaunGo.

Origin is where that run ended: the name set in plain Georgia Bold, tracked so tightly that the letters lean on each other, with `.net` tucked under the final O. It was the whole of haungo.net when the rebirth began, so it opens the collection as experiment 000.

### Technique

Georgia set in HTML and CSS, with GSAP (`useGSAP`, timelines, `Draggable`, `quickTo`) for assembly and drag. A −0.3em letter-spacing closes the gaps between Georgia's wide capitals, and a −0.3em top margin pulls `.net` up into the space under the O. A `clamp()` keeps the lockup in proportion from phones to wide screens, and a phone-only rule enlarges it and nudges it left to rebalance the overlap. On first load each letter eases in from a scatter; afterward every glyph, including the dot, can be pulled and releases with a soft snap. Replay restarts the assembly.

### Notes

- The tight tracking is tuned to Georgia Bold. Systems without Georgia, such as Android and most Linux desktops, fall back to another serif, and the letters overlap differently.
- With reduced motion, letters appear at rest but remain draggable; Replay still remounts the world without the scatter intro.
- Screen readers hear "HaunGo.net" rather than six capital letters spelled out.

### Credits

Design and code by Brandon Haun. Set in Georgia, designed by Matthew Carter, as installed on the visitor's system.
