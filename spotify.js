/* Musik-Knopf: spielt eine feste Spotify-Playlist direkt in der App (Web Playback SDK, braucht Premium). */
{
  /* Client-ID der eigenen Spotify-App (developer.spotify.com/dashboard). Sie ist öffentlich, das Client-Secret
     gehört nicht hierher. Leer: kein Knopf. */
  const CLIENT_ID = '1257a728971845a9910a82aa585cc2a5';
  const PLAYLIST = 'https://open.spotify.com/playlist/2b7y80ZaZ0R658RsqpYDZH';

  const SCOPES = 'streaming user-read-email user-read-private user-read-playback-state user-modify-playback-state';
  const CONTEXT = `spotify:playlist:${PLAYLIST.match(/playlist\/(\w+)/)[1]}`;
  const KEY = 'lauf-app:spotify', KEY_LOGIN = 'lauf-app:spotify-login';
  const button = document.getElementById('music');
  const redirectUri = location.origin + location.pathname.replace(/index\.html$/, '');
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  const read = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
  const write = (key, value) => { try { value ? localStorage.setItem(key, JSON.stringify(value)) : localStorage.removeItem(key); } catch { /* ohne Speicher keine Anmeldung */ } };

  let auth = null, refreshing = null, player = null, device = null, remote = false;
  let playing = false, started = false, busy = false, note = '';

  function draw() {
    button.classList.toggle('login', !auth);
    button.classList.toggle('playing', playing);
    button.querySelector('b').textContent = playing ? 'Pause' : 'Musik';
    button.querySelector('span').textContent = note || (!auth ? 'Spotify verbinden' : device || remote ? 'Spotify' : 'verbindet …');
  }
  /* Genauer Grund in einer Zeile über den Knöpfen; ohne Text verschwindet sie */
  const info = document.getElementById('musicinfo');
  const relogin = document.getElementById('relogin');
  function explain(text, wrongAccount) { info.textContent = text || ''; info.hidden = !text; relogin.hidden = !wrongAccount; }
  const say = text => { note = text; draw(); };

  /* ---------- Anmeldung (Authorization Code mit PKCE, ohne Server) ---------- */
  const base64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const random = () => base64url(crypto.getRandomValues(new Uint8Array(48)));

  async function login(chooseAccount) {
    const verifier = random(), state = random();
    const challenge = base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
    write(KEY_LOGIN, { verifier, state });
    location.assign('https://accounts.spotify.com/authorize?' + new URLSearchParams({
      client_id: CLIENT_ID, response_type: 'code', redirect_uri: redirectUri, scope: SCOPES, state,
      code_challenge_method: 'S256', code_challenge: challenge, show_dialog: !!chooseAccount // zeigt das Konto und „Nicht du?“
    }));
  }
  async function requestToken(params) {
    const res = await fetch('https://accounts.spotify.com/api/token', { method: 'POST', body: new URLSearchParams({ client_id: CLIENT_ID, ...params }) });
    if (!res.ok) throw Object.assign(new Error('Anmeldung'), { status: res.status });
    const t = await res.json();
    auth = { access: t.access_token, refresh: t.refresh_token || auth.refresh, until: Date.now() + (t.expires_in - 60) * 1000 };
    write(KEY, auth);
  }
  /* Kommt die Seite von der Spotify-Anmeldung zurück, steht ein Code in der Adresse */
  async function finishLogin() {
    const q = new URLSearchParams(location.search);
    if (!q.has('code') && !q.has('error')) return;
    const pending = read(KEY_LOGIN);
    write(KEY_LOGIN, null);
    history.replaceState(null, '', redirectUri);
    if (q.has('error') || !pending || pending.state !== q.get('state')) { note = 'Nochmal verbinden'; return; }
    try { await requestToken({ grant_type: 'authorization_code', code: q.get('code'), redirect_uri: redirectUri, code_verifier: pending.verifier }); }
    catch { note = 'Nochmal verbinden'; }
  }
  async function token() {
    if (Date.now() < auth.until) return auth.access;
    refreshing ||= requestToken({ grant_type: 'refresh_token', refresh_token: auth.refresh }).finally(() => { refreshing = null; });
    try { await refreshing; }
    catch (e) { if (e.status === 400) logout(); throw e; }
    return auth.access;
  }
  function logout() {
    auth = null; write(KEY, null);
    if (player) player.disconnect();
    player = device = null; remote = playing = started = false;
    draw();
  }

  /* ---------- Wiedergabe ---------- */
  function loadPlayer() {
    if (window.Spotify) { createPlayer(); return; }
    window.onSpotifyWebPlaybackSDKReady = createPlayer;
    const s = document.createElement('script');
    s.src = 'https://sdk.scdn.co/spotify-player.js';
    s.onerror = () => { s.remove(); say('Kein Internet'); };
    document.head.append(s);
  }
  function createPlayer() {
    if (!auth || player) return;
    player = new window.Spotify.Player({ name: 'Lauf-App', volume: 1, getOAuthToken: cb => token().then(cb, () => {}) });
    player.addListener('ready', e => { device = e.device_id; say(''); });
    player.addListener('not_ready', () => { device = null; draw(); });
    player.addListener('player_state_changed', s => {
      playing = !!s && !s.paused;
      if (!s) started = false;
      if (playing) note = '';
      draw();
    });
    player.addListener('autoplay_failed', () => { playing = false; say('Nochmal tippen'); });
    player.addListener('account_error', e => { explain(`Spotify meldet: ${e.message}`); say('Premium nötig'); });
    player.addListener('playback_error', e => { explain(`Spotify meldet: ${e.message} [Wiedergabe]`); say('Nochmal tippen'); });
    player.addListener('authentication_error', logout);
    /* Browser kann nicht selbst abspielen: stattdessen die Spotify-App auf dem Handy steuern */
    player.addListener('initialization_error', () => { remote = true; device = null; draw(); });
    player.connect();
  }
  async function api(method, path, body) {
    const res = await fetch('https://api.spotify.com/v1/me/player' + path, {
      method, headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body)
    });
    if (!res.ok) {
      /* Meist JSON mit message und reason, bei nicht eingetragenen Konten aber reiner Text */
      const text = await res.text();
      let error = {};
      try { error = JSON.parse(text).error || {}; } catch { /* reiner Text */ }
      throw Object.assign(new Error(error.message || text.slice(0, 200) || 'ohne Begründung'), { status: res.status, reason: error.reason || '', step: `${method} ${path.split('?')[0] || '/'}` });
    }
    return res;
  }
  async function start() {
    let target = device;
    if (remote) {
      const { devices } = await (await api('GET', '/devices')).json();
      target = devices.find(d => d.type.toLowerCase() === 'smartphone' && !d.is_restricted)?.id;
      if (!target) { say('Erst Spotify öffnen'); return; }
    }
    const play = () => api('PUT', `/play?device_id=${encodeURIComponent(target)}`, { context_uri: CONTEXT });
    /* Ein frisch verbundener Player ist bei Spotify manchmal erst nach einem Moment bekannt */
    try { await play(); }
    catch (e) {
      const restricted = e.status === 403 && /restriction/i.test(e.message);
      if (e.status !== 404 && !restricted) throw e;
      /* Abgelehnt, oft weil gerade ein anderes Gerät dran ist: Wiedergabe erst hierher holen, dann neu starten */
      if (restricted) await api('PUT', '', { device_ids: [target], play: false }).catch(() => {});
      await sleep(1200);
      await play();
    }
    started = true;
    if (remote) playing = true;
  }
  /* Kurzer Hinweis auf dem Knopf, Originalmeldung von Spotify darüber */
  function fail(e) {
    if (!auth) return;
    if (!e.status) { note = 'Kein Internet'; return; }
    /* Der Besitzer der Spotify-App ist immer zugelassen. Kommt das trotzdem, ist hier ein anderes Konto angemeldet. */
    if (/registered/i.test(e.message)) {
      note = 'Falsches Konto';
      const tell = who => explain(`Spotify lässt das angemeldete Konto${who} nicht zu. Melde dich mit dem Konto an, mit dem du das Dashboard nutzt.`, true);
      tell('');
      /* Kontoname, soweit Spotify ihn trotzdem herausgibt */
      fetch('https://api.spotify.com/v1/me', { headers: { Authorization: `Bearer ${auth.access}` } })
        .then(r => r.ok ? r.json() : null)
        .then(me => { if (me && !relogin.hidden) tell(` „${me.email || me.display_name || me.id}“`); }, () => {});
      return;
    }
    if (e.reason === 'PREMIUM_REQUIRED') note = 'Premium nötig';
    else if (/scope/i.test(e.message)) { logout(); note = 'Neu verbinden'; }
    else note = e.status === 403 ? 'Abgelehnt' : 'Nochmal tippen';
    explain(`Spotify meldet: ${e.status} ${e.message}${e.reason ? ` (${e.reason})` : ''} [${e.step || 'Anmeldung'}, ${remote ? 'Spotify-App' : 'Lauf-App'}]`);
  }
  relogin.addEventListener('click', () => login(true));
  button.addEventListener('click', async () => {
    if (!auth) { login(); return; }
    if (player) player.activateElement(); // muss direkt im Tippen passieren, sonst bleibt das iPhone stumm
    if (busy) return;
    if (!device && !remote) { if (player) player.connect(); else loadPlayer(); return; }
    busy = true; explain(''); say('');
    try {
      if (remote && playing) { await api('PUT', '/pause'); playing = false; }
      else if (playing) await player.pause();
      else if (started && remote) { await api('PUT', '/play'); playing = true; }
      else if (started) await player.resume();
      else await start();
    } catch (e) { fail(e); }
    busy = false; draw();
  });

  /* app.js wartet hierauf, bevor es die Seite für eine neue Version neu lädt */
  window.laufMusik = (async () => {
    if (!CLIENT_ID || window.laufDemo) return;
    auth = read(KEY);
    await finishLogin();
    button.hidden = false; draw();
    if (auth) loadPlayer();
  })();
}
