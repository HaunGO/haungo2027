### Inspiration

007 The Legend of HaunGo.net is an original adventure opening: a valley at golden hour, a gold title, and three broken crystals that belong under the word. It borrows the feeling of a classic quest, not its artwork.

### Technique

The landscape is five painted planes, from sky to foreground grass, each sliding a little further with the pointer. The title, the three crystals, the sword and the reward chest are separate layers. Each crystal is its own shard from the approved emblem, turned on its own axis with CSS perspective. The shards keep their full outlines, including the soft edges.

After the opening, the visitor can pick up the sword. A swing leaves a short gold trail, and the blade tip is tested along its path so a fast swing still meets a crystal. Touching a crystal does the same thing, including from the keyboard. A crystal stopped close to face-forward snaps flat. When all three are flat after a round has begun, a chest appears.

### Notes

- This piece is silent.
- With reduced motion the valley is still, the crystals do not spin, and each activation turns a crystal one step.
- The opening pose is aligned, but it does not count as a solved puzzle.
- Replay restores the opening, the crystals, the sword and the chest.
- Implementation: `src/experiments/007/`. The crystal shards are cut from `assets/crystal-source.png` with padding around every tip.

### Credits

Artwork and direction by Brandon Haun.
