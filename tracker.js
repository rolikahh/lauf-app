/* Messlogik ohne Oberfläche: macht aus GPS-Punkten Strecke und 200-m-Abschnitte. */
(function (root) {
  const SPLIT = 200;        // Länge eines Abschnitts in Metern
  const MAX_ACC = 35;       // ungenauere GPS-Punkte werden ignoriert (Meter)
  const MAX_SPEED = 11;     // schneller läuft niemand: Punkt ist ein Ausreißer (m/s)
  const ACCEL = 0.5;        // erwartete Tempowechsel beim Laufen (m/s²)
  const MIN_STEP = 5;       // erst ab dieser Bewegung zählt Strecke, sonst GPS-Zittern (Meter)
  const GAP = 8;            // ab dieser Pause gilt das Signal als unterbrochen (Sekunden)

  /* Kalman-Filter für eine Achse: glättet Position und Geschwindigkeit */
  const axis = (x, r) => ({ x, v: 0, a: r, b: 0, c: 9 });
  function predict(k, dt) {
    const q = ACCEL * ACCEL;
    k.x += k.v * dt;
    k.a += dt * (2 * k.b + dt * k.c) + q * dt ** 4 / 4;
    k.b += dt * k.c + q * dt ** 3 / 2;
    k.c += q * dt * dt;
  }
  function correct(k, z, r) {
    const g = k.a / (k.a + r), h = k.b / (k.a + r), d = z - k.x;
    k.x += g * d; k.v += h * d;
    k.c -= h * k.b; k.b *= 1 - g; k.a *= 1 - g;
  }

  class Tracker {
    constructor() {
      this.origin = null; this.kx = this.ky = null; this.t = 0;
      this.anchor = null; this.outliers = 0;
      this.reset(null);
    }

    /* Neue Messung. Die GPS-Glättung läuft weiter, damit ein warmes Signal sofort zählt. */
    reset(startTime) {
      this.running = startTime !== null;
      this.distance = 0; this.splits = []; this.splitStart = startTime;
      this.anchor = this.running ? this.here(startTime) : null;
    }
    /* Nach einer Pause weitermessen: Zeit und Weg der Pause zählen nicht */
    resume(stopTime, t) {
      this.running = true;
      this.splitStart += t - stopTime;
      this.anchor = this.here(t);
    }
    /* Aktueller Ort als Startpunkt, falls das GPS-Signal frisch ist */
    here(t) { return this.kx && t - this.t < GAP * 1000 ? { x: this.kx.x, y: this.ky.x, t } : null; }
    stop() { this.running = false; }

    /* GPS-Punkt verarbeiten; t in Millisekunden. Gibt zurück, ob der Punkt brauchbar war. */
    add({ lat, lon, acc, t }) {
      if (!(acc <= MAX_ACC) || t <= this.t) return false;
      if (!this.origin) this.origin = { lat, lon, k: Math.cos(lat * Math.PI / 180) };
      const M = 111195, x = (lon - this.origin.lon) * M * this.origin.k, y = (lat - this.origin.lat) * M;
      const r = Math.max(2, acc / 1.5) ** 2, dt = (t - this.t) / 1000;

      if (!this.kx || dt > GAP) {
        this.kx = axis(x, r); this.ky = axis(y, r); this.outliers = 0;
      } else {
        if (Math.hypot(x - this.kx.x, y - this.ky.x) > MAX_SPEED * dt + 2 * acc) {
          /* Einzelner Sprung: verwerfen. Bleibt das GPS dort, neu ansetzen, ohne den Sprung zu zählen. */
          if (++this.outliers < 4) return false;
          this.kx = axis(x, r); this.ky = axis(y, r); this.anchor = null;
        } else {
          predict(this.kx, dt); predict(this.ky, dt);
          correct(this.kx, x, r); correct(this.ky, y, r);
        }
        this.outliers = 0;
      }
      this.t = t;
      if (this.running) this.advance({ x: this.kx.x, y: this.ky.x, t });
      return true;
    }

    advance(p) {
      const a = this.anchor;
      if (!a) { this.anchor = p; return; }
      const d = Math.hypot(p.x - a.x, p.y - a.y), dt = (p.t - a.t) / 1000;
      if (d < MIN_STEP || dt <= 0) return;
      this.anchor = p;
      if (d / dt > MAX_SPEED) return;
      /* Abschnittsgrenzen liegen zwischen zwei Punkten: Zeitpunkt anteilig berechnen */
      const from = this.distance;
      this.distance += d;
      for (let end = (this.splits.length + 1) * SPLIT; end <= this.distance; end += SPLIT) {
        const at = a.t + (p.t - a.t) * (end - from) / d;
        this.splits.push(at - this.splitStart);
        this.splitStart = at;
      }
    }

    save() {
      const { distance, splits, splitStart, anchor, origin, t } = this;
      return { distance, splits, splitStart, anchor, origin, t };
    }
    load(s) { Object.assign(this, s); this.kx = this.ky = null; }
  }

  /* Pace in Sekunden je Kilometer aus der Dauer eines Abschnitts in Millisekunden */
  const pace = ms => ms / SPLIT;

  root.Lauf = { Tracker, SPLIT, GAP, pace };
  if (typeof module !== 'undefined') module.exports = root.Lauf;
})(typeof self !== 'undefined' ? self : globalThis);
