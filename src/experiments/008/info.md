### Inspiration

008 NASA borrows the feeling of the classic NASA planet insignia: a blue disc, white stars, a white orbit, a red vector, and white letters. The word is HAUNGO.net. The piece is not affiliated with NASA.

### Technique

The insignia is a flat 2D stack of named layers. From back to front: back-space, stars, the blue disc, more stars, back-ring, back-tongue-fork, HAUNGO.NET, front-tongue-fork, front-ring, stars, and front-space. The ring is split so the leading arc sits behind, and the rest stays forward with a soft shadow. The tongue splits at its fork: the thick upper prong passes behind HAUNGO.NET and in front of the back ring, and the thin lower prong crosses in front of the letters and behind the front ring. The name is the established HAUNGO.net lockup, set in white at the center of the disc with a soft shadow. A tapered white orbit loops through the name, with a rounded head at one end and a hairline tail at the other. The red vector is one closed path of smooth curves: two swept wings that meet at a sharp tip. Stars cluster inside the disc and scatter across the surrounding sky, and they glimmer on a loop. Moving a mouse, pen or finger over a star makes it flare brighter. Keyboard focus does the same, and arrow keys move between the stars in the disc.

### Notes

- This piece is silent. A GSAP timeline fades the insignia in. Replay remounts the world and runs that fade again.
- With reduced motion, the insignia appears at rest and the stars do not loop. A focused or hovered star still brightens.
- Moving the pointer, or dragging on a touch screen, swings the layers by depth on springs that run on GSAP's ticker. A click or tap pops them apart, and they bounce back. Enter on a star does the same. The two halves of the tongue move together, and so do the halves of the ring. Reduced motion turns this off.
- Pause stops the looping stars and the springs.
- Screen readers hear "HaunGo.net", then a control for the stars.
- Implementation: `src/experiments/008/`.

### Credits

Direction by Brandon Haun. The NASA insignia is a protected identifier; this laboratory homage redraws the idea with a different name.
