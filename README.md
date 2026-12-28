# Lauf-App

Einfache Lauf-App fürs Handy im Hochformat, als Web-App ohne Installation und ohne Build-Schritt.

- **Start** beginnt die Messung, der Knopf wird zu **Stopp**. Danach setzt **Weiter** den Lauf fort, die Pause zählt nicht mit. **Neuer Lauf** löscht die Ergebnisse, nach einer Rückfrage.
- Zeigt Zeit, Strecke (GPS), die Gesamtpace (ab 50 m) und die Pace in min/km für die letzten zehn 200-m-Abschnitte, der neueste oben. Je länger der Balken, desto schneller der Abschnitt.
- Musik-Knopf: spielt eine feste Spotify-Playlist direkt in der App. Braucht Spotify Premium (siehe `SPOTIFY.md`).
- Bleibt im Hochformat: auf Android über das Manifest (installierte App), sonst wird die Ansicht beim Drehen zurückgedreht.
- Alle Daten bleiben auf dem Handy.

## Grenzen

Browser liefern nur dann GPS, wenn die App sichtbar ist. Die App hält das Display deshalb während der Messung an. Wird das Handy gesperrt, läuft die Zeit weiter, und die fehlende Strecke wird danach als gerade Linie ergänzt.

## Neue Versionen

Beim Öffnen sieht die App nach, ob es eine neue Version gibt, und lädt sie selbst. Während einer Messung passiert das nie.

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html` | Aufbau und Gestaltung |
| `app.js` | Anzeige, Knopf, GPS, Display-Sperre |
| `tracker.js` | Messlogik: GPS-Glättung, Strecke, Abschnitte |
| `spotify.js` | Musik-Knopf: Anmeldung und Wiedergabe über Spotify |
| `demo.js` | simulierter Lauf, aufrufbar über `index.html#demo` |
| `version.js` | trägt die Version in `index.html` ein: vor jedem Veröffentlichen `node version.js` ausführen |
| `test/` | Tests der Messlogik: `node --test` |
