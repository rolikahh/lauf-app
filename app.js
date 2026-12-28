{
  const { Tracker, SPLIT, GAP, pace } = window.Lauf;
  const $ = id => document.getElementById(id);
  const demo = window.laufDemo, now = demo ? demo.now : Date.now;
  const KEY = 'lauf-app:lauf', RESUME_MS = 10 * 60e3, MIN_PACE_DIST = 50;
  const tracker = new Tracker();
  let running = false, startedAt = 0, stoppedAt = 0;
  let watchId = null, lastFix = 0, gpsError = '', wakeLock = null, drawn = -1, savedAt = 0;

  /* ---------- Anzeige ---------- */
  const two = n => String(n).padStart(2, '0');
  function clock(ms) {
    const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
    return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
  }
  function paceText(secPerKm) {
    const s = Math.round(secPerKm);
    return s < 6000 ? `${two(Math.floor(s / 60))}:${two(s % 60)}` : '–';
  }
  const km = (m, digits) => (Math.floor(m / 10 + 1e-6) / 100).toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits });

  /* Neuester Abschnitt oben. Balkenlänge = Tempo im Verhältnis zum schnellsten gezeigten Abschnitt. */
  function drawLanes() {
    const all = tracker.splits, last = all.slice(-10), best = Math.min(...last);
    $('lanes').innerHTML = Array.from({ length: 10 }, (_, i) => {
      const n = all.length - i;
      if (n < 1) return '<li><span></span><span></span><b></b></li>';
      const ms = all[n - 1];
      return `<li${i ? '' : ' class="new"'}><span>${km((n - 1) * SPLIT, 1)}–${km(n * SPLIT, 1)} km</span><i style="width:${(best / ms * 100).toFixed(1)}%"></i><b>${paceText(pace(ms))}</b></li>`;
    }).join('');
    drawn = all.length;
  }

  function gpsText() {
    if (demo) return ['Demo: simulierter Lauf, 20-fach', true];
    if (gpsError) return [gpsError, false];
    if (!lastFix) return ['GPS wird gesucht …', false];
    if (now() - lastFix > GAP * 1000) return ['GPS-Signal unterbrochen', false];
    return [running ? 'GPS misst' : 'GPS bereit', true];
  }

  function draw() {
    const ms = (running ? now() : stoppedAt) - startedAt;
    $('time').textContent = clock(ms);
    /* Auf den ersten Metern schwankt der Durchschnitt zu stark */
    $('pace').textContent = tracker.distance >= MIN_PACE_DIST ? paceText(ms / tracker.distance) : '--:--';
    $('dist').textContent = km(tracker.distance, 2);
    const [text, ok] = gpsText();
    if ($('gps').textContent !== text) $('gps').textContent = text;
    $('gps').classList.toggle('ok', ok);
    if (drawn !== tracker.splits.length) drawLanes();
    if (running && now() - savedAt > 3000) save();
  }

  /* „Neuer Lauf“ löscht die Ergebnisse, deshalb erst beim zweiten Tippen */
  let asked = false, askTimer = 0;
  function askNew(on) {
    clearTimeout(askTimer);
    asked = on;
    $('new').textContent = on ? 'Ergebnisse löschen? Nochmal tippen' : 'Neuer Lauf';
    if (on) askTimer = setTimeout(askNew, 4000, false);
  }
  function drawButton() {
    $('app').classList.toggle('run', running);
    $('go').textContent = running ? 'Stopp' : startedAt ? 'Weiter' : 'Start';
    $('new').hidden = running || !startedAt;
    askNew(false);
  }

  /* ---------- Lauf sichern, falls das Handy die Seite neu lädt ---------- */
  function save() {
    if (demo) return;
    savedAt = now();
    try { localStorage.setItem(KEY, JSON.stringify({ running, startedAt, stoppedAt, savedAt, tracker: tracker.save() })); } catch { /* ohne Speicher geht es auch */ }
  }
  function restore() {
    if (demo) return;
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (!s) return;
      tracker.load(s.tracker);
      startedAt = s.startedAt;
      running = tracker.running = s.running && now() - s.savedAt < RESUME_MS;
      stoppedAt = s.running ? s.savedAt : s.stoppedAt;
      if (running) keepAwake();
    } catch { /* unlesbarer Stand: leer beginnen */ }
  }

  /* ---------- GPS und Display ---------- */
  function onFix(fix) {
    if (tracker.add(fix)) { lastFix = now(); gpsError = ''; }
  }
  function watch() {
    if (demo) { if (watchId === null) { watchId = 0; demo.watch(() => running, onFix); } return; }
    if (watchId !== null) return;
    if (!navigator.geolocation) { gpsError = 'Dieses Gerät liefert kein GPS'; return; }
    watchId = navigator.geolocation.watchPosition(p => {
      const t = Math.abs(p.timestamp - Date.now()) < 5000 ? p.timestamp : Date.now();
      onFix({ lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy, t });
    }, e => {
      if (e.code !== e.PERMISSION_DENIED) return;
      gpsError = 'Standort nicht erlaubt. Bitte in den Einstellungen freigeben.';
      unwatch();
    }, { enableHighAccuracy: true, maximumAge: 0 });
  }
  function unwatch() {
    if (demo || watchId === null) return;
    navigator.geolocation.clearWatch(watchId);
    watchId = null;
  }
  async function keepAwake() {
    if (!navigator.wakeLock || wakeLock) return;
    try {
      const lock = await navigator.wakeLock.request('screen');
      if (!running) { lock.release(); return; }
      wakeLock = lock;
      lock.addEventListener('release', () => { if (wakeLock === lock) wakeLock = null; });
    } catch { /* z. B. Stromsparmodus: Display kann ausgehen */ }
  }

  /* ---------- Hochformat-Sperre ----------
     Android sperrt über das Manifest. Das iPhone kann das nicht, dort drehen wir die Ansicht zurück. */
  function lockPortrait() {
    const turned = matchMedia('(orientation:landscape) and (pointer:coarse) and (max-height:560px)').matches;
    const angle = screen.orientation ? screen.orientation.angle : window.orientation;
    const right = angle === 270 || angle === -90;
    document.documentElement.classList.toggle('turn-l', turned && !right);
    document.documentElement.classList.toggle('turn-r', turned && right);
  }
  addEventListener('resize', lockPortrait);
  addEventListener('orientationchange', lockPortrait);

  /* ---------- Neue Version ----------
     Browser halten die Seite bis zu zehn Minuten im Zwischenspeicher. Deshalb beim Öffnen am Speicher
     vorbei nachsehen und bei Bedarf neu laden, aber nie während einer Messung. */
  async function update() {
    await window.laufMusik; // eine laufende Spotify-Anmeldung nicht unterbrechen
    if (demo || running) return;
    const versionOf = html => (html.match(/name="version" content="(\w+)"/) || [])[1];
    const mine = document.querySelector('meta[name=version]').content;
    try {
      const page = location.pathname, res = await fetch(`${page}?t=${Date.now()}`, { cache: 'no-store' });
      const latest = res.ok && versionOf(await res.text());
      if (!latest || latest === mine || sessionStorage.getItem('lauf-app:update') === latest) return;
      await fetch(page, { cache: 'reload' });
      if (running) return;
      sessionStorage.setItem('lauf-app:update', latest); // höchstens ein Versuch je Version
      location.reload();
    } catch { /* offline: vorhandene Version benutzen */ }
  }

  /* ---------- Bedienung ---------- */
  $('go').addEventListener('click', () => {
    if (running) {
      running = false; stoppedAt = now();
      tracker.stop();
      if (wakeLock) wakeLock.release();
    } else {
      const t = now();
      running = true;
      if (startedAt) { startedAt += t - stoppedAt; tracker.resume(stoppedAt, t); }
      else { startedAt = t; tracker.reset(t); }
      watch(); keepAwake();
    }
    save(); drawButton(); draw();
  });
  $('new').addEventListener('click', () => {
    if (!asked) { askNew(true); return; }
    startedAt = stoppedAt = 0;
    tracker.reset(null);
    save(); drawButton(); draw();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (running) save(); else unwatch(); }
    else { watch(); if (running) keepAwake(); draw(); update(); }
  });

  lockPortrait(); restore(); drawButton(); watch(); draw(); update();
  setInterval(draw, 200);
}
