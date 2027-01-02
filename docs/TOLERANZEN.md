# Startwerte der Bewertung und ihre Herleitung

Gemessen mit `tools/bench-detect.mjs`: echte Einzeltonaufnahmen von zehn Blasinstrumenten, zu Tonfolgen zusammengesetzt, bei 60, 100 und 140 Vierteln pro Minute. Zusätzlich mit weichem Ansatz und Rauschen (−52 dB), die Tuba auch ohne Frequenzen unter 150 Hz, wie sie kleine Mikrofone kaum aufnehmen. Alle Töne waren sauber gespielt, jede rote Note ist also ein Fehlurteil der App.

| Größe | Messfehler der App (5 bis 95 % der Töne) | Großzügig | Normal | Streng |
|---|---|---|---|---|
| Tonhöhe | bis 13 Cent, Tuba bis 25 Cent | ±60 | ±35 | ±20 |
| Einsatz | etwa −74 bis +42 ms | ±140 ms | ±90 ms | ±55 ms |
| Dauer | 0,79- bis 1,45-fach, meist 0,88 bis 1,15 | zählt nicht | ±28 % | ±18 % |

Ergebnis mit „Normal“: 1290 grün, 18 grau, 6 fälschlich rot, 14 fälschlich als zusätzlich gezählt.

| | grün | rot | grau |
|---|---|---|---|
| Klarinette | 151 | 3 | 2 |
| F-Tuba | 219 | 2 | 13 |
| Horn | 125 | 0 | 1 |
| Oboe | 113 | 1 | 0 |

Diese Tabelle stammt von den Aufnahmen bis 0.3.0. Mit den neuen Aufnahmen und der verbesserten Erkennung in 0.3.1: 1910 grün, 17 grau, 5 fälschlich rot, 3 fälschlich als zusätzlich gezählt.

Folgerungen:

- **Normal** liegt über dem Messfehler, damit saubere Töne nicht rot werden. **Streng** liegt teilweise darunter: Bei langsam ansprechenden Tönen und tiefer Tuba sind damit einzelne Fehlurteile möglich.
- **Tiefe, kurze Töne:** Für F1 braucht die Messung etwa sechs Schwingungen, rund 0,14 Sekunden. Kürzere tiefe Töne werden grau statt rot.
- **Weiche Ansätze** erscheinen früher oder später als beabsichtigt, daher der weite Bereich beim Einsatz.
- **Pausen und Haltebögen:** Haltebögen sind ein Einsatz. „Zu lang“ gilt nur, wenn danach eine Pause steht, weil sich Töne sonst berühren.
- **Artikulation** verschiebt die erwartete Dauer, zum Beispiel Staccato 20 bis 75 % des Notenwerts, gebunden bis 100 %. Die Toleranz kommt oben und unten dazu.
- **Sehr schnelle Folgen:** Einsatztoleranz auf Wunsch als Anteil des Schlags einstellbar.

Die Werte stammen nicht von Menschen am Mikrofon. Raum, Gerät und Spielweise können andere Werte verlangen, deshalb gibt es den Mikrofon-Testlauf und den Praxistest.

Nötige Trefferquote für einen geschafften Durchlauf (seit 0.3.0): Leicht 70 %, Mittel 80 %, Schwer 90 %. Mindestens 60 % der Töne müssen sicher erkannt sein, sonst zählt der Durchlauf weder als Erfolg noch als Fehlschlag.

Eingangsschwelle (seit 0.3.0): 10 dB über dem gemessenen Raumgeräusch, begrenzt auf −72 bis −34 dB. Vorher galt fest −48 dB, zu hoch für leise Tablet-Mikrofone.
- **Voreingestellt ist seit 0.72.0 „Leicht“** (Großzügig). Anlass: erster Versuch am Tablet, bei dem ordentlich Gespieltes überwiegend rot war. Hauptursache war der eigene Klick im Mikrofon, siehe `tests/e2e/klickohr.mjs`.
