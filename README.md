# Air Strings and Air Toss

Two webcam hand-tracking toys. Play them at https://lsuryatej.github.io/air-strings/ or run them yourself. There is nothing to install.

```bash
npm start
```

Then open http://localhost:5190. An internet connection is needed to load Google's hand model, three.js and the font. Camera frames are processed in the browser and never uploaded.

## Air Strings (`/`)

- **Learn a song**: pick a song, then tap down through the numbered string under the falling dot. It waits for you.
- **Free play**: pinch with both hands and pull apart to make a string. Flick a fingertip through it to play. Longer is lower, faster is louder. Pinch an end to restretch it, or close it up to remove it.

To add a song, add a line to `src/songs.js`. Each step is `syllable note beats`.

## Air Toss (`/air-toss.html`)

Pinch the paper between thumb and finger, flick up and let go to throw. Three warm-up throws teach the game your strength and your straight-ahead. **Settings** adjusts it, repeats the warm-up or turns the sound off.

A run lasts until you miss three times. Baskets score 1, or 2 for dead centre. Each basket makes the next throw a little harder, and two misses in a row bring an easy one. Balls, wallpapers and bins unlock from total baskets, hidden targets in the rooms, and challenges. Pick them under **Collection**. Best scores are kept apart for hand and mouse, because the mouse is easier.

Now and then a paper tag comes down on a thread. Throw through it to catch a power-up, such as a wider bin, a magnet or a safety net.

Three goals, listed under **Games**, open the night office. The garage, with its basketball hoop, is open from the start. The same panel has today's five throws, which are the same for everyone and change every day.

### Tuning

- `node tools/playtest.js` plays hundreds of runs with simulated players of three skill levels. The difficulty numbers are in `setUp()` and `assist` in `src/toss-game.js`.
- `/train.html` is a 2 minute training room. It only works on your own computer. It saves hand positions, never video, to `recordings/`.
- `node tools/targets.js study` (or `office`) throws at every hidden target the way recorded hands do, and shows how often each is hit and why the rest miss.
- `/aim.html` is a 4 minute aim test, also only on your own computer. It asks for throws at bins in nine places and compares two ways of reading the hand without saying which is in use. `node tools/read-aim.js` shows the saved results again.
- `node tools/read-flicks.js` shows how well the game caught the latest recording.

## Code

- `hands.js`: follows hands and detects pinches, used by Air Strings. `grip.js`: pinch, throw strength and aim for Air Toss. `tracker.js`: camera and hand model, which runs in `hand-worker.js` so slow phones keep drawing. `pace.js`: lowers the detail on devices that cannot keep up.
- `engine.js`, `music.js`, `synth.js`, `draw.js`: strings, notes, sound, visuals. `songs.js`, `learn.js`: song lessons.
- `toss-game.js`: rules and physics. `rooms.js`: furniture, hidden targets and goals (spoilers). `daily.js`: the day's throws. `papers.js`, `walls.js`, `bins.js`: things to unlock. `powers.js`: power-ups. `feats.js`: challenges. `toss-shapes.js`: ball shapes. `toss-scene.js`: 3D room. `toss-sound.js`: effects. `coach.js`: the hand that shows how to throw.
- `drills.js`, `train.js`, `flick-report.js`: training room and its analysis. `aim-plan.js`, `aim-test.js`: aim test.

`npm test` checks tuning, gestures, songs and throws.
