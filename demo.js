/* Simulierter Lauf für die Vorschau (index.html#demo): Runden auf einer 400-m-Bahn, 20-fach beschleunigt. */
{
  const SPEED = 20, t0 = Date.now(), R = 36.5, L = (400 - 2 * Math.PI * R) / 2;
  const PACES = [342, 335, 338, 326, 331, 318, 322, 329, 312, 324, 316, 305, 311, 298];
  function onTrack(s) {
    s %= 400;
    const bend = Math.PI * R;
    if (s < L) return [s, -R];
    if (s < L + bend) { const a = (s - L) / R - Math.PI / 2; return [L + R * Math.cos(a), R * Math.sin(a)]; }
    if (s < 2 * L + bend) return [L - (s - L - bend), R];
    const a = (s - 2 * L - bend) / R + Math.PI / 2;
    return [R * Math.cos(a), R * Math.sin(a)];
  }
  window.laufDemo = {
    now: () => t0 + (Date.now() - t0) * SPEED,
    watch(isRunning, onFix) {
      let s = 0, t = this.now();
      setInterval(() => {
        for (const end = this.now(); t + 1000 <= end;) {
          t += 1000;
          if (isRunning()) s += 1000 / PACES[Math.floor(s / 200) % PACES.length];
          const [x, y] = onTrack(s);
          onFix({ lat: 53.55 + y / 111195, lon: 10 + x / (111195 * Math.cos(53.55 * Math.PI / 180)), acc: 5, t });
        }
      }, 50);
    }
  };
}
