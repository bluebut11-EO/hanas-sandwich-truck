/* =========================================================
   Hana's Sandwich Truck — procedural music engine (Web Audio)
   - Songs are written as note lines (one token per eighth note):
     'C5' note, '-' hold, '.' rest, '|' bar line (ignored).
   - Layers: pad (chords) + bass + lead melody + arpeggio + counter line + drums.
   - Intensity 0..1 adds/removes layers and nudges the tempo (busy lunch rush).
   - Focus mode (a quiz is open): music ducks, filter closes, drums stop.
   - Season colours the timbre (fall e-piano, winter bells + jingle, spring flute, summer marimba).
   - Lookahead scheduler: a 25 ms timer schedules notes ~0.15 s ahead.
   ========================================================= */
(function(){
'use strict';
const NOTE_IDX = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function noteToMidi(tok){
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(tok); if (!m) return null;
  return NOTE_IDX[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (parseInt(m[3], 10) + 1) * 12;
}
function parseLine(str){
  const toks = (str || '').split(/\s+/).filter(t => t && t !== '|');
  const ev = []; let cur = null;
  toks.forEach((t, i) => {
    if (t === '-'){ if (cur) cur.len++; return; }
    cur = null; if (t === '.') return;
    const m = noteToMidi(t); if (m == null) return;
    cur = { step: i, midi: m, len: 1 }; ev.push(cur);
  });
  const byStep = {}; for (const e of ev) (byStep[e.step] = byStep[e.step] || []).push(e);
  return { ev, byStep, steps: toks.length };
}
function chordNotes(name){
  const m = /^([A-G])(#|b)?(m|dim|sus|7|maj7|m7)?$/.exec(name); if (!m) return [60, 64, 67];
  let r = NOTE_IDX[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 60;
  if (r > 66) r -= 12;
  const q = m[3] || '';
  const third = q === 'm' || q === 'dim' || q === 'm7' ? 3 : q === 'sus' ? 5 : 4;
  const fifth = q === 'dim' ? 6 : 7;
  const out = [r, r + third, r + fifth];
  if (q === '7' || q === 'm7') out.push(r + 10); if (q === 'maj7') out.push(r + 11);
  return out;
}

/* ---------------- songs ----------------
   lead/pad/bass: patch names. arp: pattern over chord tones. counter: harmony a third/sixth under the melody.
   drums: k kick, s snare, h closed hat, o open hat, c clap, p shaker, r rim, '.' rest (one char per eighth).
   busyDrums: pattern used when intensity is high. rev: reverb send. calm: true = no drums ever. */
const SONGS = {
  title: { bpm: 116, swing: .08, lead: 'epiano', pad: 'warm', bass: 'round', arp: 'up', rev: .28, echo: .16,
    chords: 'C Am F G C Am Dm G',
    mel: 'E5 . G5 E5 C5 . D5 E5 | A4 . C5 . E5 - . . | F5 . A5 F5 C5 . D5 F5 | G5 - - . D5 . B4 . | E5 . G5 E5 C5 . D5 E5 | A4 . C5 . E5 - G5 . | F5 E5 D5 C5 D5 . E5 . | C5 - - - . . . .',
    bassL: 'C3 . G2 . C3 . G2 . | A2 . E2 . A2 . E2 . | F2 . C3 . F2 . C3 . | G2 . D3 . G2 . B2 . | C3 . G2 . C3 . G2 . | A2 . E2 . A2 . E2 . | D3 . A2 . G2 . B2 . | C3 . G2 . C3 - - .',
    drums: 'k.h.s.hpk.k.s.hp', busyDrums: 'k.hhs.hhk.khs.hh' },
  morning: { bpm: 100, swing: .1, lead: 'marimba', pad: 'glass', bass: 'upright', arp: 'updown', rev: .3, echo: .2,
    chords: 'D Bm G A D Bm Em A',
    mel: 'F#5 . A5 . D6 - A5 . | B5 - F#5 . D5 - . . | G5 . B5 . D6 - B5 A5 | A5 - - - E5 - - . | F#5 . A5 . D6 - E6 . | F#6 - D6 . B5 - . . | G5 . F#5 . E5 . D5 E5 | E5 - - - C#5 . . .',
    bassL: 'D3 . A2 . D3 . A2 . | B2 . F#2 . B2 . F#2 . | G2 . D3 . G2 . D3 . | A2 . E2 . A2 . C#3 . | D3 . A2 . D3 . A2 . | B2 . F#2 . B2 . F#2 . | E2 . B2 . E3 . B2 . | A2 . E2 . A2 . C#3 .',
    drums: 'k..pr..pk.p.r..p', busyDrums: 'k.hpr.hpk.hpr.hp' },
  market: { bpm: 96, swing: .14, lead: 'pluck', pad: 'warm', bass: 'upright', arp: 'alberti', rev: .24, echo: .22,
    chords: 'G D Em C',
    mel: 'D5 . B4 . G4 . B4 D5 | A4 - F#4 . A4 . D5 . | B4 . G4 . E4 . G4 B4 | C5 - - . B4 . A4 .',
    bassL: 'G2 - - - D3 - - - | D2 - - - A2 - - - | E2 - - - B2 - - - | C3 - - - G2 - - -',
    drums: 'k..pr.p.k.p.r..p', busyDrums: 'k.hpr.hpk.hpr.hp' },
  service: { bpm: 110, swing: .1, lead: 'season', pad: 'warm', bass: 'round', arp: 'up', counter: true, rev: .24, echo: .18,
    chords: 'F Dm Bb C',
    mel: 'A5 . C6 A5 F5 . G5 A5 | D5 . F5 . A5 - . . | Bb5 . A5 G5 F5 . D5 . | E5 - G5 . C6 - . .',
    bassL: 'F2 . F3 . C3 . F3 . | D3 . D2 . A2 . D3 . | Bb2 . F3 . Bb2 . D3 . | C3 . G2 . C3 . E3 .',
    drums: 'k.h.s.hpk.k.s.hp', busyDrums: 'kxhxsxhxkxkxsxhx' },
  rush: { bpm: 134, swing: 0, lead: 'chip', pad: 'strings', bass: 'pluckbass', arp: 'up', counter: true, rev: .18, echo: .12,
    chords: 'D Bm G A',
    mel: 'F#5 A5 F#5 D5 E5 F#5 A5 . | B5 . A5 F#5 D5 . B4 . | G5 B5 G5 D5 E5 G5 B5 . | A5 - C#6 - E6 - - .',
    bassL: 'D3 D3 A2 A2 D3 D3 A2 A2 | B2 B2 F#2 F#2 B2 B2 F#2 F#2 | G2 G2 D3 D3 G2 G2 D3 D3 | A2 A2 E3 E3 A2 A2 C#3 C#3',
    drums: 'kxsxkxsx', busyDrums: 'kxsxkksx' },
  rainy: { bpm: 80, swing: .12, lead: 'bell', pad: 'glass', bass: 'round', arp: 'updown', rev: .4, echo: .32,
    chords: 'Am F C G',
    mel: 'E5 - - . C5 - D5 - | C5 - A4 - - - . . | A4 . C5 . E5 - D5 C5 | B4 - - - G4 - - -',
    bassL: 'A2 - - - E2 - - - | F2 - - - C3 - - - | C3 - - - G2 - - - | G2 - - - D3 - - -',
    drums: 'k..p..p.k.k...p.', busyDrums: 'k.pps.ppk.k.s.pp' },
  delivery: { bpm: 124, swing: .05, lead: 'chip', pad: 'warm', bass: 'pluckbass', arp: 'up', rev: .2, echo: .15,
    chords: 'C G Am F',
    mel: 'G5 . E5 . C5 . E5 G5 | B4 . D5 . G5 - . . | A5 . E5 . C5 . E5 A5 | F5 - A5 . C6 - . .',
    bassL: 'C3 C3 C3 C3 G2 G2 G2 G2 | G2 G2 G2 G2 D3 D3 D3 D3 | A2 A2 A2 A2 E3 E3 E3 E3 | F2 F2 F2 F2 C3 C3 C3 C3',
    drums: 'k.hhs.hhk.hhs.hh', busyDrums: 'k.hhs.hhk.hhs.hh' },
  think: { bpm: 84, swing: 0, lead: 'bell', pad: 'glass', bass: 'round', arp: 'slow', rev: .42, echo: .3, calm: true,
    chords: 'Cmaj7 Am7 Fmaj7 G',
    mel: 'C6 . . . G5 . . . | A5 . . . E5 . . . | F5 . . . C6 . . . | B5 . . . D6 . . .',
    bassL: 'C3 - - - - - - - | A2 - - - - - - - | F2 - - - - - - - | G2 - - - - - - -' },
  dayend: { bpm: 74, swing: .1, lead: 'epiano', pad: 'strings', bass: 'round', arp: 'slow', rev: .4, echo: .3,
    chords: 'Bb Gm Eb F',
    mel: 'D5 - - - F5 - - - | D5 - - - Bb4 - - - | G4 - - - Bb4 - Eb5 - | C5 - - - - - - -',
    bassL: 'Bb2 - - - F2 - - - | G2 - - - D3 - - - | Eb2 - - - Bb2 - - - | F2 - - - C3 - - -',
    drums: 'k.......r.......', busyDrums: 'k.......r.......' },
  shop: { bpm: 106, swing: .12, lead: 'bell', pad: 'glass', bass: 'upright', arp: 'alberti', rev: .32, echo: .26,
    chords: 'G Em C D',
    mel: 'B5 . D6 . G6 . D6 . | E6 . . B5 G5 . . . | C6 . E6 . G6 . E6 . | F#6 . . D6 A5 . . .',
    bassL: 'G2 - - - - - - - | E2 - - - - - - - | C3 - - - - - - - | D3 - - - - - - -',
    drums: '...p...h...p...h', busyDrums: 'k..p.c.hk..p.c.h' },
  story: { bpm: 88, swing: .1, lead: 'flute', pad: 'strings', bass: 'round', arp: 'slow', rev: .38, echo: .25, calm: true,
    chords: 'F C/E Dm Bb F C Bb C',
    mel: 'A5 - - G5 F5 - C5 - | E5 - - - G5 - - - | F5 - - E5 D5 - A4 - | Bb4 - - - D5 - - - | A5 - - G5 F5 - A5 - | G5 - - - E5 - C5 - | D5 - F5 - Bb5 - A5 G5 | G5 - - - - - . .',
    bassL: 'F2 - - - C3 - - - | E2 - - - C3 - - - | D2 - - - A2 - - - | Bb2 - - - F2 - - - | F2 - - - C3 - - - | C3 - - - G2 - - - | Bb2 - - - F2 - - - | C3 - - - G2 - - -' },
  fanfare: { bpm: 140, swing: 0, lead: 'brass', pad: 'strings', bass: 'round', rev: .3, echo: .15, loop: false,
    chords: 'C F G C',
    mel: 'C5 E5 G5 C6 - - G5 - | A5 - C6 - F6 - - - | G5 B5 D6 - G6 - - - | C6 - - - - - - .',
    bassL: 'C3 - - - C3 - - - | F2 - - - F2 - - - | G2 - - - G2 - - - | C3 - - - - - - .',
    drums: 'k...k.s.k...k.s.ks.sk...........' },
};
// 'C/E' style slash chords → use the chord, bass line already handles the inversion
for (const k in SONGS){
  const s = SONGS[k];
  s._mel = parseLine(s.mel); s._bass = parseLine(s.bassL);
  s._chords = s.chords.split(/\s+/).map(c => chordNotes(c.split('/')[0]));
  s.steps = Math.max(s._mel.steps, s._bass.steps, s._chords.length * 8);
}
/* Orchestral recordings of the songs above (js/bgm.js): song name -> loop length in seconds.
   A song with a file plays the file; the code version above plays until it is loaded, and if it fails. */
const BGM_FILES = {"end_win": 11.337, "end_lose": 12.669, "title": 132.4138, "morning": 153.6, "market": 120.0, "service": 104.7273, "rush": 93.1343, "rainy": 144.0, "delivery": 100.6452, "think": 137.1429, "dayend": 155.6757, "shop": 108.6792, "story": 174.5455, "fanfare": 10.2857};
const SEASON_LEAD = { fall: 'epiano', winter: 'bell', spring: 'flute', summer: 'marimba' };

const M = {
  ctx: null, out: null, bus: null, filt: null, rev: null, revSend: null, echo: null, echoSend: null, noise: null,
  cur: null, timer: null, intensity: .5, focus: false, season: 'fall', duck: 1,
  attach(ctx, dest){
    this.ctx = ctx; const c = ctx;
    // music chain: song gain → focus filter → bus → dest ; sends → reverb / echo → bus
    this.bus = c.createGain(); this.bus.gain.value = 1; this.bus.connect(dest);
    this.filt = c.createBiquadFilter(); this.filt.type = 'lowpass'; this.filt.frequency.value = 16000; this.filt.Q.value = .5; this.filt.connect(this.bus);
    this.out = c.createGain(); this.out.gain.value = 1; this.out.connect(this.filt);
    // reverb: generated stereo impulse (2.3 s, exponential tail, a touch darker at the end)
    this.rev = c.createConvolver(); this.rev.buffer = this.impulse(2.3, 2.6);
    this.revSend = c.createGain(); this.revSend.gain.value = 1; this.revSend.connect(this.rev);
    const revOut = c.createGain(); revOut.gain.value = .55; this.rev.connect(revOut); revOut.connect(this.filt);
    // dotted-eighth echo with a lowpass in the feedback loop
    this.echo = c.createDelay(1.5); this.echo.delayTime.value = .36;
    const fb = c.createGain(); fb.gain.value = .3; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
    this.echo.connect(lp); lp.connect(fb); fb.connect(this.echo);
    const echoOut = c.createGain(); echoOut.gain.value = .5; lp.connect(echoOut); echoOut.connect(this.filt);
    this.echoSend = c.createGain(); this.echoSend.gain.value = 1; this.echoSend.connect(this.echo);
    const len = c.sampleRate; const buf = c.createBuffer(1, len, c.sampleRate); const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
    this.timer = setInterval(() => this.tick(), 25);
    if (window.BGM){ BGM.init(c, this.out, BGM_FILES, 'media/music/'); BGM.prefetch(['title', 'story']); }
  },
  impulse(sec, decay){
    const c = this.ctx, n = Math.floor(c.sampleRate * sec), b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++){
      const d = b.getChannelData(ch); let lp = 0;
      for (let i = 0; i < n; i++){
        const k = i / n, white = Math.random() * 2 - 1;
        lp += (white - lp) * (0.9 - k * .75); // darker as the tail goes on
        d[i] = (i < c.sampleRate * .012 ? 0 : lp) * Math.pow(1 - k, decay);
      }
    }
    return b;
  },
  /* ---------- public controls ---------- */
  play(name, onEnd){
    if (!this.ctx) return;
    if (this.cur && this.cur.name === name && !onEnd) return;
    const c = this.ctx, now = c.currentTime;
    if (this.cur){ const old = this.cur; old.g.gain.cancelScheduledValues(now); old.g.gain.setTargetAtTime(0, now, .25); old.dead = true; setTimeout(() => { try { old.g.disconnect(); } catch(e){} }, 2500); }
    const def = SONGS[name]; if (!def){ this.cur = null; if (window.BGM) BGM.stop(); return; }
    const g = c.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(1, now + .05, .3); g.connect(this.out);
    const rs = c.createGain(); rs.gain.value = def.rev; g.connect(rs); rs.connect(this.revSend);
    const es = c.createGain(); es.gain.value = def.echo || 0; es.connect(this.echoSend);
    const cur = this.cur = { name, def, g, echo: es, step: 0, pass: 0, next: now + .1, onEnd, done: false };
    if (window.BGM && BGM.has(name)){
      BGM.play(name, { loop: def.loop !== false,
        // the recording is ready: the code version goes quiet and stops scheduling notes
        onStart: () => { if (this.cur !== cur) return; cur.done = true; const t = c.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, .25); },
        onEnd: () => { if (this.cur === cur){ this.cur = null; if (onEnd) onEnd(); } } });
    } else if (window.BGM) BGM.stop();
  },
  stop(){ if (window.BGM) BGM.stop(); if (!this.cur || !this.ctx) return; this.cur.g.gain.setTargetAtTime(0, this.ctx.currentTime, .3); this.cur.dead = true; this.cur = null; },
  setIntensity(x){ this.intensity = Math.max(0, Math.min(1, x)); },
  // s = this season; near a season change, some bars borrow the next (or last) season's lead instrument (k = 0..1)
  setSeason(s, other, k){ if (SEASON_LEAD[s]) this.season = s; this.blendTo = SEASON_LEAD[other] ? other : null; this.blendK = this.blendTo ? (k || 0) : 0; },
  setFocus(on){
    on = !!on; if (on === this.focus || !this.ctx) { this.focus = on; return; }
    this.focus = on; const t = this.ctx.currentTime;
    this.filt.frequency.cancelScheduledValues(t); this.bus.gain.cancelScheduledValues(t);
    this.filt.frequency.setTargetAtTime(on ? 1300 : 16000, t, on ? .25 : .6);
    this.bus.gain.setTargetAtTime(on ? .45 : 1, t, on ? .2 : .6);
  },
  resync(){ if (this.cur && this.ctx) this.cur.next = Math.max(this.cur.next, this.ctx.currentTime + .05); },
  /* ---------- scheduler ---------- */
  stepDur(def){ const busy = def.calm ? 0 : Math.max(0, this.intensity - .6) / .4; return 60 / (def.bpm * (1 + busy * .08)) / 2; },
  tick(){
    const c = this.ctx, t = this.cur; if (!c || !t || t.done || c.state !== 'running') return;
    if (t.next < c.currentTime - .3) t.next = c.currentTime + .05; // after a stall, don't machine-gun old notes
    let guard = 0;
    while (t.next < c.currentTime + .15 && guard++ < 16){
      const sd = this.stepDur(t.def);
      const swing = (t.step % 2 === 1) ? sd * (t.def.swing || 0) : 0;
      this.schedule(t, t.step, t.next + swing, sd);
      t.step++;
      if (t.step >= t.def.steps){
        if (t.def.loop === false){
          t.done = true; const end = t.next + sd * 2, cb = t.onEnd;
          setTimeout(() => { if (this.cur === t){ this.cur = null; if (cb) cb(); } }, Math.max(0, (end - c.currentTime) * 1000));
          break;
        }
        t.step = 0; t.pass++;
      }
      t.next += sd;
    }
  },
  schedule(t, step, when, sd){
    const d = t.def, out = t.g, I = this.focus ? 0 : (d.calm ? .2 : this.intensity), pass = t.pass;
    const bar = Math.floor(step / 8), beat = step % 8;
    const chord = d._chords[bar % d._chords.length];
    const breakdown = !d.calm && d.loop !== false && pass % 4 === 3 && bar < 2; // every 4th pass, lead rests for 2 bars
    // ---- pad (whole bar) ----
    if (beat === 0) for (const m of chord) this.pad(d.pad, mtof(m), when, sd * 8, this.focus ? .05 : .045, out);
    // ---- bass ----
    for (const e of d._bass.byStep[step % d._bass.steps] || []) this.bass(d.bass, mtof(e.midi), when, e.len * sd * .92, .2, out);
    // ---- lead melody ----
    const leadSea = this.blendK && ((bar * 7 + pass * 3) % 10) / 10 < this.blendK ? this.blendTo : this.season;
    const leadPatch = d.lead === 'season' ? SEASON_LEAD[leadSea] : d.lead;
    if (!breakdown) for (const e of d._mel.byStep[step % d._mel.steps] || []){
      const dur = e.len * sd * .95;
      this.lead(leadPatch, mtof(e.midi), when, dur, this.focus ? .07 : .1, out, t.echo);
      // counter line: a chord tone a third (or fourth) below on long notes, only when it is busy enough
      if (d.counter && I > .45 && e.len >= 2){
        const pcs = chord.map(m => m % 12), off = [-3, -4, -5].find(o => pcs.includes((e.midi + o + 120) % 12));
        if (off != null) this.lead('soft', mtof(e.midi + off), when, dur, .035, out);
      }
    }
    // ---- arpeggio ----
    if (d.arp && (I > .3 || d.calm || breakdown)){
      const notes = chord.map(m => m + 12);
      let idx = -1;
      if (d.arp === 'up') idx = beat % notes.length;
      else if (d.arp === 'updown'){ const seq = [0, 1, 2, 1, 0, 1, 2, notes.length > 3 ? 3 : 1]; idx = seq[beat]; }
      else if (d.arp === 'alberti'){ const seq = [0, 2, 1, 2, 0, 2, 1, 2]; idx = seq[beat]; }
      else if (d.arp === 'slow' && beat % 2 === 0) idx = (beat / 2) % notes.length;
      if (idx >= 0 && notes[idx] != null) this.lead('arp', mtof(notes[idx]), when, sd * (d.arp === 'slow' ? 1.8 : .9), breakdown ? .05 : .03, out, t.echo, beat % 2 ? .35 : -.35);
    }
    // ---- drums ----
    if (!d.calm && !this.focus){
      const pat = I > .75 && d.busyDrums ? d.busyDrums : d.drums;
      if (pat){
        let ch = pat[step % pat.length];
        const lastBar = bar === Math.floor((d.steps - 1) / 8);
        if (lastBar && beat >= 6 && I > .4 && d.loop !== false) ch = 's'; // little fill into the loop
        if (I < .25 && (ch === 'h' || ch === 'x' || ch === 'p' || ch === 'o')) ch = '.';
        if (ch && ch !== '.') this.drum(ch, when, out);
        if (I > .6 && beat % 2 === 1 && ch === '.') this.drum('p', when, out); // shaker fills when busy
        if (this.season === 'winter' && beat % 2 === 0 && I > .3) this.drum('j', when, out);
      }
    }
  },
  /* ---------- instruments ---------- */
  env(g, t, a, peak, dec, sus, dur, rel){
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setTargetAtTime(peak * sus, t + a, dec / 3);
    g.gain.setValueAtTime(peak * sus * .98 + 0.0001, t + Math.max(a + .01, dur));
    g.gain.setTargetAtTime(0.0001, t + Math.max(a + .01, dur), rel / 4);
  },
  osc(type, f, t, end, dest, detune = 0){ const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (detune) o.detune.setValueAtTime(detune, t); o.connect(dest); o.start(t); o.stop(end); return o; },
  pan(dest, p){ if (!p || !this.ctx.createStereoPanner) return dest; const n = this.ctx.createStereoPanner(); n.pan.value = p; n.connect(dest); return n; },
  lead(patch, f, t, dur, vol, out, echo, panv = 0){
    const c = this.ctx, g = c.createGain(); g.connect(this.pan(out, panv)); if (echo) g.connect(echo);
    const end = t + dur + 1.4;
    switch (patch){
      case 'epiano': { // 2-operator FM: warm body + bell tine
        this.env(g, t, .006, vol, .7, .45, dur, .5);
        const car = this.osc('sine', f, t, end, g);
        const mod = c.createOscillator(), mg = c.createGain(); mod.frequency.value = f; mg.gain.setValueAtTime(f * 1.6, t); mg.gain.setTargetAtTime(f * .25, t, .25); mod.connect(mg); mg.connect(car.frequency); mod.start(t); mod.stop(end);
        const tine = c.createOscillator(), tg = c.createGain(); tine.frequency.value = f * 14; tg.gain.setValueAtTime(f * .9, t); tg.gain.setTargetAtTime(0, t, .03); tine.connect(tg); tg.connect(car.frequency); tine.start(t); tine.stop(t + .3);
        break; }
      case 'marimba': {
        this.env(g, t, .003, vol * 1.2, .35, .0, Math.min(dur, .4), .25);
        this.osc('sine', f, t, end, g);
        const g2 = c.createGain(); g2.gain.setValueAtTime(vol * .5, t); g2.gain.setTargetAtTime(0.0001, t, .03); g2.connect(out); this.osc('sine', f * 4, t, t + .2, g2);
        break; }
      case 'bell': {
        this.env(g, t, .003, vol, 1.2, .15, dur, 1.1);
        this.osc('sine', f, t, end, g);
        const g2 = c.createGain(); g2.gain.value = .35; g2.connect(g); this.osc('sine', f * 2.76, t, t + .8, g2);
        const g3 = c.createGain(); g3.gain.setValueAtTime(.25, t); g3.gain.setTargetAtTime(0, t, .05); g3.connect(g); this.osc('sine', f * 5.4, t, t + .4, g3);
        break; }
      case 'flute': {
        this.env(g, t, .07, vol, .3, .8, dur, .18);
        const o = this.osc('sine', f, t, end, g); this.osc('triangle', f * 2, t, end, (() => { const h = c.createGain(); h.gain.value = .12; h.connect(g); return h; })());
        const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 5.2; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * .007, t + .25); l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(end);
        break; }
      case 'pluck': {
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 2; lp.frequency.setValueAtTime(3600, t); lp.frequency.setTargetAtTime(500, t, .09); lp.connect(g);
        this.env(g, t, .004, vol * .9, .35, .18, dur, .2);
        this.osc('sawtooth', f, t, end, lp); this.osc('triangle', f * .5, t, end, lp);
        break; }
      case 'chip': {
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; lp.connect(g);
        this.env(g, t, .01, vol * .45, .2, .7, dur, .08);
        this.osc('square', f, t, end, lp); this.osc('square', f, t, end, lp, 8);
        break; }
      case 'brass': {
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(600, t); lp.frequency.linearRampToValueAtTime(3000, t + .06); lp.frequency.setTargetAtTime(1500, t + .06, .2); lp.connect(g);
        this.env(g, t, .03, vol * .7, .3, .75, dur, .15);
        this.osc('sawtooth', f, t, end, lp, -6); this.osc('sawtooth', f, t, end, lp, 6);
        break; }
      case 'arp': {
        this.env(g, t, .004, vol, .25, .1, dur, .15);
        this.osc('triangle', f, t, end, g);
        break; }
      default: { // 'soft'
        this.env(g, t, .05, vol, .4, .6, dur, .2);
        this.osc('triangle', f, t, end, g);
      }
    }
  },
  pad(patch, f, t, dur, vol, out){
    const c = this.ctx, g = c.createGain(), end = t + dur + 1.2;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = .6;
    lp.frequency.value = this.focus ? 700 : patch === 'glass' ? 2400 : 1100; lp.connect(g); g.connect(out);
    this.env(g, t, patch === 'strings' ? .5 : .35, vol, .8, .8, dur, .8);
    if (patch === 'glass'){ this.osc('triangle', f, t, end, lp); this.osc('sine', f * 2, t, end, lp, 4); }
    else { this.osc('sawtooth', f, t, end, lp, -8); this.osc('sawtooth', f, t, end, lp, 8); if (patch === 'strings') this.osc('triangle', f / 2, t, end, lp); }
  },
  bass(patch, f, t, dur, vol, out){
    const c = this.ctx, g = c.createGain(), end = t + dur + .6; g.connect(out);
    if (patch === 'pluckbass'){
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 4; lp.frequency.setValueAtTime(1400, t); lp.frequency.setTargetAtTime(220, t, .06); lp.connect(g);
      this.env(g, t, .005, vol * .8, .2, .5, dur, .08); this.osc('sawtooth', f, t, end, lp);
    } else if (patch === 'upright'){
      this.env(g, t, .008, vol * 1.1, .3, .25, dur, .12); this.osc('sine', f, t, end, g); const h = c.createGain(); h.gain.value = .3; h.connect(g); this.osc('triangle', f * 2, t, end, h);
    } else { // round
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; lp.connect(g);
      this.env(g, t, .01, vol, .25, .7, dur, .08); this.osc('triangle', f, t, end, lp); this.osc('sine', f, t, end, lp);
    }
  },
  drum(ch, t, out){
    const c = this.ctx;
    const nz = (dur, vol, type, freq, q = .8, panv = 0) => {
      const n = c.createBufferSource(); n.buffer = this.noise; const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
      n.connect(f); f.connect(g); g.connect(this.pan(out, panv)); n.start(t, Math.random() * .5); n.stop(t + dur + .02);
    };
    if (ch === 'k' || ch === 'x'){
      const o = c.createOscillator(), g = c.createGain(); o.type = 'sine';
      o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(44, t + .12);
      g.gain.setValueAtTime(.42, t); g.gain.exponentialRampToValueAtTime(.001, t + .26);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + .28);
      nz(.012, .08, 'highpass', 3000);
    }
    if (ch === 's'){
      nz(.16, .13, 'bandpass', 1900, .7);
      const o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(200, t); o.frequency.exponentialRampToValueAtTime(140, t + .08);
      g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.001, t + .1); o.connect(g); g.connect(out); o.start(t); o.stop(t + .12);
    }
    if (ch === 'c'){ for (let i = 0; i < 3; i++){ const tt = t + i * .011; const n = c.createBufferSource(); n.buffer = this.noise; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1300; const g = c.createGain(); g.gain.setValueAtTime(.1, tt); g.gain.exponentialRampToValueAtTime(.001, tt + (i === 2 ? .12 : .02)); n.connect(f); f.connect(g); g.connect(out); n.start(tt, Math.random() * .5); n.stop(tt + .14); } }
    if (ch === 'h' || ch === 'x') nz(.035, .045, 'highpass', 7500, .8, .25);
    if (ch === 'o') nz(.2, .04, 'highpass', 7000, .8, .25);
    if (ch === 'p') nz(.05, .03, 'bandpass', 6500, 1.2, -.3);
    if (ch === 'r'){ const o = c.createOscillator(), g = c.createGain(); o.type = 'square'; o.frequency.value = 820; g.gain.setValueAtTime(.035, t); g.gain.exponentialRampToValueAtTime(.001, t + .04); o.connect(g); g.connect(out); o.start(t); o.stop(t + .05); }
    if (ch === 'j'){ // sleigh-bell jingle for winter
      for (let i = 0; i < 2; i++) nz(.08, .025, 'bandpass', 9000 + i * 1500, 3, .4);
    }
  },
};
window.HanaMusic = M;
})();
