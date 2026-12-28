const test = require('node:test'), assert = require('node:assert');
const { Tracker, pace } = require('../tracker.js');

/* reproduzierbarer Zufall */
function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; }; }
function gauss(r) { return Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r()); }
/* GPS-Fehler: driftet langsam und zittert zusätzlich leicht */
function noise(seed, drift, jitter) {
  const r = rng(seed); let e = 0;
  return () => (e = .97 * e + drift * Math.sqrt(1 - .97 ** 2) * gauss(r)) + jitter * gauss(r);
}
const fix = (x, y, t, acc = 5) => ({ lat: 53.55 + y / 111195, lon: 10 + x / (111195 * Math.cos(53.55 * Math.PI / 180)), acc, t });
const T = 1e12;

test('gerader Lauf: Strecke und Pace je 200 m', () => {
  const k = new Tracker(); k.add(fix(0, 0, T)); k.reset(T);
  for (let s = 1; s <= 720; s++) k.add(fix(s * 1000 / 330, 0, T + s * 1000));
  assert.ok(Math.abs(k.distance - 720000 / 330) < 15, `${k.distance}`);
  assert.equal(k.splits.length, 10);
  for (const ms of k.splits.slice(1)) assert.ok(Math.abs(pace(ms) - 330) < 4, `${pace(ms)}`);
});

test('400-m-Runden mit GPS-Fehler: Strecke auf 4 % genau', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const nx = noise(seed, 3, .7), ny = noise(seed + 50, 3, .7), k = new Tracker(), R = 400 / (2 * Math.PI);
    k.add(fix(R, 0, T)); k.reset(T);
    for (let s = 1; s <= 1500; s++) { const a = s * 3 / R; k.add(fix(R * Math.cos(a) + nx(), R * Math.sin(a) + ny(), T + s * 1000)); }
    assert.ok(Math.abs(k.distance / 4500 - 1) < .04, `Seed ${seed}: ${k.distance}`);
  }
});

test('Stillstand zählt fast keine Strecke', () => {
  const nx = noise(7, 2, .7), ny = noise(8, 2, .7), k = new Tracker(); k.add(fix(0, 0, T)); k.reset(T);
  for (let s = 1; s <= 300; s++) k.add(fix(nx(), ny(), T + s * 1000));
  assert.ok(k.distance < 60, `${k.distance}`);
});

test('Ausreißer und ungenaue Punkte werden ignoriert', () => {
  const k = new Tracker(); k.add(fix(0, 0, T)); k.reset(T);
  for (let s = 1; s <= 100; s++) k.add(s === 50 ? fix(900, 900, T + s * 1000) : s === 60 ? fix(500, 0, T + s * 1000, 200) : fix(s * 3, 0, T + s * 1000));
  assert.ok(Math.abs(k.distance - 300) < 10, `${k.distance}`);
});

test('Signallücke wird als gerade Linie überbrückt', () => {
  const k = new Tracker(); k.add(fix(0, 0, T)); k.reset(T);
  for (let s = 1; s <= 390; s++) if (s < 100 || s > 250) k.add(fix(s * 3, 0, T + s * 1000));
  assert.ok(Math.abs(k.distance - 1170) < 15, `${k.distance}`);
  assert.equal(k.splits.length, 5);
});

test('Neustart setzt alles zurück, Bewegung ohne Messung zählt nicht', () => {
  const k = new Tracker();
  for (let s = 1; s <= 100; s++) k.add(fix(s * 3, 0, T + s * 1000));
  assert.equal(k.distance, 0);
  k.reset(T + 100000);
  for (let s = 101; s <= 200; s++) k.add(fix(s * 3, 0, T + s * 1000));
  assert.ok(Math.abs(k.distance - 300) < 10, `${k.distance}`);
  k.stop(); k.add(fix(700, 0, T + 230000));
  assert.ok(k.distance < 310);
  k.reset(T + 240000);
  assert.equal(k.distance, 0); assert.equal(k.splits.length, 0);
});

test('Weiter nach einer Pause: Zeit und Weg der Pause zählen nicht', () => {
  for (const frisch of [true, false]) {
    const k = new Tracker(); k.add(fix(0, 0, T)); k.reset(T);
    for (let s = 1; s <= 100; s++) k.add(fix(s * 3, 0, T + s * 1000));
    k.stop();
    /* 100 s Pause, dabei 80 m gegangen, mit oder ohne GPS-Empfang */
    if (frisch) for (let s = 101; s <= 200; s++) k.add(fix(300 + (s - 100) * .8, 0, T + s * 1000));
    k.resume(T + 100000, T + 200000);
    for (let s = 201; s <= 300; s++) k.add(fix(380 + (s - 200) * 3, 0, T + s * 1000));
    assert.ok(Math.abs(k.distance - 600) < 15, `${k.distance}`);
    for (const ms of k.splits) assert.ok(Math.abs(pace(ms) - 1000 / 3) < 25, `${pace(ms)}`);
    assert.ok(k.splits.length >= 2);
  }
});
