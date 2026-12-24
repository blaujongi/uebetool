# Übetool

Deutschsprachige Übe-App für Blasinstrumente, Gesang, Schlagzeug und Klavier: Noten fotografieren, bearbeiten, anhören und mit Mikrofon oder MIDI bewertet üben. Reine Webseite (PWA), läuft nach dem ersten Laden ohne Internet, ohne Konto, ohne Server und ohne laufende Kosten.

- **Anleitung:** [docs/ANLEITUNG.md](docs/ANLEITUNG.md)
- **Bereitstellung:** [docs/BEREITSTELLUNG.md](docs/BEREITSTELLUNG.md)
- **Prüfstand:** [docs/PRUEFUNG.md](docs/PRUEFUNG.md)
- **Toleranzen:** [docs/TOLERANZEN.md](docs/TOLERANZEN.md)
- **Lizenzen:** [app/lizenzen/UEBERSICHT.txt](app/lizenzen/UEBERSICHT.txt)

## Aufbau

| Ordner | Inhalt |
|---|---|
| `app/` | Die auslieferbare Seite, kein Build-Schritt nötig |
| `app/js/core/` | Notenmodell, MusicXML, Zeitleiste, Tempo, Transposition |
| `app/js/audio/` | Klang, Wiedergabe, Mikrofonauswertung, Aufnahmenabgleich |
| `app/js/practice/` | Instrumentenprofile, Bewertung, Trainingsmodi |
| `app/js/ui/` | Ansichten |
| `app/omr/` | Notenerkennung im Browser (homr über Pyodide und ONNX Runtime) |
| `tests/`, `tools/` | Prüfungen und Hilfsprogramme |

## Entwickeln

```
npm install
npm start          # http://localhost:8080
npm test           # Logiktests
node tests/e2e/smoke.mjs 800 1280          # Rundgang im Browser
node tests/e2e/trainer.mjs klarinette klick  # Trainer mit echten Instrumententönen
node tests/e2e/flow.mjs foto.jpg           # Mikrofon-Test, Fotoimport, Sicherung, Aktualisierung
node tools/bench-detect.mjs                # Messreihe der Erkennung
```

Neue Instrumente: `app/js/practice/profiles.js`. Eigener Erkennungsdienst: `omrUrl` in `app/config.json` (nimmt ein Bild per POST an, antwortet mit JSON `{xml, symbols}`; Schlüssel gehören auf den Server, nie in diese Dateien).
