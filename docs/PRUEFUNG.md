# Prüfstand Version 0.1.0 (24.12.2026)

Die drei Spalten trennen, was wirklich geprüft ist. **Auf echten Android-Geräten und mit einem echten Mikrofon ist noch nichts geprüft.**

## Automatisch geprüft

| Bereich | Ergebnis |
|---|---|
| Logik (`npm test`) | Transposition, Haltebögen, Wiederholungen, Klammern, D.S./Coda, Taktlängen, Temposteigerung, Bewertung, Trainingsmodi, MusicXML, Aufnahmenabgleich |
| Festigen | Beide vorgegebenen Folgen (Ziel 72 und Start 50) exakt |
| Notenfoto | 5 nachgestellte Fotos (Tuba, Klarinette, Horn, Oboe, Klavier; schräg, Schatten, Rauschen): alle Töne, Dauern und Artikulationen richtig. Ein Foto komplett über die Oberfläche in Chrome, 55 Sekunden auf dem Prüfrechner. **Nicht erkannt: Segno, Coda, To Coda, D.S./D.C.** |
| Wiedergabe | Aufgenommener Ausgang: höchste Spitze 0,78 von 1,0, mit vollem Metronom 0,72, keine Übersteuerung. Einsätze gleichbleibend 6 ms nach dem Raster, auch über den Schleifenübergang |
| Live-Trainer in Chrome | Echte Einzeltonaufnahmen durch ein nachgebildetes Mikrofon: Klarinette, F-Tuba, Horn, Oboe, Schlagzeug. Saubere Durchläufe ganz grün; falscher, fehlender und verspäteter Ton jeweils rot mit richtigem Grund. Klarinette und Tuba auch mit hörbarem Klick im Mikrofon. Festigen und Speed laufen weiter |
| Messreihe | 10 Blasinstrumente, siehe [TOLERANZEN.md](TOLERANZEN.md) |
| Mikrofon-Testlauf | Alle 7 Aufgaben mit Klarinettentönen, Verzögerungsmessung, eigener Klang speichern |
| Offline | Frisches Profil, Server abgeschaltet, neu geladen, Stück geöffnet und abgespielt |
| Daten | Sicherung in ein zweites frisches Profil eingelesen, Aktualisierung auf eine neue Version ohne Datenverlust |
| Darstellung | Tablet hoch und quer (800×1280, 1280×800), Handy (412×915) |

## Nur mit Testdaten geprüft, nicht mit Menschen

- MIDI-Klavier: Akkordbewertung mit künstlichen MIDI-Daten, kein echtes Klavier.
- Gesang: nur Notenmodell und Bewertungslogik, keine Stimmaufnahme.
- Vibrato, Atemgeräusch, Klappen, Raumhall: nicht nachgebildet.

## Bekannte Grenzen

- Klavier über das Mikrofon: Akkorde und überlappende Töne werden nur im Einsatz geprüft und bleiben grau. Volle Bewertung über MIDI.
- Sehr kurze tiefe Töne (Tuba, Sechzehntel ab etwa Tempo 100) werden oft grau.
- YouTube: Abspielen ließ sich hier nicht prüfen, weil die Prüfumgebung YouTube nicht erreicht. Automatischer Taktabgleich ist dort nicht möglich.
- Aufnahmenabgleich: Kehrt derselbe Ton nach kurzer Pause wieder, kann die Taktgrenze bis etwa eine Sekunde abweichen.
- Während der Bewertung liegt zwischen zwei Durchläufen eine kurze Auswertungspause mit neuem Einzählen (außer im Modus Speed).

## Auf deinen Geräten zu prüfen

Siehe Kurztest in [ANLEITUNG.md](ANLEITUNG.md#kurztest).
