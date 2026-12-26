### Inspiration

007 The Legend of HaunGo.net is an original adventure opening: a valley at golden hour, a gold title, and three triangular tiles that belong under the word. It borrows the feeling of a classic quest, not its artwork.

### Technique

The landscape is five painted planes, from sky to foreground grass, each sliding a little further with the pointer. The title, the three tiles, the sword and the reward chest are separate layers. Each tile is the same original gold plate, turned on its own axis with CSS perspective.

After the opening, the visitor can pick up the sword. A swing leaves a short gold trail, and the blade tip is tested along its path so a fast swing still meets a tile. Touching a tile does the same thing, including from the keyboard. A tile stopped close to face-forward snaps flat. When all three are flat after a round has begun, a chest appears.

### Notes

- This piece is silent.
- With reduced motion the valley is still, the tiles do not spin, and each activation turns a tile one step.
- The opening pose is aligned, but it does not count as a solved puzzle.
- Replay restores the opening, the tiles, the sword and the chest.
- Implementation: `src/experiments/007/`. Runtime art is built by `tools/build-assets.py`.

### Credits

Artwork and direction by Brandon Haun.
