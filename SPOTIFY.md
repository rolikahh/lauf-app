# Spotify-Einbindung (vertagt am 28.12.2026)

Der Musik-Knopf ist fertig vorbereitet, aber nicht online. Er liegt nur in diesem Branch (`spotify`).

## Was er tut

- Ein Tipp auf „Musik“ spielt die Playlist direkt in der Lauf-App, ein weiterer pausiert. Das GPS läuft weiter, weil die App vorn bleibt.
- Playlist: https://open.spotify.com/playlist/2b7y80ZaZ0R658RsqpYDZH
- Ein einfacher Link zur Playlist kommt nicht infrage: Er öffnet sie nur und startet sie nicht. Roland möchte den Knopf nur mit automatischer Wiedergabe.

## Was noch fehlt: die Client-ID

Voraussetzung ist Spotify Premium (vorhanden, ein reines Handy-Premium reicht nicht).

1. https://developer.spotify.com/dashboard öffnen und mit dem normalen Spotify-Konto anmelden.
2. „Create app“, Name und Beschreibung sind frei.
3. Redirect URI, genau so, mit Schrägstrich am Ende: `https://rolikahh.github.io/lauf-app/`
4. Falls nach APIs gefragt wird: „Web API“ und „Web Playback SDK“.
5. Speichern und die Client-ID von der Übersichtsseite kopieren. Das Client Secret wird nicht gebraucht und gehört nicht in den Code.

## Einschalten

1. `main` in diesen Branch holen und Konflikte lösen.
2. Client-ID in `spotify.js` bei `CLIENT_ID` eintragen. Ohne sie bleibt der Knopf ausgeblendet.
3. `node version.js`, dann `node --test`.
4. Nach `main` übernehmen. GitHub Pages veröffentlicht von dort.
5. In der App vor dem Lauf auf „Musik“ tippen und bei Spotify anmelden. Das ist etwa alle sechs Monate wieder nötig.

## Technik

- Anmeldung: Authorization Code mit PKCE, ohne Server. Die Token liegen nur im Speicher des Browsers.
- Wiedergabe: Web Playback SDK, Start über `PUT /me/player/play` mit der Playlist als `context_uri`.
- Ersatzweg: Kann der Browser nicht selbst abspielen, steuert der Knopf über die Web API die Spotify-App auf dem Handy. Sie muss dafür kurz vorher geöffnet worden sein.

## Auf dem Handy noch zu prüfen

Bisher nur mit einem nachgestellten Spotify im Browser getestet.

- Läuft der Ton in der App vom Home-Bildschirm, vor allem auf dem iPhone?
- Kommt die Anmeldung dort sauber in die App zurück?
- Bleiben Musik und GPS über einen ganzen Lauf stabil?
- Muss das eigene Konto im Dashboard unter „User Management“ eingetragen sein?

## Außerdem in diesem Branch

Die Schrift wird mitgeliefert (`fonts/`). Auf `main` kommt sie von Google Fonts. Fehlt sie dort ohne Netz, überlappt „Gesamtpace“ mit der großen Zahl.
