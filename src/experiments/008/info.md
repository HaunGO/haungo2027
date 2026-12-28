### Inspiration

008 NASA borrows the feeling of the classic NASA planet insignia: a blue disc, white stars, a white orbit, a red vector, and white letters. The word is HAUNGO.net. The piece is not affiliated with NASA.

### Technique

The insignia is SVG. The name is the established HAUNGO.net lockup, set in white at the center of the disc. A tapered white orbit crosses behind the name, with a rounded head at one end and a hairline tail at the other, and it breaks just short of the letters. The red vector is one closed path of smooth curves: two swept wings that meet at a sharp tip. Stars cluster inside the disc and scatter across the surrounding sky, and they glimmer on a loop. Moving a mouse, pen or finger over a star makes it flare brighter. Keyboard focus does the same, and arrow keys move between the stars in the disc.

### Notes

- This piece is silent. A GSAP timeline fades the insignia in. Replay remounts the world and runs that fade again.
- With reduced motion, the insignia appears at rest and the stars do not loop. A focused or hovered star still brightens.
- Pause stops the looping stars.
- Screen readers hear "HaunGo.net", then a control for the stars.
- Implementation: `src/experiments/008/`.

### Credits

Direction by Brandon Haun. The NASA insignia is a protected identifier; this laboratory homage redraws the idea with a different name.
