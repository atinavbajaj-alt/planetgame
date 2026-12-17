# Vihaan’s Space Odyssey

[Play Solar system game](https://atinavbajaj.com/solar-system-game/)

Open `dist/index.html` in a browser to play. No build, account, server or installation is required for local play. Use the same browser and address to keep progress.

## Playing

- Press Up to launch. Use the four arrow keys to steer. Tap or click a planet for assisted flight.
- At the gold ring, use Space to land. The game speaks a different fact on each visit. Select the fact to repeat it.
- Press Space again to plant a flag. Type the four glowing digits in order or tap them on the number pad. A mistake leaves the previous digits intact.
- Press Space after collecting the candy or Up whenever you want to take off.
- The chest at top left opens the collection. The question mark opens help. Progress saves automatically in this browser when local storage is available.
- To start over, open **?** or the treasure chest, select **Reset game**, then **Yes, reset**. This clears flags, candy and fact history for this copy of the game in the current browser.

The Sun gently pushes the ship back. The four outer planets use imaginary cloud platforms. Sizes, colors, spacing and flight times are stylized for play. The narration and sounds are local. The game uses Kokoro's synthetic Heart voice, with device speech as a fallback.

## Files

- [Spoken facts and NASA sources](FACTS.md)
- [Art direction and generation prompts](ARTWORK.md)
- Frame rendering, interaction and saving live in `dist/game.js`. Planet descriptions and speech transcripts live in `dist/data.js`.
- Fonts are distributed with their license files in `dist/fonts/`.
- Run `node verify.cjs` to check the data, speech files, treasure logic, landing progression and the solar heat effect.
