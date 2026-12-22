// Sound mock-ups. Each sound is a list of layers; each layer is one oscillator or noise source
// through an optional filter with a volume envelope. The same recipe maps onto Web Audio nodes
// (OscillatorNode / noise buffer -> BiquadFilterNode -> GainNode) when it goes into the game.
// Layer keys: wave sine|square|saw|tri|noise, f0->f1 Hz (exp sweep), dur s, vol, at (delay s), atk (attack s),
//   filter lp|hp|bp with c0->c1 cutoff, wob (cutoff wobble Hz), crackle (0..1 random gating).
const fs = require('fs');
const SR = 44100;
const S = {
  fireball:      [{wave:'noise', filter:'lp', c0:2200, c1:400, dur:.18, vol:.30}, {wave:'sine', f0:240, f1:110, dur:.15, vol:.12}],
  fireball_hit:  [{wave:'noise', filter:'lp', c0:900, c1:100, dur:.25, vol:.35}, {wave:'sine', f0:120, f1:50, dur:.2, vol:.3}],
  flamethrower:  [{wave:'noise', filter:'lp', c0:1600, c1:900, dur:1.5, vol:.18, atk:.05, crackle:.6}, {wave:'noise', filter:'lp', c0:300, c1:300, dur:1.5, vol:.12, atk:.1}],
  meteors:       [{wave:'sine', f0:1300, f1:350, dur:.5, vol:.07, atk:.2}, {wave:'noise', filter:'lp', c0:700, c1:60, dur:.55, vol:.45, at:.5}, {wave:'sine', f0:90, f1:35, dur:.45, vol:.4, at:.5}],
  magmaarmor:    [{wave:'noise', filter:'lp', c0:400, c1:200, dur:.7, vol:.25, atk:.1},
                  ...[0,.12,.21,.35,.48].map((t,i) => ({wave:'sine', f0:150+i*40, f1:300+i*60, dur:.07, vol:.15, at:t}))],
  firestorm:     [{wave:'noise', filter:'lp', c0:900, c1:700, dur:1.2, vol:.28, atk:.3, wob:6}],
  waterjet:      [{wave:'sine', f0:300, f1:900, dur:.08, vol:.22}, {wave:'sine', f0:500, f1:1100, dur:.06, vol:.15, at:.07}],
  waterjet_hit:  [{wave:'noise', filter:'lp', c0:3000, c1:900, dur:.12, vol:.15}],
  tidalwave:     [{wave:'noise', filter:'lp', c0:300, c1:2200, dur:.9, vol:.28, atk:.4}],
  whirlpool:     [{wave:'noise', filter:'lp', c0:600, c1:500, dur:1.2, vol:.22, atk:.2, wob:4}, {wave:'sine', f0:110, f1:85, dur:1.2, vol:.08, atk:.2}],
  iceshot:       [{wave:'sine', f0:2400, f1:2300, dur:.15, vol:.12}, {wave:'sine', f0:3600, f1:3500, dur:.1, vol:.06}],
  iceshot_hit:   [{wave:'tri', f0:3000, f1:2000, dur:.05, vol:.12}, {wave:'noise', filter:'hp', c0:5000, c1:5000, dur:.08, vol:.12}],
  windblade:     [{wave:'noise', filter:'bp', c0:1500, c1:4500, dur:.15, vol:.32, atk:.03}],
  cyclone:       [{wave:'noise', filter:'bp', c0:800, c1:800, dur:1.2, vol:.25, atk:.2, wob:3}],
  hurricane:     [{wave:'noise', filter:'bp', c0:400, c1:1300, dur:.9, vol:.35, atk:.3}],
  tornado:       [{wave:'noise', filter:'bp', c0:500, c1:900, dur:1.3, vol:.28, atk:.3, wob:5}, {wave:'noise', filter:'lp', c0:120, c1:120, dur:1.3, vol:.2, atk:.3}],
  rockthrow:     [{wave:'sine', f0:180, f1:60, dur:.1, vol:.4}, {wave:'noise', filter:'lp', c0:1200, c1:200, dur:.06, vol:.2}],
  rockthrow_hit: [{wave:'noise', filter:'lp', c0:2500, c1:300, dur:.1, vol:.25}],
  spikes:        [0,.08,.16,.24].flatMap(t => [{wave:'noise', filter:'hp', c0:1500, c1:1500, dur:.05, vol:.25, at:t}, {wave:'sine', f0:200, f1:80, dur:.05, vol:.2, at:t}]),
  avalanche:     [{wave:'noise', filter:'lp', c0:160, c1:120, dur:1.2, vol:.5, atk:.1, wob:7}, {wave:'sine', f0:55, f1:45, dur:1.2, vol:.2, atk:.1}],
  earthquake:    [{wave:'noise', filter:'lp', c0:130, c1:60, dur:1.0, vol:.55}, {wave:'sine', f0:45, f1:30, dur:1.0, vol:.4}],
  lightning:     [{wave:'square', f0:1800, f1:200, dur:.08, vol:.1}, {wave:'noise', filter:'hp', c0:3000, c1:3000, dur:.25, vol:.25, crackle:.5}, {wave:'noise', filter:'lp', c0:300, c1:100, dur:.45, vol:.3, at:.05}],
  dash:          [{wave:'noise', filter:'bp', c0:600, c1:2000, dur:.15, vol:.2, atk:.02}],
  levelup:       [523, 659, 784, 1046].map((f, i) => ({wave:'tri', f0:f, f1:f, dur:.12, vol:.15, at:i*.08})),
  bolt:          [{wave:'sine', f0:620, f1:1050, dur:.1, vol:.14, atk:.01}, {wave:'noise', filter:'hp', c0:5000, c1:7000, dur:.08, vol:.05, atk:.02}],
  hit:           [{wave:'sine', f0:1320, f1:1250, dur:.09, vol:.12}, {wave:'sine', f0:1980, f1:1900, dur:.12, vol:.06, at:.02}, {wave:'noise', filter:'bp', c0:2500, c1:1500, dur:.04, vol:.12}],
  kill:          [{wave:'noise', filter:'lp', c0:1800, c1:120, dur:.22, vol:.4, crackle:.7}, {wave:'sine', f0:130, f1:38, dur:.2, vol:.45}],
  hurt:          [{wave:'saw', f0:190, f1:70, dur:.18, vol:.18}, {wave:'noise', filter:'lp', c0:1200, c1:150, dur:.2, vol:.4}],
  coin:          [{wave:'sine', f0:988, f1:988, dur:.06, vol:.12}, {wave:'sine', f0:1319, f1:1319, dur:.16, vol:.12, at:.05}],
  growl:         [{wave:'saw', f0:75, f1:48, dur:.8, vol:.3, atk:.15}, {wave:'noise', filter:'lp', c0:380, c1:160, dur:.8, vol:.4, atk:.15, wob:18}],
  wavestart:     [{wave:'tri', f0:392, f1:392, dur:.25, vol:.15}, {wave:'tri', f0:523, f1:523, dur:.35, vol:.15, at:.2}],
};
function render(layers) {
  const len = Math.ceil(SR * (Math.max(...layers.map(l => (l.at || 0) + l.dur)) + .05));
  const out = new Float32Array(len);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const l of layers) {
    const n = Math.floor(l.dur * SR), off = Math.floor((l.at || 0) * SR), atk = l.atk || .005;
    let phase = 0, x1 = 0, x2 = 0, y1 = 0, y2 = 0, gate = 1;
    for (let i = 0; i < n; i++) {
      const t = i / SR, p = t / l.dur;
      let v;
      if (l.wave === 'noise') v = rnd() * 2 - 1;
      else {
        phase += l.f0 * Math.pow(l.f1 / l.f0, p) / SR; const ph = phase % 1;
        v = l.wave === 'sine' ? Math.sin(2 * Math.PI * ph) : l.wave === 'square' ? (ph < .5 ? 1 : -1) : l.wave === 'saw' ? 2 * ph - 1 : 1 - 4 * Math.abs(ph - .5);
      }
      if (l.filter) { // RBJ biquad, same shapes as Web Audio's BiquadFilterNode
        let c = l.c0 * Math.pow(l.c1 / l.c0, p); if (l.wob) c *= 1 + .5 * Math.sin(2 * Math.PI * l.wob * t);
        const w = 2 * Math.PI * Math.min(c, SR / 2.2) / SR, q = l.filter === 'bp' ? 1.5 : .707, al = Math.sin(w) / (2 * q), cw = Math.cos(w);
        let b0, b1, b2; const a0 = 1 + al, a1 = -2 * cw, a2 = 1 - al;
        if (l.filter === 'lp') { b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = b0; } else if (l.filter === 'hp') { b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = b0; } else { b0 = al; b1 = 0; b2 = -al; }
        const y = (b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = v; y2 = y1; y1 = y; v = y;
      }
      if (l.crackle && i % 400 === 0) gate = rnd() < l.crackle ? .3 + .7 * rnd() : .15;
      const env = (t < atk ? t / atk : Math.pow(.001, (t - atk) / (l.dur - atk))) * l.vol * (l.crackle ? gate : 1);
      out[off + i] += v * env;
    }
  }
  return out;
}
function wav(file, samples) {
  const b = Buffer.alloc(44 + samples.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + samples.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((s, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s * .8)) * 32767), 44 + i * 2));
  fs.writeFileSync(file, b);
}
// Even out loudness: filtered noise loses energy, so scale each sound to a target RMS (big skills louder, hits quieter).
const LOUD = { meteors:.045, earthquake:.05, avalanche:.04, hurricane:.035, lightning:.035, tornado:.03, tidalwave:.03 };
const target = id => LOUD[id] || (id.endsWith('_hit') ? .016 : .024);
function level(id, s) {
  const rms = Math.sqrt(s.reduce((a, v) => a + v * v, 0) / s.length);
  let k = target(id) / rms; const peak = Math.max(...s.map(Math.abs)); k = Math.min(k, .95 / peak);
  GAIN[id] = +k.toFixed(2); return s.map(v => v * k);
}
const GAIN = {};
const gap = new Float32Array(SR * .7), all = [];
for (const [id, layers] of Object.entries(S)) {
  const s = level(id, render(layers)); wav(`sfx/${id}.wav`, s); all.push(s, gap);
  const peak = Math.max(...s.map(Math.abs)); if (peak > 1) console.log('CLIPS', id, peak.toFixed(2));
}
const total = new Float32Array(all.reduce((a, s) => a + s.length, 0)); let o = 0; for (const s of all) { total.set(s, o); o += s.length; }
wav('sfx/_ALL_in_order.wav', total);
fs.writeFileSync('sfx/recipes.json', JSON.stringify({ gain: GAIN, sounds: S }, null, 1));
console.log(Object.keys(S).length, 'sounds;', (total.length / SR).toFixed(1), 's total. Order:', Object.keys(S).join(', '));
