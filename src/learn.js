import { Lesson, SONGS, songStrings } from './songs.js';

const BEAT = 520; // ms
const $ = (id) => document.getElementById(id);

// The "Learn a song" screen: pick a song, follow the falling dot, finish.
export class Learn {
  constructor({ engine, play, usingCamera }) {
    Object.assign(this, { engine, play, usingCamera, lesson: null, timer: 0 });
    this.doneSongs = new Set(JSON.parse(localStorage.getItem('air-strings-done') ?? '[]'));
    $('listen').onclick = () => (this.listening ? this.restart() : this.listen());
    $('restart').onclick = () => this.restart();
    $('pick').onclick = () => this.choose();
    $('again').onclick = () => this.restart();
    $('next').onclick = () => this.open(SONGS[(SONGS.indexOf(this.lesson.song) + 1) % SONGS.length]);
  }

  choose() {
    this.stop();
    this.lesson = null;
    this.engine.clear();
    $('song-list').replaceChildren(
      ...SONGS.map((song) => {
        const b = document.createElement('button');
        const name = document.createElement('span');
        name.textContent = song.title;
        const info = document.createElement('small');
        info.textContent = `${song.pitches.length} strings${this.doneSongs.has(song.title) ? ', played' : ''}`;
        b.append(name, info);
        b.onclick = () => this.open(song);
        return b;
      }),
    );
    this.#show('songs');
  }

  open(song) {
    this.lesson = new Lesson(song);
    this.restart();
  }

  restart() {
    this.stop();
    const { song } = this.lesson;
    this.lesson = new Lesson(song);
    this.engine.clear();
    for (const { a, b, midi, number } of songStrings(song)) Object.assign(this.engine.add(a, b, 0), { midi, number });
    this.note = null;
    this.noHandSince = null;
    this.#show('lesson');
    this.#cue(performance.now(), 1);
  }

  // Plays the song by itself so the player knows how it goes.
  listen() {
    this.restart();
    this.listening = true;
    $('listen').textContent = 'Stop';
    const next = () => {
      const { step } = this.lesson;
      const s = this.engine.strings.find((o) => o.midi === step.midi);
      s.pluck = { t: performance.now(), at: 0.5, strength: 0.6 };
      this.play(s, 0.6, 0.5);
      this.lesson.hit(step.midi);
      if (!this.lesson.done) this.#cue(performance.now(), step.beats * BEAT);
      this.timer = setTimeout(this.lesson.done ? () => this.restart() : next, step.beats * BEAT);
    };
    this.timer = setTimeout(next, 700);
  }

  stop() {
    clearTimeout(this.timer);
    this.listening = false;
    $('listen').textContent = 'Hear it first';
  }

  // Called for every tap. Wrong strings sound softly and change nothing.
  hit(s, strength, at) {
    if (this.listening || !this.lesson || this.lesson.done) return;
    const { step } = this.lesson;
    const right = this.lesson.hit(s.midi);
    this.play(s, right ? strength : 0.05, at);
    const now = performance.now();
    if (!right) {
      this.note = { text: `That was string ${s.number}. The dot is over string ${step.number}.`, until: now + 2500 };
      return;
    }
    this.note = null;
    if (this.lesson.done) this.#finish();
    else this.#cue(now, step.beats * BEAT);
  }

  upward() {
    if (this.listening || this.lesson?.index > 3) return;
    this.note = { text: 'Upward moves are silent. Lift above the string, then tap down.', until: performance.now() + 2500 };
  }

  // One line of help, based on what is going wrong right now.
  coach(t) {
    if (!this.lesson || this.lesson.done) return;
    const camera = this.usingCamera();
    if (camera && !this.engine.hands.length) this.noHandSince ??= t;
    else this.noHandSince = null;
    let text = 'Tap when the dot lands. No rush, it waits for you.';
    if (this.listening) text = 'Just listen and watch the dot.';
    else if (this.noHandSince !== null && t - this.noHandSince > 1200) text = 'Hold one hand up where the camera can see it.';
    else if (this.note && t < this.note.until) text = this.note.text;
    else if (this.lesson.index < 2) {
      text = camera
        ? 'Point one finger above the dot, then tap down through the string, like a piano key.'
        : 'Move the mouse down through the string under the dot. No clicking.';
    }
    if ($('coach').textContent !== text) $('coach').textContent = text;
  }

  leave() {
    this.stop();
    this.lesson = null;
    this.#show(null);
  }

  #cue(t, wait) {
    const { step, repeats, song, index } = this.lesson;
    for (const s of this.engine.strings) s.cue = s.midi === step.midi ? { since: t, wait, repeats } : null;
    $('words').replaceChildren(
      ...song.steps.flatMap((o, i) => {
        if (o.line !== step.line) return [];
        const el = document.createElement('span');
        el.className = i < index ? 'past' : i === index ? 'now' : '';
        const number = document.createElement('b');
        number.textContent = o.number;
        el.append(o.word, number);
        return [el];
      }),
    );
    $('progress').value = index / song.steps.length;
  }

  #finish() {
    const { song, mistakes } = this.lesson;
    for (const s of this.engine.strings) s.cue = null;
    this.doneSongs.add(song.title);
    localStorage.setItem('air-strings-done', JSON.stringify([...this.doneSongs]));
    $('finish-title').textContent = `You played ${song.title}`;
    $('finish-text').textContent = mistakes
      ? `${song.steps.length} notes, ${mistakes} wrong ${mistakes === 1 ? 'tap' : 'taps'}. Play it again to smooth it out.`
      : `${song.steps.length} notes and not one wrong tap.`;
    $('next').textContent = `Next: ${SONGS[(SONGS.indexOf(song) + 1) % SONGS.length].title}`;
    this.#show('finish');
  }

  #show(which) {
    for (const id of ['songs', 'lesson', 'finish']) $(id).hidden = id !== which;
    for (const id of ['listen', 'restart', 'pick']) $(id).hidden = which !== 'lesson' && !(id === 'pick' && which === 'finish');
  }
}
