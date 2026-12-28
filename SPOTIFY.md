# Spotify-Einbindung

## Was der Musik-Knopf tut

- Ein Tipp auf „Musik“ spielt die Playlist direkt in der Lauf-App, ein weiterer pausiert. Das GPS läuft weiter, weil die App vorn bleibt.
- Playlist: https://open.spotify.com/playlist/2b7y80ZaZ0R658RsqpYDZH
- Ein einfacher Link zur Playlist kommt nicht infrage: Er öffnet sie nur und startet sie nicht. Gewünscht ist automatische Wiedergabe.

## Registrierung bei Spotify

Voraussetzung ist Spotify Premium (vorhanden, ein reines Handy-Premium reicht nicht).

1. https://developer.spotify.com/dashboard öffnen und mit dem normalen Spotify-Konto anmelden.
2. „Create app“, Name und Beschreibung sind frei.
3. Redirect URI, genau so, mit Schrägstrich am Ende: `https://rolikahh.github.io/lauf-app/`
4. Falls nach APIs gefragt wird: „Web API“ und „Web Playback SDK“.
5. Speichern. Die Client-ID von der Übersichtsseite steht in `spotify.js` bei `CLIENT_ID`. Ist sie leer, bleibt der Knopf ausgeblendet. Das Client Secret wird nicht gebraucht und gehört nicht in den Code.

## Anmelden

In der App vor dem Lauf auf „Musik“ tippen und bei Spotify anmelden. Das ist etwa alle sechs Monate wieder nötig.

## Technik

- Anmeldung: Authorization Code mit PKCE, ohne Server. Die Token liegen nur im Speicher des Browsers.
- Wiedergabe: Web Playback SDK, Start über `PUT /me/player/play` mit der Playlist als `context_uri`.
- Ersatzweg: Kann der Browser nicht selbst abspielen, steuert der Knopf über die Web API die Spotify-App auf dem Handy. Sie muss dafür kurz vorher geöffnet worden sein.

## Auf dem Handy noch zu prüfen

Bisher nur mit einem nachgestellten Spotify im Browser getestet.

- Läuft der Ton in der App vom Home-Bildschirm, vor allem auf dem iPhone?
- Kommt die Anmeldung dort sauber in die App zurück?
- Bleiben Musik und GPS über einen ganzen Lauf stabil?
- Meldung „the user may not be registered“ (403): Der Besitzer der Spotify-App ist laut Spotify immer zugelassen. Sie heißt also meist, dass in der Lauf-App ein anderes Konto angemeldet ist als im Dashboard. Die App bietet dann den Kontowechsel an. Bei anderen Konten muss die E-Mail unter „User Management“ exakt stimmen.
