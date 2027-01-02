# Prüfstand Version 0.75.0 (02.01.2027)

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
| Metronom | Klickabstände auf der Audiouhr bei 80, Triolen und Taktfolge 4/4 3/8 2/4 bei 240 genau (unter 1 ms). Blitz, Vibrationsbefehl und Laufbalken werden ausgelöst |
| Stimmgerät | Oboentöne mit 0, +25, −18 und +8 Cent sowie Gitarre und Ukulele auf 1 bis 2 Cent richtig angezeigt |
| Fehler finden | F-Tuba mit künstlich 20 Cent zu tiefem 2. Ventil: Ursache erkannt. Saubere Messreihen für Tuba, Horn, Trompete, Posaune und Tenorhorn ohne Fehlalarm |
| Übeabschnitte | Abschnitt mit Tempo gespeichert, Stück heruntergeladen, gelöscht und wieder eingelesen: alles erhalten |
| Offline | Frisches Profil, Server abgeschaltet, neu geladen: Stück abgespielt, Metronom gestartet, alle 11 Klänge des Stimmgeräts gespielt |
| Daten | Sicherung in ein zweites frisches Profil eingelesen, Aktualisierung auf eine neue Version ohne Datenverlust |
| Darstellung | Tablet hoch und quer (800×1280, 1280×800), Handy (412×915) |

## Nur mit Testdaten geprüft, nicht mit Menschen

- MIDI-Klavier: Akkordbewertung mit künstlichen MIDI-Daten, kein echtes Klavier.
- Gesang: nur Notenmodell und Bewertungslogik, keine Stimmaufnahme.
- Vibrato, Atemgeräusch, Klappen, Raumhall: nicht nachgebildet.

## Bekannte Grenzen

- Fehler finden: Die Zugwege sind aus der Rohrlänge berechnet, nicht an deinem Instrument gemessen. Griffe werden aus dem Ton geschlossen, Ersatzgriffe erkennt das Übetool nicht. Beim Horn gilt die Annahme F-Seite bis c′, B-Seite ab cis′ (klingend).
- Kameralicht: hängt vom Gerät ab, auf Samsung-Geräten gibt es Berichte, dass Chrome es nicht freigibt. Vibration geht nur mit Vibrationsmotor. Beides ist noch auf keinem echten Gerät geprüft.
- Klavier über das Mikrofon: Akkorde und überlappende Töne werden nur im Einsatz geprüft und bleiben grau. Volle Bewertung über MIDI.
- Sehr kurze tiefe Töne (Tuba, Sechzehntel ab etwa Tempo 100) werden oft grau.
- YouTube: Abspielen ließ sich hier nicht prüfen, weil die Prüfumgebung YouTube nicht erreicht. Automatischer Taktabgleich ist dort nicht möglich.
- Aufnahmenabgleich: Kehrt derselbe Ton nach kurzer Pause wieder, kann die Taktgrenze bis etwa eine Sekunde abweichen.
- Während der Bewertung liegt zwischen zwei Durchläufen eine kurze Auswertungspause mit neuem Einzählen (außer im Modus Speed).

## Auf deinen Geräten zu prüfen

Siehe Kurztest in [ANLEITUNG.md](ANLEITUNG.md#kurztest).

## Neu in 0.75.0

- **Lupe**: Stelle mitten im Takt in Schleife, gleiches Tempo oder schneller werdend, mit oder ohne Zwischentakt, auch aus laufendem Spiel. Test in fünf Bildschirmgrößen und beiden Modi: `tests/e2e/lupe.mjs` (Griffe mit Fingerbewegung, lückenlose Schleife, Rückkehr zum angehaltenen Üben im selben Takt und Tempo).
- **Start** und **Ziel** am Zeitbalken, beim Spielen und in der Pause änderbar.
- „Endtempo“ heißt überall **Zieltempo**.
- Behoben: **Gleiches Tempo** ohne Prüfung brach bei Chorsätzen ab. Test: `tests/e2e/chorgleich.mjs`.

## Neu in 0.74.0

- Einfache Übeseite nach bestätigtem Entwurf: Übeart, Tempo, großer Start, Rest hinter **Mehr einstellen** (Experte: vier Felder). Beim Spielen nur Noten, Tempo, Verlauf, **Pause**, **Stopp**.
- **Pause** und **Weiter** nach einem Takt Vorzählen, **Zeitbalken** bei **Schneller werden**. Test in vier Bildschirmgrößen und beiden Modi: `tests/e2e/pause.mjs` (gleicher Takt, gleiches Tempo, gleiche Zeit, Durchläufe zählen richtig).
- Mit eingeschalteter Prüfung gibt es noch keine Pause.

## Neu in 0.72.0

- **Melodie**, **Nur Rhythmus**, **Nur Metronom** stehen bei **Anhören und mitspielen** immer da. Die Zeile darunter beginnt mit „Es erklingt:“.
- Über den Noten steht „Schwerpunkt: …“. Der Schwerpunkt verändert den Klang nicht, `tests/e2e/erklingt.mjs` prüft das.
- **Nur Rhythmus** erklingt mit dem Instrument auf einem Ton. Vorher war es ein Holzklang, der dem Klick in den Pausen glich.
- **Prüfung aus** ist voreingestellt, auch bei vorhandenen Stücken. Das Übetool spielt die Melodie mit. Schalter und Leicht/Mittel/Schwer stehen unter **Start** und im Ergebnis.
- Ohne Kopfhörer wertete das Übetool seinen eigenen Klick als gespielte Töne (f‴ und as‴ bei der Klarinette in B), wenn die Verzögerung des Geräts größer war als angenommen. Es liest sie jetzt beim Vorzählen am Klick ab, sonst aus dem Spiel. Test mit nachgebildetem Lautsprecher: `tests/e2e/klickohr.mjs`.
- Tempo und Übeart gelten an der nächsten Übestelle weiter, im Tempofenster gibt es einen Schieberegler: `tests/e2e/weiter.mjs`.
- Worte zu einer Note stehen bei dieser Note, nicht in der nächsten Zeile.
- Meldungen stehen im Stück unter Titel, Reitern und Taktwahl.

## Neu in 0.71.0

- Anfangstempo, Endtempo, Zeit und Sprünge sind deutliche Eingabefelder, im Metronom und beim Üben eines Stücks. Beim Üben steht die Zeit jetzt immer dabei.
- Liegt das Endtempo unter dem Anfangstempo, steht das in Rot da, **Tauschen** berichtigt es.
- **Startseite** steht ganz oben im Menü ☰. Test: `tests/e2e/tempofelder.mjs`, fünf Größen, beide Modi.

## Neu in 0.69.1

- Fenster „Noten aus Foto oder PDF“ passt wieder ohne Scrollen auf Tablet quer und Handy, „Nächste Seite“ ist nicht mehr angeschnitten.
- Neun ältere Bedientests an die heutige Oberfläche angepasst; alle zehn zuvor scheiternden laufen durch.

## Neu in 0.69.0

- Klangvergleich über den ganzen Tonumfang: im Expertenmodus sechs Töne als Vorgabe (f, c′, a′, f″, c‴, f‴; Klarinette so notiert, andere Instrumente über ihren eigenen Umfang), im einfachen Modus wie bisher wenige. Je Modus getrennt anpassbar, bis acht Töne, mit Knopf zurück zur Vorgabe (`tests/e2e/klang-toene.mjs`, `tests/unit/klang-toene.test.mjs`, Tablet hoch und quer, Handy).
- Alle sechs Klarinettentöne über das nachgebildete Mikrofon gemessen. Vergleiche, Ranglisten und selbst gewählte Töne aus älteren Versionen bleiben erhalten.
- Vergleichsansicht passt auf dem Tablet quer wieder ohne Scrollen.
- **Nicht geprüft:** echte Instrumente und echtes Mikrofon. Die sechs Töne der übrigen Instrumente sind Vorschläge der App innerhalb des hinterlegten Umfangs.

## Neu in 0.68.0

- **Mitspielen und prüfen** in beiden Modi und bei jeder Übeart: ein Durchlauf, danach Farben, Pfeile und Worte an den Noten und eine Zusammenfassung darüber. Geprüft mit `tests/e2e/pruefen.mjs` (Tablet quer und hochkant, Handy hochkant und quer) mit nachgebildetem Mikrofon: falscher, verspäteter, fehlender und leicht zu hoher Ton werden richtig benannt, ein sauberer Durchlauf ist ganz grün, Stille, Lautsprecher im Mikrofon und Geräteverzögerung werden erkannt.
- Farben und Pfeile bleiben nach dem Ende und beim Ändern der Notengröße stehen.
- **Nicht geprüft:** echtes Mikrofon, echtes Instrument.

## Neu in 0.66.0

- „In Stufen schneller“ ist überall entfernt. Früher so gespeicherte Metronom-Einstellungen, Stücke und Abschnitte werden „Gleichmäßig schneller“, Anfangs- und Zieltempo bleiben (geprüft).
- Startseite im einfachen Modus: „Einspielen“ und „Aufnehmen“ als eigene Felder. Aufnehmen mit nachgebildetem Mikrofon geprüft, auch das Verlassen während der Aufnahme.

## Neu in 0.65.0 (einfacher Modus)

- Leiste mit Stimmen und Metronom. Metronom: Tempo weiter genau einstellbar, die vier Übearten sofort da, „Im Takt tippen“ und „Vollbild“ beschriftet, der Rest hinter „Mehr einstellen“.
- Kammerton fest, „Bearbeiten“ und Löschen nur im Expertenmodus. „Für Erwachsene“ mit Rechenfrage, wahlweise auch vor dem Wechsel zu „Experte“.
- Geprüft mit `tests/e2e/einfachmodus.mjs` in 975×1390, 384×763, 360×640 und 763×336. Mit einem Kind ist es nicht erprobt.

## Neu in 0.64.0 (Üben im Stück)

- Übearten heißen „Schritt für Schritt“, „Anhören und mitspielen“, „Gleiches Tempo“, „Schneller werden“ und „Sprünge +20 −15“. „Gleiches Tempo“ ist neu: im Testbrowser mit und ohne Mikrofon, das Tempo bleibt.
- Eintragungen aus „Noten“ sind beim Üben sichtbar, „Zeichnen“ geht auch dort. Mit nachgebildetem Strich geprüft, mit einem echten Stift nicht.
- Zurück-Pfeil führt zum Ausgangspunkt (Heute, Fortschritt, Start geprüft).
- Vor dem Start eine Zeile „Einstellungen“, beim Spielen nur Regler, die sofort wirken. Meldungen stehen oben.
- Abschnitte nach Buchstaben oder Nummern wählen, fehlende Zeichen selbst eintragen.
- Geprüft mit `tests/e2e/uebearten.mjs` in 975×1390 (Experte) und 384×763 (Einfach). Gespeicherte Stücke, Aufnahmen und Einstellungen blieben beim Update von 0.3.2 und 0.63.0 unverändert.

## Neu in 0.63.0

- „Aufräumen“ in der Stückeliste findet doppelte Fassungen und einzelne Fotos, die schon im ganzen Stück stecken. Verglichen werden die Noten, nicht nur die Taktzahlen. Übeabschnitte und Projekte ziehen mit um, das Überzählige kommt ins Archiv, alles mit Rückgängig (`tests/unit/aufraeumen.test.mjs`, `tests/e2e/aufraeumen.mjs`, vier Größen). Stiftnotizen und Aufnahmen bleiben beim archivierten Foto.
- Projektseite zeigt jedes Werk einmal, Teile zum Aufklappen. „Stücke hinzufügen“ mit mehreren auf einmal, ohne Archiviertes und schon Enthaltenes.
- „Projekte und Auftritte“ ist eingeklappt, Hinweise in der Liste sind ruhiger, „Zählung prüfen“ steht am Stück mit mehreren Fotos.

## Neu in 0.62.0

- ⋯ am Übeabschnitt öffnet direkt alle Angaben: Takte, Satz, Tempo mit − und +, Zieltempo, Übeschwerpunkt. Änderungen sind sofort gespeichert, mit Rückgängig. Seltenes unter „Weiteres“ (`tests/e2e/satz.mjs`, vier Größen).
- Satz zuordnen: „+ Satz“ in der Liste, Auswahlfeld im Fenster, Spalte in der Tabelle, „Neuer Satz“. Ein Vorschlag erscheint nur, wenn er eindeutig ist (`tests/unit/saetze.test.mjs`).
- „Name des Stücks ändern“ steht nur noch beim Stück, nicht mehr beim Abschnitt.

## Neu in 0.61.0

- Abschnitte stehen immer bei ihrem eigenen Satz, auch wenn das ganze Stück einen Untertitel hat oder einem Satz zugeordnet ist (`tests/unit/saetze.test.mjs`).
- „Taktzahlen wie gedruckt“ liest die Zeilenzahlen selbst von den gespeicherten Fotos, ohne die Noten neu zu erkennen, und zeigt nur abweichende Stellen (`tests/e2e/zahlen.mjs`, drei Größen, selbst gezeichnete Seiten). An fünf echten Seiten geprüft: 44 von 48 Zeilenzahlen gelesen, die Zählung danach wie gedruckt.
- Mehrere Sätze mit durchlaufender Zählung: Es zählt Zeile für Zeile, nicht mehr vom Schluss rückwärts. Zu lang gelesene Mehrtaktpausen verschieben die Zeilen danach nicht mehr (`tests/unit/zeilenzahlen.test.mjs`).
- Gleiche Taktzahlen mit verschiedenen Noten heißen nicht mehr „doppelt“.
- Offen: Eine falsch gelesene Länge einer Mehrtaktpause bleibt beim Abspielen falsch lang. Ihre überzähligen Takte tragen Zahlen, die danach noch einmal vorkommen.

## Neu in 0.60.0

- Stückeliste nach Sätzen: Übeabschnitte aus dem ganzen Stück und einzelne Fotos mit derselben Satznummer stehen in einer aufklappbaren Zeile. Nur die Anordnung, nichts wird zusammengeführt (`tests/unit/saetze.test.mjs`, `tests/e2e/saetze.mjs`, vier Größen).
- Knöpfe unter jedem Stück in „Hinzufügen“, doppelte Takte als aufklappbare Zeile.
- Gedruckte Taktzahlen nach „tacet“ oder langen Pausen werden übernommen, wenn die Zahlen danach zueinander passen. An einer echten Seite geprüft: alle neun Zeilenzahlen richtig.
- Mehrere gedruckte Zahlen auf einmal eintragen, jede gilt ab ihrer Stelle. Liegt ein Übeabschnitt in berichtigten Takten, wird gefragt, ob er bei den Noten oder bei den Zahlen bleibt (`tests/unit/anker.test.mjs`).
- Offen: Die Länge von Mehrtaktpausen wird teils zu kurz gelesen; die Zählung stimmt danach trotzdem, sobald die nächste gedruckte Zahl gelesen oder eingetragen ist.

## Neu in 0.59.0

- Tabelle aller Übeabschnitte: mehrere Bereiche in einem Zug, je Zeile Takte oder Abschnittszeichen, Tempo, Übeschwerpunkt. Nachfrage bei mehrfachen Taktzahlen, Rückgängig (`tests/e2e/tabelle.mjs`, vier Bildschirmgrößen).
- Beim Üben öffnet „Ändern“ neben den Takten ein Fenster mit allen Angaben: Takte oder Abschnittszeichen, Übeschwerpunkt, Tempo, Zieltempo, Name, Projekt, Archiv. Tempo beim Üben und im Abschnitt bleiben gleich; weichen alte Stände ab, lässt sich das Übetempo übernehmen (`tests/e2e/aendern.mjs`, vier Größen).
- Wiederholungsstriche am Hals (Achtel, Sechzehntel, Zweiunddreißigstel, auch punktiert): Notenbild, Klang, Bewertung als einzelne Töne, MusicXML, Ausschreiben, Zusammenfassen, Ansage (`tests/unit/rep.test.mjs`, `tests/e2e/wiederholung.mjs`). Die Fotoerkennung liest diese Striche nicht, sie werden von Hand gesetzt.
- Scheinbar doppelte Takte mit verschiedenen Noten: Hinweis auf die Zählung statt auf das Löschen einer Fassung.

## Neu in 0.58.0

- Übeschwerpunkt direkt beim Üben, Auswahl zum Antippen, eigene zuletzt benutzte vorn. Gilt sofort.
- Tempo mit Notenwert direkt am Abschnitt, „Abschnitt bearbeiten“ mit Takten, Schwerpunkt, Tempo, Zieltempo, Name. Mit Rückgängig.
- Diktat: Takte, Zählzeiten, Schwerpunkt und Tempo in einem Satz. Mikrofon auch beim Üben und an den übrigen Textfeldern.
- Abschnittszeichen statt Taktzahlen; Nachfrage bei mehrfachen Taktzahlen.
- „Eintippen“ in der Ansicht „Noten“.
- Lücken in der Taktzählung werden erklärt und rückwärts berichtigt, mit Bild der Zeile.
- Prüfhinweise ignorieren; gezählt wird, was in Übeabschnitten liegt.
- Geprüft mit `tests/e2e/fokus.mjs` in vier Bildschirmgrößen. Das Diktat ist nur mit einer nachgestellten Spracherkennung geprüft, nicht mit echter Stimme.

## Neu in 0.57.0

- Ansicht „Noten“: „Takte auswählen“ und „Zeichnen“ getrennt und sichtbar, der Stift kreist ohne Werkzeug ein (nachgestellter Stift, `tests/e2e/auswaehlen.mjs`, vier Bildschirmgrößen). Vorhandene Zeichnungen bleiben.
- Untere Leiste: Die App richtet sich nach der kleinsten gemeldeten Bildschirmhöhe. Nur nachgestellt, der Fehler selbst ließ sich im Testbrowser nicht auslösen.

## Neu in 0.56.0

- Übeabschnitt: Anfang und Ende ändern (Griffe, Antippen, mitten im Takt), beim Speichern erweitern statt neu anlegen, zusammenführen, jeweils mit Rückgängig. Tempo, Hinweis und Kennung bleiben (`tests/e2e/projekt.mjs`, `tests/unit/bereich.test.mjs`, vier Bildschirmgrößen).
- Projekte und Auftritte: zuordnen, Datum, Filter, Archiv samt Stücken. Die Daten der Konzertprogramme werden weiterverwendet.
- Menü ⋯ gruppiert. „Keine Angabe“ statt drei verschiedener Wörter, leere Untertitel und Komponisten werden nicht mehr nachgefragt (`tests/e2e/angaben.mjs`).
- Nicht auf echten Geräten geprüft.

## Neu in 0.55.1

- Originalfoto als verschiebbares Fenster neben den Noten: kein Abdunkeln, der Takt bleibt frei, Ändern bei offenem Bild, zwei Finger vergrößern (`tests/e2e/bildfenster.mjs`, vier Bildschirmgrößen). Auf sehr kleinen Handys (360 × 640) ist neben dem Fenster nur etwa eine Notenzeile zu sehen.
- Gestrichelte Linien werden auch angeboten, wenn eine Notenlänge daneben ungenau gelesen ist. Der Titel zeigt nach dem Zusammenfassen den richtigen letzten Takt.

## Neu in 0.55.0

- Fotos eines Stücks bleiben eigene Teile: verschieben, Taktzahlen kontrollieren, verbinden, trennen, löschen, doppelte Takte vergleichen (`tests/e2e/teile.mjs`, vier Bildschirmgrößen).
- Gedruckte Taktzahlen auf grauem oder schattigem Papier. Bisher blieb das Papier grau und die Zahlen wurden nicht gelesen. An zwei echten Fotos mit 7/4-Takten und gestrichelten Linien geprüft: 21 und 57 gelesene Abschnitte werden richtig zu 14 und 35 Takten.
- Vergrößern mit zwei Fingern beim Einkreisen, in Bearbeiten und Üben. Im Testbrowser mit nachgestellten Fingern geprüft, nicht am Gerät.

## Neu in 0.54.1

- **Takte eingeben** neben Einkreisen: von, bis (Zahlentastatur), auf Wunsch angesagt, dazu der Übeschwerpunkt. Ansagen ist nicht mit echter Stimme geprüft.
- Behoben: Neue Seiten kamen ans Ende, wenn die Zählung des Stücks durch falsch gelesene Taktstriche einen kleinen Rücksprung hatte. Weitergezählte Taktzahlen am Seitenanfang rücken nach, wenn davor Striche entfernt werden.
- **Seiten ordnen** für schon falsch zusammengesetzte Stücke, mit Rückgängig. Lücken stehen in Bearbeiten über den Noten.

## Neu in 0.54.0

- **Foto dazu** am geöffneten Stück: öffnet die Kamera, daneben Galerie und PDF. Die Seite wird nach ihren Taktzahlen davor, dazwischen oder dahinter eingeordnet. Abschnitte, Aufnahmen, Stiftnotizen, Tonart und Taktart des Stücks bleiben. Geprüft mit Testnoten und nachgestellter Erkennung in vier Größen, nicht mit einem echten zweiten Foto.
- Nachfrage nur bei unsicherer Taktzahl oder wenn Takte schon im Stück stehen. Wartende Seiten eines anderen Stücks bleiben erhalten.
- Gleicher Titel mit fast gleichem Komponistennamen ist ein Werk. Die Schreibweise lässt sich mit einem Tipp vereinheitlichen.
- Übeschwerpunkt: Auswahl, ob er für das ganze Stück oder einen Abschnitt gilt.

## Neu in 0.53.0

- **Bearbeiten, nach dem Auswählen:** vorn stehen nur Als Übeabschnitt speichern, Löschen und Auswahl aufheben, dazu passende Vorschläge wie Sextole. Alle anderen Knöpfe stehen in Gruppen, immer nur eine ist offen. Geprüft im Testbrowser in vier Größen (Tablet hoch und quer, zwei Handys): alle früheren Funktionen erreichbar, Knöpfe ganz zu sehen.
- **Als Übeabschnitt speichern:** Name aus den Taktzahlen, Frage nach dem Übeschwerpunkt (freiwillig), ganze Takte oder genau die gewählten Noten, kein doppelter Abschnitt bei gleichen Takten.

## Neu in 0.52.0

- Lage der Seite: Quer oder auf dem Kopf fotografierte Blätter werden vor dem Lesen gedreht (Richtung der Notenlinien, dann Schlüssel und Vorzeichen am Zeilenanfang). Im Testbrowser geprüft mit Blättern im Violin- und Bassschlüssel sowie mit echten Fotos, jeweils in allen vier Lagen, auch mit dunklem Rand, Lichtfleck und schiefer Kamera.
- EXIF-Lage 3, 6 und 8: wird genau einmal angewendet. Ein falsches Kennzeichen gleicht die Erkennung aus.
- **Drehen** an jeder Seite, auch bei Seiten, die schon vor dem Update aufgenommen wurden. Hinweis, wenn Notenzeilen am Bildrand abgeschnitten sind.
- Offen: andere Schlüssel (Alt, Tenor, Schlagzeug), Handschrift und einzelne Zeilen sind nicht eigens geprüft. Dort hilft **Drehen**.

## Neu in 0.51.1

- Originalfoto teilen oder speichern: im Stück unter **⋮ → Originalfoto teilen oder speichern** (beide Modi), im Reiter **Original** über jeder Seite und beim Fotografieren in der Seitenansicht. Im Testbrowser geprüft: Die gespeicherte Datei ist Byte für Byte das Foto im Übetool.

## Neu in 0.51.0

- „Erkanntes prüfen“: Taktart, Tonart und Schlüssel lassen sich antippen und gleich dort korrigieren, auch ab einem bestimmten Takt (7/4 ab Takt 62). „+ Taktwechsel“ trägt weitere ein.
- Danach rechnen die Hinweise neu: unpassende Takte, Taktzahlen, gestrichelte Linien.
- Vorschlag, wenn sich zwei Längen regelmäßig abwechseln (4 und 3 Viertel) und die gelesene Taktart nicht passt. Auch in „Bearbeiten“ bei schon gespeicherten Stücken.
- Bei Tonart und Schlüssel bleibt das Notenbild stehen, die Töne werden neu gelesen. Ein gedrucktes Auflösungszeichen, das nach der falschen Tonart überflüssig schien, lässt sich dabei nicht erkennen.
- Geprüft im Testbrowser (384×754, 975×1390, 1560×780): `tests/unit/angaben.test.mjs`, `tests/e2e/gelesen.mjs`. Nicht mit dem Foto des gemeldeten Stücks und nicht auf echten Geräten geprüft.

## Neu in 0.50.0

- Bearbeiten: Taktstriche lassen sich antippen und entfernen, auch mehrere nacheinander. Aus zwei Takten wird einer, kein Ton geht verloren, „Rückgängig“ stellt alles her.
- Statt ganz zu entfernen: als gestrichelte Linie behalten. Sie gliedert den Takt (7/4 als 4+3), das Metronom betont danach. Aus der Linie lässt sich wieder ein Taktstrich machen. MusicXML behält sie.
- Zerteilte Takte (beide Nachbarn zu kurz, zusammen genau ein Takt) werden gefunden und mit einem Tipp gemeinsam geändert. Das Foto selbst wird dafür nicht auf Striche untersucht.
- Taktzahlen zählen danach richtig, Übeabschnitte und Stiftnotizen rücken mit. Übeabschnitte rücken jetzt auch beim Einfügen und Löschen von Takten mit.
- Geprüft im Testbrowser (384×754, 975×1390, 1560×780): `tests/unit/striche.test.mjs`, `tests/e2e/striche.mjs`. Nicht auf echten Geräten geprüft.

## Neu in 0.49.0

- „Meine Stücke“: eine Zeile je Werk, zum Aufklappen. Darunter die Sätze (Untertitel) und Übeabschnitte. Gleicher Titel gehört zusammen, ein einzelner Tippfehler in einem langen Titel stört nicht. Was offen war, bleibt auf dem Gerät gemerkt.
- Freiwilliger Übeschwerpunkt je Stück und Übeabschnitt (Tastatur oder Mikrofon), steht in der Liste und beim Üben. Beim Anlegen eines Abschnitts gleich mit Name oder Untertitel.
- Stücke lassen sich von Hand einem Werk zuordnen oder herausnehmen. Gespeicherte Titel bleiben unverändert.
- Übeabschnitte und ganze Stücke archivieren: aus der Liste, nicht aus dem Gerät. Übeschwerpunkt, Tempo, Aufnahmen und Übeverlauf bleiben, **Zurückholen** stellt sie wieder hin.
- Titel oben im Stück antippen und umbenennen. „Stückprogramme“ heißen jetzt „Konzertprogramme“.
- Behoben: Im Namensdialog waren „Ohne Titel“, „Kein Untertitel“ und „Unbekannt“ zu schmal.
- Geprüft im Testbrowser (360×640, 384×754, 975×1390, 1560×780): `tests/unit/werke.test.mjs`, `tests/e2e/werke.mjs`, dazu Löschen, Umbenennen, Einkreisen, Teilen, Import, PDF. Nicht auf echten Geräten geprüft.

## Neu in 0.48.1

- Fehler behoben (seit 0.46.0): In „Meine Stücke“ rutschten die Übeabschnitte unten aus ihren Kacheln. Ursache war ein doppelt vergebener Name im Aussehen, das Metronom hatte ihn mitbenutzt (`tests/e2e/werke.mjs`).

## Neu in 0.48.0

- Metronom: Der Knopf **Vollbild** (vorher „Groß“) ist so groß wie **Im Takt tippen** und **Aufnehmen**.
- Im Vollbild sind alle Ansichten wählbar und mischbar: Zahl, Schläge, Unterteilung, Laufbalken, Blitz, Klick, Vibration, im Expertenmodus Kameralicht. Die Wahl bleibt gemerkt (`tests/e2e/vollbild.mjs`, 360×640 bis 1560×780).

## Neu in 0.47.0

- Metronom am Handy: Auf den Kacheln steht die Überschrift groß und fett, die Auswahl klein darunter, zwei Reihen statt einer.
- Der Ansporn mit Fortschrittsbalken steht in einem eigenen, hellgrünen Feld unter dem Metronom. Ist am Handy eine Kachel offen, ist das Feld ausgeblendet (`tests/e2e/einseite.mjs`, `tests/e2e/vorn.mjs`).

## Neu in 0.46.0

- Metronom im Vordergrund: farbige Fläche, Einstellungen ruhig darunter. Temporegler bleibt auch bei aufgeklappten Einstellungen sichtbar (Ausnahme: laufende Sprünge, dort steht an der Stelle der Weiter-Knopf).
- Nach dem Start und im Querformat auf Handy und Tablet nur das Metronom, groß. **Einstellungen zeigen** holt sie zurück. Abschaltbar für den Lauf.
- Wahlweise Unterteilung als Bild unter jedem Schlag, der laufende Teil leuchtet (`tests/e2e/vorn.mjs`, 360×640 bis 1560×780).

## Neu in 0.45.0

- Metronom, klarere Namen: **Tempoverlauf**, **Taktart**, **Unterteilung**, **Klang**, **Weiteres** (vorher Tempo, Takt, Zusätze).
- Umsortiert: Zählweise, eigene Taktart und Taktfolge stehen unter Taktart, der eigene Rhythmus unter Unterteilung. Unter Weiteres bleiben Anzeige, Training und Favoriten (`tests/e2e/einseite.mjs`, `tests/e2e/tools.mjs`).

## Neu in 0.44.0

- Metronom am Handy auf einer Seite: Tempo, Takt, Unterteilung, Klang und Zusätze als Zeile mit der jetzigen Wahl, Antippen klappt auf, immer nur ein Punkt. Übezeit und Ansporn größer. Große Bildschirme zeigen weiter alles offen (`tests/e2e/einseite.mjs`, 360×640 bis 1560×780).
- Grenze: Auf sehr kleinen Bildschirmen und bei Sprüngen wird bei aufgeklapptem Tempo noch gescrollt.

## Neu in 0.43.0

- Metronom: **Im Takt tippen** (vorher „Tempo tippen“) macht den ganzen Bildschirm zur Tippfläche, ohne andere Einstellungen. Tempo aus bis zu zwölf Schlägen, Pausen und Tempowechsel werden erkannt (`tests/unit/tippen.test.mjs`, `tests/e2e/tippen.mjs`).

## Neu in 0.42.1

- Stimmgerät: Instrument, **Transponiert** und **Aufnehmen** in einer Zeile statt drei, Zeiger und Verlauf bekommen den Platz. Zeiger, Mikrofonknopf und Verlauf ohne Scrollen auf Handy, Tablet und PC (`tests/e2e/stimmplatz.mjs`). Im Handy-Querformat steht der Zeiger links, Wert und Mikrofonknopf rechts; der Verlauf liegt dort darunter.

## Neu in 0.42.0

- Übezeit am Metronom: Zeit dieser Übesession, Zeit heute, Ansporn bis zum nächsten Ziel und zum Wochenrekord, Tagesziel. Eintrag im Übetagebuch von selbst, nichts zählt doppelt (`tests/unit/uebezeit.test.mjs`, `tests/e2e/uebezeit.mjs`, Tablet, Handy, PC). Läuft das Metronom auf einer anderen Seite weiter, zählt es mit.
- Aufnehmen im Metronom, im Stimmgerät und beim geführten Üben, Seite „Eigene Aufnahmen“, in der Sicherung enthalten. Geprüft mit künstlichem Mikrofon im Testbrowser, nicht an einem echten Gerät.
- Aufnahmeknopf beim Üben auch während des Spielens; beim Wechsel zur nächsten Übung geht die Aufnahme nicht mehr verloren, die nächste wird weiter aufgenommen.
- Nicht gezählt wird der Klick beim Üben eines Stücks; dort zählen wie bisher abgehakte Übungen und bewertete Durchläufe.

## Neu in 0.41.0

- Zwölf Klänge für das Metronom, neun davon aufgenommene Schlaginstrumente (VCSL, CC0, `tools/build-klicks.py`). Auswahl **Klang** vorn im Metronom und beim Üben im Reiter **Metronom**, jeder Tipp spielt vor.
- Lautheit im Programm gemessen (`tests/e2e/klicks.mjs`, fünf Bildschirmgrößen): Metronom 2 dB leiser bis 4 dB lauter als der Holzblock, beim Üben höchstens 3 dB Abstand. Nicht am echten Lautsprecher gehört.

## Neu in 0.40.3

- Falsch gelesene Bindebögen: Fehlte beim Lesen ein Bogenende, konnte ein viel späteres an seine Stelle rutschen. Der Bogen lief dann über viele Zeilen und erschien in reinen Pausenzeilen als schräger Strich über das ganze Blatt. Solche Bögen (über einen Takt ohne Noten oder über mehr als 16 Takte) werden beim Öffnen von Fotostücken einmal berichtigt; der Anfang erscheint als Stelle zum Prüfen. Kürzere und von Hand geformte Bögen bleiben.
- Abschnittskästen und Tempoangaben stehen über der Taktzahl; ein zu voller Takt läuft nicht mehr über den rechten Rand.
- Geprüft mit einem nachgestellten Stück (160 Takte, `tests/e2e/langebogen.mjs`, drei Bildschirmgrößen), nicht mit einem echten langen Notenfoto.

## Neu in 0.40.2

- Noten lesen blieb nach einer Pause mit dunklem Bildschirm stehen und startete nicht neu. Jetzt zählt die Stille auch über mehrere kurze Besuche hinweg, und das Lesen setzt nach der letzten fertigen Zeile neu an. Geprüft mit absichtlich angehaltener Erkennung: Neustart, nach dem dritten Stillstand wird die Zeile ausgelassen und gemeldet.
- Mehrere Rechenkerne: dieselbe Seite in 80 statt 145 Sekunden auf dem Prüfrechner, gleich viele Noten und gleich langes Ergebnis.
- Reine Lesezeit, Restdauer, schon mit fertigen Seiten üben, Rest später anhängen, Seiten ohne lesbare Noten halten die übrigen nicht mehr auf (`tests/e2e/lesen.mjs`).
- Update von 0.40.1 mitten in einer echten Lesung: fertige Seite und Zeilen blieben erhalten, das Lesen lief von selbst weiter.
- Speicher über fünf Seiten hintereinander: 1,2 bis 1,5 GB, kein stetiges Wachsen. **Nicht geprüft:** echtes Handy, dort auch nicht der Stillstand selbst.

## Neu in 0.40.1

- Üben mit Noten lauter: Instrumente 2 bis 6 dB (tiefe Trompete 2, die meisten 4 bis 5), Gitarre 9 dB, Klick und Rhythmusschläge 5 dB. Gemessen am Ausgang mit gehaltenen Einzeltönen: höchste Spitze 0,90 von 1,0, Töne bleiben gerade, der Klick drückt den Ton in der üblichen Mischung um weniger als 0,2 dB. **Nicht geprüft:** echte Lautsprecher.
- Ältere Mikrofontests rechnen den lauteren Klick automatisch ein.

## Neu in 0.40.0

- Metronom, **Tempo beim Üben**: vierte Wahl **Sprünge** (+10 −5, +15 −10, +20 −15) mit sichtbarer Tempofolge. Ein Fingertipp auf das große Feld schaltet weiter, wahlweise von selbst nach Takten. Geprüft im Testbrowser auf Tablet, Handy und quer (`tests/e2e/spruenge.mjs`).
- Metronom lauter: Am Ausgang gemessen (lauteste 50 ms, betonter Schlag) Holz −15,5 → −5,7 dB, Signal −11,7 → −2,8 dB, weich −12,5 → −5,1 dB. Höchste Spitze 0,94 von 1,0, also ohne Übersteuerung am Ausgang. **Nicht geprüft:** der Klang aus echten Lautsprechern von Tablet und Handy.

## Neu in 0.39.4

- Temposteigerung im Metronom mit den Feldern **Anfangstempo**, **Endtempo** und **Zeit** (in Stufen: **Schritt** und **Abstand**). Die Zeit zählt nach dem Einzählen.
- Gemessen im Testbrowser: 40 auf 80 in 120 s beginnt bei 40, steht nach der Hälfte bei 60 und erreicht 80 mit dem ersten Schlag nach 120 s. Ebenso nach Stopp und neuem Start, mit Einzählen und nach einem Eingriff mit − oder + (`tests/e2e/steigern.mjs`).

## Neu in 0.39.3

- Metronom: Temposteigerung vorn mit einem Tipp, in beiden Modi: gleich bleibend, in Stufen, gleitend. Ziel, Schritt und Dauer stehen darunter. Während der Steigerung wirken − und + auf das laufende Tempo, der nächste Start beginnt wieder beim Starttempo.
- Ohne Takt steht dort nur noch „Unterteilung“.
- Geprüft im Testbrowser: Verlauf bis zum Ziel, Eingriff während des Laufs, ohne Takt, Tablet und Handy (`tests/e2e/steigern.mjs`). Nicht auf echten Geräten.

## Neu in 0.39.2

- Metronom: **Alla breve** steht mit Namen in der Taktauswahl. Beim Wechsel zwischen Halben, Vierteln und Achteln als Schlag bleiben die Noten gleich schnell (Viertel = 160 wird Halbe = 80), der Rhythmus je Schlag bleibt erhalten.
- Bausteine schalten mit einem Tipp ein und mit dem zweiten aus. Der zuletzt gewählte besondere Baustein bleibt vorn stehen.
- Geprüft: Klickzeiten vor und nach dem Wechsel gleich (`tests/unit/metro.test.mjs`), Ablauf in Tablet- und Handygröße (`tests/e2e/rhythmus.mjs`). Nicht auf echten Geräten.

## Neu in 0.39.1

- **Zufällige Tonart** auch oben im Tonart-Fenster wählbar.
- Behoben: Bei „♯ bis“ und „♭ bis“ fehlte die Zahl, wenn sie 0 war.

## Neu in 0.39.0 (zufällige Tonart)

- Schalter **Zufällige Tonart** mit Grenzen im Quintenzirkel bei Tonleitern, Einspielen und eigenen Übungen. Vorher gab es nur „Eine per Zufall“, unten im Tonart-Fenster und erst ab zwei gewählten Tonarten, beim Einspielen gar nicht.
- Geprüft im Testbrowser in Tablet- und Handygröße (`tests/e2e/zufall.mjs`): nur Tonarten innerhalb der Grenzen, alle kommen vor, nie zweimal hintereinander dieselbe, Start übt die angezeigte Tonart, feste Tonart und Standard bleiben erhalten.

## Neu in 0.38.1

- Metronom: Rhythmus für einen einzelnen Schlag direkt unter der Taktart, ganzer Takt mit Namen unter **Meine Takte**, zwei Sextolen mit Achtel, Favoriten statt „Gespeichert“. Ein leerer Name speichert jetzt mit dem Vorschlag, vorher wurde ohne Hinweis nichts gespeichert.
- Geprüft im Testbrowser: Zusammenstellen, Speichern, Neuladen, Wiederfinden, Löschen, alte Bausteine, keine Beschriftung über der Kachel (`tests/e2e/rhythmus.mjs`, Tablet hochkant und quer, Handy, beide Modi). Nicht auf echten Geräten.

## Neu in 0.38.0

Das Tablet ist jetzt das Hauptgerät, hochkant vor quer. Im Testbrowser bei 975×1390, 800×1180, 1096×1752 und 1560×780 geprüft, dazu Handygrößen, nicht auf echten Geräten:

- Schrift und Tippflächen wachsen auf dem Tablet, die Noten nehmen die größte Stufe, bei der alles auf den Bildschirm passt.
- Griffe an Anfang und Ende der Auswahl (`tests/e2e/runde.mjs`).
- Angefangene Takte bleiben ganz, davor und danach klickt nur das Metronom (`tests/unit/stelle.test.mjs`).

### Eigene Übungen anpassen (eigene Übungen transponieren)

- Eigene Übungen mit Noten in jede Tonart, einzeln, mehrere nacheinander oder per Zufall. Das Original bleibt unverändert (`js/core/anpassen.js`, `js/ui/eigene.js`).
- Oktavlage: ganze Übung, sonst ganze Phrasen. Phrasen enden an Pausen, langen Tönen, Atemzeichen, Fermaten, Doppelstrichen und Wiederholungen, nie unter einem Bogen. Sonst Hinweis mit Vorschlag.
- Geprüft: alle Teststücke mit allen Instrumenten in vier Tonarten, dazu Phrasen, Moll, Tonartwechsel und Schlüssel (`tests/unit/anpassen.test.mjs`), ganzer Ablauf im Testbrowser in Tablet- und Handygröße (`tests/e2e/eigene.mjs`).
- Nicht geprüft: echte Geräte und der ganze Weg vom echten Foto bis zur transponierten Übung. Die Erkennung selbst ist unverändert.

## Neu in 0.2.1

- Metronom „Ohne Takt“: alle Klicks gleicher Klang, gleiche Stärke, gleicher Abstand (gemessen).
- Gesamtlautstärke: auf allen neun Seiten vorhanden, wirkt auf Klangausgabe und Aufnahmen, bleibt nach Neuladen. Bei YouTube-Videos nicht geprüft.
- Kompakte Anzeige, einfacher Modus: gemessen bei 412×800, 360×700, 800×1200 und 1200×760. Alle Knöpfe mindestens 44×44 Pixel, keine Überlappung. Auf dem Handy bleiben Stimmgerät, Üben und Mehr etwas länger als der Bildschirm.

## Neu in 0.37.1

Im Testbrowser bei 384×763, 360×640, 763×336, 1096×1752 und 1560×780 geprüft (`tests/e2e/runde.mjs`), nicht auf echten Geräten:

- Notenbild zeigt nur die gewählten Takte, beim Auswählen wieder alle.
- Zwischentakt vor jeder Wiederholung, Mitspielen ein und aus, Klick in Unterteilungen, Dauer der gleitenden Steigerung.
- Erste Zeile der nächsten Runde erscheint im Schlussteil, danach springt nichts.
- Einkreisen über den sichtbaren Teil hinaus als Rechteck und freihand, Scrollen mit zwei Fingern und mit ▲ ▼.
- Nicht geprüft: Mitspielen über Lautsprecher bei eingeschalteter Bewertung mit echtem Mikrofon.

## Neu in 0.37.0

- Übungen mit den Reitern Einspielen, Tonleitern, Eigene (`tests/e2e/tonleitern.mjs`, `tests/unit/uebungen.test.mjs`, `tests/unit/einspielen.test.mjs`): Alle Übungsformen für jedes Instrument, alle Tonarten und ein bis drei Oktaven haben volle Takte und bleiben im Bereich des Instruments. Das Muster „Tonleiter auf jeder Stufe“ ist Ton für Ton geprüft.
- Nachtrag nach Michaels Vorgabe: Jeder Takt hat eine Achtel und 14 Sechzehntel, auch der oberste (c defgahchagfedc, h cdefgahagfedch, a …). Blätter aus 0.37.0 bekommen beim nächsten Öffnen über „Übungen“ die neuen Noten, Tempo und Aufnahmen bleiben.
- Oberfläche bei 360×640, 384×763, 800×1280 und 1280×720, dazu einfache Bedienung bei 385×763: kein Überstand, Tippflächen mindestens 40 Pixel hoch. Folge, Wechsel, Standard nach Neustart, eigene Textübung und Eintrag im Übetagebuch laufen. Mit Bewertung startet und wechselt die Folge ebenfalls (nur mit nachgebildetem Mikrofon geprüft).
- Behoben: In der Leiste beim gemischten Üben verdeckte „Weiter“ den Namen der Stelle.
- Unverändert offen: `tests/e2e/plan.mjs` meldet „Woche: 12 Übungen“, schon seit 0.35.0 oder früher.

## Neu in 0.36.1

- Stimmgerät, Reiter „Klang“: Der Knopf „Mikrofon ausschalten“ passt auf schmale Handys, nichts ragt mehr über den Rand.

## Neu in 0.36.0

- Übetakte: Zeile „Du übst: …“ mit „Takte wählen“ direkt über den Noten, in jedem Übeziel, auch im geführten Üben. Geprüft in fünf Bildschirmgrößen, einfach und Experte (`tests/e2e/mitte.mjs`).
- Übeabschnitte beginnen und enden auf jeder Note: einkreisen, eintippen („Takt 4, Zählzeit 2 und bis Takt 6, Zählzeit 3“), notenweise verschieben. Wiedergabe, Vorzählen, Schleife, Markierung und Speichern geprüft. Bewertung mit nachgebildetem Mikrofon: falscher, fehlender und verspäteter Ton richtig erkannt (`tests/e2e/trainer.mjs klarinette mitte`).
- Schaltflächen heißen „Mikrofon einschalten“ und „Mikrofon ausschalten“, die Auswahl beim Üben „Mit Mikrofon“ und „Ohne Mikrofon“.
- Vorhandene Abschnitte bleiben unverändert. Nicht geprüft: echte Geräte und echtes Mikrofon.

## Neu in 0.35.0

- Seite „Stücke“: je Stück eine kompakte Kopfzeile, darunter seine Übeabschnitte und **+ Abschnitt**. Geprüft im Testbrowser auf 360×640, 384×763, 763×336, 1096×900 und 1560×780: nichts abgeschnitten, Anlegen, Üben, Umbenennen, Löschen und Rückgängig. Nicht geprüft: echte Geräte.

## Neu in 0.34.0

Geprüft im Testbrowser auf 384×763, 360×640, 763×336, 1096×1752 und 1560×780, jeweils Einfach und Experte (`tests/e2e/ziele.mjs`):

- Vom Notenblatt mit einem Tipp zum Festigen. Folgen für Ziel 72 ab 55 und ab 50 stimmen mit der Vorgabe überein, Sprünge und eigene Folge wählbar.
- Ohne Mikrofon: nächstes Tempo nach dem Durchlauf, letztes Tempo wird gehalten, gleichmäßige Steigerung.
- Töne, Rhythmus, nur Metronom, Klick, Vorzählen, Schleife und Takte ohne Umweg.
- Während der bewerteten Sitzung sind Zieltempo und Genauigkeit erreichbar.
- Metronom: Takt und Unterteilung mit je einem Tipp.
- Behoben: Änderten sich Sprünge oder Ziel während des Festigens, blieb die alte Folge bestehen.
- Nicht geprüft: echte Geräte, echtes Mikrofon.

## Neu in 0.33.3

- Lange Töne klingen gerade. Zwei Ursachen behoben: Kurze Aufnahmen wurden als Schleife wiederholt und schwankten dabei (tiefe Tuba bis 3 dB, Horn bis 5 dB), und jeder Metronomschlag drückte den gehaltenen Ton kurz um etwa 3 dB weg. Jetzt bleibt der Einsatz die Aufnahme, danach folgt ein gleichmäßiger Ton mit derselben Klangfarbe. Klick und Töne haben getrennte Begrenzer.
- Gesang behält Stimme und Vibrato, nur die Lautstärke ist ausgeglichen. Klavier, Gitarre und andere gezupfte oder angeschlagene Töne klingen natürlich aus.
- Gemessen in `tests/e2e/gerade.mjs`; mit dem Ohr an einem echten Gerät noch nicht geprüft.

## Neu in 0.33.2

- Stimmgerät: Alle Tonnamen sind jetzt klingend, in jedem Reiter und auch über den Noten. Bei transponierenden Instrumenten schaltet **Transponiert** neben dem Instrument auf die Namen wie in den Noten um. Die Wahl bleibt gespeichert. Bei reiner Stimmung ändert der Schalter nur den Namen des Grundtons, nicht die Messung.

## Neu in 0.33.1

- Behoben: „Heute üben“ → Vorschlag „Tonleiter zum Einspielen“ brach mit einer Fehlermeldung ab. Der Browsertest tippt jetzt jeden Vorschlag an, für Klarinette, Tuba, Horn, Oboe, Klavier, Gitarre und Schlagzeug.

## Neu in 0.33.0

- **Hilfen am Blatt:** Notennamen, Ventile oder Lagen unter den Noten; ein Tipp auf eine Note zeigt im geführten Üben Name, Griff und Ton.
- **Griffe:** Ventile und Lagen rechnet das Übetool aus der Naturtonreihe (Trompete, Tenorhorn, Doppelhorn, F-Tuba mit vier Ventilen, Posaune). Grundgriffe für Oboe (Conservatoire), Querflöte und Saxophon folgen dem [Woodwind Fingering Guide](https://www.wfg.woodwind.org/), erste und zweite Oktave, beim Saxophon mit hohem D bis F. **Nicht dabei: Klarinette, Fagott, Gitarre, weil keine Tabelle verlässlich abgeglichen werden konnte.** Dafür gibt es ein eigenes Foto der Grifftabelle je Instrument.
- **„?“** auf den Seiten des einfachen Modus, mit Vorlesen über die Stimme des Geräts.
- Prüfung: `tests/unit/griffe.test.mjs`, `tests/e2e/einfach.mjs`. **Ungeprüft: Vorlesen auf echten Geräten und die Griffe durch eine Lehrkraft.**

## Neu in 0.32.0

- **Einfacher Modus** neu geordnet: Startseite mit vier Feldern, alles Weitere unter „Mehr“, eine Frage nach dem Instrument. Der Expertenmodus ist unverändert.
- **Geführtes Üben** in drei Schritten (anhören, mitspielen, allein spielen) mit drei Tempi. „Mehr einstellen“ zeigt die bisherige Bedienung.
- **Auswertung** im einfachen Modus: Sterne, erst Gelungenes, ein Tipp, Knopf für den schwierigsten Takt. „Genau ansehen“ zeigt die Messwerte. Die Grenzen (zwei Sterne ab 60, drei ab 85 von 100) sind Vorschläge.
- **Abbruch:** Ab drei sicher bewerteten Tönen gibt es auch ohne vollständigen Durchlauf eine Auswertung, in beiden Modi.
- **Heute üben:** Aufgaben mit Sternen, Teil des Übeplans.
- Behoben: Beim bewerteten Spielen war der Einstellungsknopf auf schmalen Handys abgeschnitten.
- Prüfung: `tests/unit/einfach.test.mjs`, `tests/e2e/einfach.mjs` bei 384×763, 360×640, 763×336 und 1560×780 mit nachgebildetem Mikrofon. **Ungeprüft: echtes Gerät, echtes Mikrofon, die Verständlichkeit im Alltag.**

## Neu in 0.31.0

- **Geräte abgleichen** ohne Konto und ohne Server: direkte Verbindung im selben WLAN über zwei QR-Codes (WebRTC, nur Adressen im eigenen Netz, verschlüsselt), ersatzweise mit einer Datei.
- Zusammenführen mit Vorfahr: Änderungen einer Seite gelten. Haben beide dasselbe Stück benutzt, werden Anmerkungen, Abschnitte und Aufnahmen vereint. Haben beide die Noten geändert, bleiben beide Fassungen. Dort gelöschte Stücke werden hier nur nach Ankreuzen gelöscht.
- Nicht abgeglichen: Verzögerung, Lautstärke, Ansicht, angefangene Importe. Haben beide Geräte dasselbe Feld im Übeplan oder in einer Einstellung verschieden geändert, gilt auf beiden derselbe der zwei Werte.
- Prüfung: `tests/unit/abgleich.test.mjs` (150 zufällige Abläufe: gleicher Stand, kein Stück verloren), `tests/e2e/abgleich.mjs` (zwei Browserfenster auf einem Rechner, QR-Codes werden wirklich gelesen, auch nach 50 Sekunden Wartezeit). **Ungeprüft: zwei echte Geräte in einem echten WLAN.** Gastnetze und manche Router sperren Verbindungen zwischen Geräten.

## Neu in 0.30.0

- **Fortschritt** je Stück und Bereich: geschafftes Tempo und Trefferquote über die Tage, hartnäckige Takte mit „Üben“, Tabelle.
- **Tendenzen** aus sicher erkannten Tönen (eilt, schleppt, schnelle Noten, einzelne Takte, einzelne Tonhöhen). Grenzen, Vorschlag der App: 30 Millisekunden, schnelle Noten 20, Takte 35, Tonhöhe 8 Cent, mindestens 12 Töne. Für Übesitzungen vor 0.30.0 stehen nur die Daten des letzten Durchlaufs bereit.
- **Gemischt üben:** mehrere Stellen im Wechsel mit eigener Zeit je Stelle.
- **Nicht übernommen:** Zeichen aus MusicXML, die das Notenmodell nicht kennt, werden aufgelistet. Beim Foto findet eine Texterkennung Wörter wie „dolce“ oder „rit.“, jede Fundstelle wird einzeln bestätigt. Geprüft nur an einer erzeugten Testseite; gedruckte Dynamikzeichen erkennt die Texterkennung voraussichtlich oft nicht.
- Prüfung: `tests/unit/fortschritt.test.mjs`, `tests/e2e/fortschritt.mjs`.

## Neu in 0.29.0

- **Übungen:** Tonleitern, Dreiklänge, Terzen, Fünf Töne, Tonwiederholung, lange Töne, Naturtöne (Blech), Registerwechsel (Holz) und drei Rhythmusübungen (Schlagzeug), vom Übetool erzeugt und an Instrument und Tonumfang angepasst. Nichts stammt aus Schulen oder Etüdenheften.
- **Eigene Übungen** (Foto mit Erkennung, Foto als Bild, Datei, eigene Noten, vorhandenes Stück, Text) in derselben Liste, je Instrument, änderbar, sortierbar, in den Übeplan übertragbar, in der Sicherung enthalten.
- **Bordun** mit Quinte, Dur oder Moll, rein gestimmt, im Stimmgerät (Referenzton) und beim Üben (Reiter Metronom).
- **Gitarre** als Instrument mit einfachem synthetischem Klang.
- Prüfung: `tests/unit/uebungen.test.mjs` (über 5000 Kombinationen aus Instrument und Einstellung: volle Takte, im Umfang des Instruments, geschlossene Bögen), `tests/e2e/uebungen.mjs`.

## Neu in 0.28.0

- **Breite Bildschirme:** Startseite, Metronom, Stimmgerät und Aufnahmen nutzen im Querformat des Tablets die ganze Breite, ohne Scrollen bei 1560 × 780.
- **Übespalte einklappbar:** Die Noten werden auf dem Tablet im Querformat 400 Pixel breiter, die Bedienung liegt dann in einer Zeile darunter. Die Wahl bleibt gespeichert.
- **Metronom Experte in Reitern:** Start und Tempo bleiben immer sichtbar. Höhe auf dem Handy 767 statt 1996 Pixel.
- **Aufnahmen:** ein Abspieler statt zwei, mit Taktbereich, Schleife, Tempo und Lautstärke.
- Prüfung: `tests/e2e/layout.mjs` bei 1560 × 780, 384 × 763 und 763 × 336.

## Neu in 0.27.0

- **Notenbild:** Taktzahlen mindestens 10,5 Pixel statt 6,5 und dunkel, am Zeilenanfang fett, nie auf einem Notenkopf. Takte so auf die Zeilen verteilt, dass alle ähnlich weit gesetzt sind; die letzte Zeile ist so weit wie die davor.
- **Laufender Takt** zart hinterlegt, **Fehlerzeichen** an der Note: Pfeil hoch, tief, links (früh), rechts (spät), Kreuz (fehlt).
- **Umblättern:** Passt nur eine Zeile auf den Bildschirm, bleibt darunter der Anfang der nächsten sichtbar.
- **Stimmgerät:** Der Pfeil zeigt jetzt wie im Notenbild, wohin der Ton abweicht (▲ zu hoch, ▼ zu tief), vorher zeigte er die Richtung der Korrektur.
- Prüfung: `tests/e2e/satz.mjs`, `tests/e2e/trainer.mjs`.

## Neu in 0.26.0

- **Metronom läuft weiter**, wenn man die Seite wechselt (schmale Leiste oben mit Stopp, − und +). Start im Stück löst es ab.
- **Stimmgerät über den Noten**, **Tempo** Tippen ±1 und Halten in Fünferschritten, **Pedal und Tastatur** beim Üben, **Gleich üben** nach dem Einlesen einer Notendatei, **Heute 10 Minuten** mit Rücknahme. Prüfung: `tests/e2e/klickwege.mjs` bei 384×763, 763×336 und 1096×1752.
- **Nicht geprüft:** echtes Fußpedal. Erwartet werden die üblichen Tasten Bild auf und ab, Pfeil links und rechts oder Leertaste.

## Neu in 0.25.0

- **Handy im Querformat:** Leiste links, Bedienung rechts, alle Knöpfe frei antippbar, die Noten behalten die Höhe (geprüft bei 763×336).
- **Tempoverlauf:** Tempowechsel, rit., rall., accel., a tempo, Tempo I, più und meno mosso, Fermaten und Verzierungen (Triller, Praller, Mordent, Doppelschlag) werden gespielt, auch mit Bewertung (`tests/unit/verlauf.test.mjs`, `tests/e2e/verlauf.mjs`).
- **Mitschnitt beim Üben:** aufnehmen, sofort über den Noten anhören, behalten oder verwerfen.
- **Grenzen:** Wie stark ein rit. bremst (auf etwa 70 %) und wie lang eine Fermate hält, ist ein Vorschlag. Ohne „a tempo“ gilt nach einem rit. zwei Takte später wieder das alte Tempo. Tempowörter ohne Zahl wie „Allegro“ ändern nichts. Bei Verzierungen zählt mit Bewertung der Einsatz, nicht die Ausführung.
- **Nicht geprüft:** Mitschnitt mit echtem Mikrofon; echtes Handy im Querformat.

## Neu in 0.24.0

- **Kalibrieren** in der Rangliste des Reiters „Klang“, alles freiwillig: eigene Skala mit dem besten und dem schwächsten Blatt eichen, Blindprobe zu zweit (eines kommt doppelt), Kontrollmessung mit Blatt 1 am Ende.
- Geprüft: Reihenfolge der Blindprobe, Auswertung und Kontrollgrenzen (`tests/unit/klang.test.mjs`), ganzer Ablauf im Testbrowser in Handy- und Tabletgröße (`tests/e2e/eichen.mjs`).
- **Nicht geprüft:** mit echten Blättern, Rohren und Mundstücken. Die Grenzen der Kontrolle (10 Cent, 6 dB, drei deutlich veränderte Teiltöne) sind Vorschläge. Ein einzelnes doppeltes Blatt kann auch zufällig gleich beurteilt werden.

## Neu in 0.23.0

- **Klang** im Stimmgerät: Obertöne live, Vergleich von Blättern, Rohren, Mundstücken, Saiten oder eigenen Bezeichnungen (Handy bis 5, Tablet bis 10 nebeneinander), Wischen zwischen den Tönen, eigener Eindruck als Matrix, Rangliste aus Eindruck und Messung mit Begründung und Fazit.
- Geprüft: bekannte künstliche Töne (`tests/unit/klang.test.mjs`), 60 mitgelieferte Aufnahmen echter Instrumente ohne Ausfall, ganzer Ablauf mit eingespielten Tönen im Testbrowser in Handy- und Tabletgröße (`tests/e2e/klang.mjs`).
- **Behoben:** Seit 0.22.0 brach die Auswertung am Ende einer bewerteten Übesitzung ab, das Ergebnis wurde weder gezeigt noch gespeichert (`tests/e2e/trainer.mjs` hat es gefunden und läuft jetzt vor jeder Veröffentlichung mit).
- **Nicht geprüft:** echtes Mikrofon, echte Blätter, Rohre, Mundstücke und Saiten. Ob sich zwei Blätter stärker unterscheiden als drei Töne auf demselben Blatt, zeigt erst die Praxis. Die Grenzen der Stufen (Stimmung 5, 10, 20 Cent; Ansprache 60, 120, 220 ms) sind Vorschläge, keine Norm. Ein allgemein gültiges Klangoptimum ist nicht belegt, daher zählt die Klangfarbe selbst nicht in die Messung.

## Neu in 0.22.0

- **Name des Stücks ändern** im Menü der Abschnittskachel. Der neue Name steht danach am Stück, an allen Kacheln, in Üben und unter „Verwalten“; vorher blieb unter Üben der alte Name am Abschnitt stehen (`tests/e2e/umbenennen.mjs`).

## Neu in 0.21.0

- **Schlag im Eingabefenster der Tempozahl** (Üben): „in 3“, „in 1“ … direkt neben der Zahl. Beim Umstellen wird gleich schnell umgerechnet, eine schon eingetippte Zahl gilt für den neuen Schlag, Abbrechen ändert nichts (`tests/e2e/schlag.mjs`).

## Neu in 0.20.0

- **Gruppen im zusammengesetzten Takt**, für jeden Takt einzeln (`core/groups.js`, `ui/groups.js`): vorgeschlagen aus den Balken der Originalseite (`js/beams.js`), den Balken einer MusicXML-Datei oder den Notenwerten; sonst die übliche Einteilung. Änderbar für alle Takte, als Muster oder je Takt, auch beim Spielen. Klick und Balken im Notenbild folgen.
- Geprüft an einer selbst gesetzten 5/8-Seite mit 16 wechselnden Takten: alle 16 richtig, auch nach Weichzeichnen, Schatten, Rauschen und leichter Drehung. **Nicht geprüft: eine echte gedruckte 5/8-Seite.** Balken werden nur bei Taktarten in Achteln oder kleiner gelesen, 5/4 und 7/4 richten sich nach den Notenwerten.
- Tests: `tests/e2e/gruppen.mjs`, `tests/unit/gruppen.test.mjs`.

## Neu in 0.19.0

- **Fenster „Noten aus Foto oder PDF“** passt auf einen Bildschirm: Seiten in einer Reihe, Nächste Seite, Galerie und PDF nebeneinander, **Fertig** immer unten sichtbar. Gemessen in sechs Zuständen bei 384×763, 360×640, 1096×1752 und 1560×780, alle Knöpfe mindestens 44 Pixel (`tests/e2e/fotodialog.mjs`). Handy quer nicht gemessen.
- **Tempo als Zahl**: Tippen auf die Tempozahl beim Üben (Startzeile und Reiter Tempo) und im Metronom öffnet die Eingabe. Gilt sofort, auch während des Spielens (`tests/e2e/tempozahl.mjs`).
- **Schlag wählbar** bei jeder Taktart (Reiter Tempo, bei Bewertung Stufen): Viertel, Halbe, punktierte Werte, ganzer Takt. Tempo, Eingabe, Klick, Einzählen, Steigerung und Übeprogramm beziehen sich darauf, gespeichert wird weiter in Vierteln. Gemessen: 3/4 in 1 = 80 ergibt alle 0,750 s einen Klick; 4/4, 6/8 und 7/8 in 1 = 40 alle 1,500 s (`tests/e2e/schlag.mjs`, `tests/unit/schlag.test.mjs`). Bei 6/8, 5/8, 2/2 und ähnlichen zeigt das Tempo jetzt gleich den Schlag statt der Viertel, klingt aber wie bisher.

## Neu in 0.18.0

- **Übeabschnitt löschen** direkt an der Kachel über **⋯** oder langes Drücken, ebenso am Knopf unter **Üben → Takte**. Danach neun Sekunden lang **Rückgängig**, auch unter **Verwalten**; der Abschnitt kommt an dieselbe Stelle zurück. Verlässt man die Ansicht, bleibt er gelöscht. Geprüft bei 384×780 und 1096×1752 mit nachgestelltem Finger (`tests/e2e/loeschen.mjs`), nicht auf echten Geräten.
- **Kurze Kachelnamen**: Takte groß, darunter Untertitel oder Titel und Tempo. Eigene Namen bleiben. Mehr als sechs Abschnitte über **Alle … zeigen**.

## Neu in 0.17.0

- **Taktwechsel**: Jede Notenzeile wird nach gedruckten Taktangaben abgesucht (`js/erkennung/systems.py`, `scan_numbers`). Das dafür vorgesehene Modell von homr lief in der App bisher nicht, weil es im Browser nicht gefunden wurde. Geprüft an einer echten Seite mit acht Wechseln zwischen 5/4, 6/4 und C (alle richtig, keine Taktlänge mehr falsch), an einem vierstimmigen Chorsatz mit 3/4 und C und an drei weiteren Seiten ohne falsche Funde.
- **Mehrtaktpausen** bekommen die darüber gedruckte Zahl vom selben Modell.
- **6/8 statt 3/4**, wenn am Seitenanfang keine Taktart steht und punktierte Viertel den Schlag bilden (`guessCompound`).
- **Gespeicherte Stücke**: „Taktzahlen von der Seite lesen“ berichtigt auch die Taktarten. Von Hand passend gestellte Takte bleiben (`takeTimes`, `tests/unit/taktwechsel.test.mjs`).

## Neu in 0.16.0

- **Abschnittszeichen** (Studierziffern, Buchstaben) werden vom Bild gelesen (`js/marks.js`): im Rahmen, im Kreis, frei stehend nur als fortlaufende Reihe. Geprüft an einer echten Notenseite (alle 7 Zeichen am richtigen Takt) und an gemalten Seiten (`tests/e2e/abschnittszeichen.mjs`). Handschriftliche Zeichen und schlechte Fotos sind nicht geprüft.
- **Zählung je Satz**: Ein Schlussstrich am Zeilenende beginnt einen neuen Satz. Ein Fehler in einem Satz verschiebt andere Sätze mit bekannter Zählung nicht.
- **Taktzahlen nachträglich lesen** für gespeicherte Stücke mit Originalseite (`js/ui/reread.js`). Auf dem Prüfrechner rund 100 Sekunden je Seite, auf dem Tablet nicht gemessen.
- **Einkreisen beim Üben** (`js/ui/encircle.js`): Rechteck, freihand, Antippen, zwei Finger verschieben; danach nur Start und Abschnitt speichern (`tests/e2e/umkreis.mjs`). Nur mit nachgestellten Berührungen geprüft.

## Neu in 0.15.0

- **Takte üben direkt aus der Liste**: Knopf „Takte“ am Stück, Zahlen wie gedruckt eintippen (`js/ui/bars.js`).
- **Taktzahlen je Notenzeile** statt „Erster Takt“: Eine gedruckte Zahl an einer beliebigen Zeile genügt (`numberAt` in `core/model.js`). Fehlt der Erkennung ein Takt, gilt ab dieser Zeile die gedruckte Zahl.
- Das Lesen der gedruckten Taktzahlen brach nach 40 Sekunden ohne Ergebnis ab. Jetzt hat es mehr Zeit und behält, was gelesen ist. Vermutete Ursache für „Takt 1 - 54“ auf einem Tablet, dort nicht nachgemessen.
- Geprüft: `tests/unit/zaehlung.test.mjs`, `tests/e2e/zaehlung.mjs`.

## Neu in 0.14.1

- **Teilen**: Android ordnet geteilte Dateien nur nach dem Dateityp zu, nicht nach der Endung. Das Manifest nennt deshalb jetzt auch die allgemeinen Typen, unter denen MusicXML und Übetool-Stücke ankommen. Die Art wird am Inhalt erkannt (`js/shared.js`), mehrere und gemischte Dateien gehen.
- **Installieren**: Das Angebot des Browsers wurde meist verpasst, weil erst die Seite „Mehr“ darauf hörte. Jetzt ab dem Start (`js/install.js`), mit Hinweis auf der Startseite.
- Am PC Hineinziehen und Strg+V. Geprüft mit `tests/e2e/teilen.mjs` (384 und 1560 Pixel) mit einem nachgestellten Teilen-Vorgang. **Nicht geprüft: das Teilen-Menü auf einem echten Android-Gerät.**

## Neu in 0.14.0

- Belohnungen (freiwillig, ausschaltbar): Punkte, Etappenziele, eigene Ziele mit Termin, Übezeit und Ziele je Instrument, doppelte Minutenpunkte für ein Instrument, zwei Stile. Karikaturen selbst gezeichnet, verbreitete Musikerwitze in eigenen Worten. Im Testbrowser bei 384 und 1560 Pixeln Breite geprüft (`tests/e2e/belohnung.mjs`), Rechenregeln in `tests/unit/belohnung.test.mjs`.
- Übungen im Übeplan können ein Instrument tragen.

## Neu in 0.13.0

- **Mehrere Übesessions je Tag** im Übeplan. Pläne aus 0.12.0 bleiben erhalten; Übungen ohne Zuordnung zählen zur ersten Übesession (`tests/e2e/plan.mjs`).

## Neu in 0.12.0 (Übeplan)

- **Übeplan** für Tag und Woche, **Übetagebuch** mit denselben Kategorien (`core/plan.js`, `ui/plan.js`). Übesession mit Beginn und Dauer auf Kategorien aufteilen, Übungen frei eintragen, gespeicherte Stücke oder Übeabschnitte hinterlegen, Vorwoche übernehmen.
- Gespeichert als Einstellungen (`plan:`, `planSession:`, `planKategorien`, `planLauf`), daher auch in der Sicherung. Frühere Tagebucheinträge bleiben und stehen unter „Solostücke“, wenn das Stück an dem Tag nicht geplant war.
- Geprüft mit `tests/unit/plan.test.mjs` und `tests/e2e/plan.mjs` (384 und 1560 Pixel).

## Neu in 0.11.2

- Kürzerer Hinweis im Editor, damit die Knöpfe auf dem Handy beim Antippen nicht verrutschen.

## Neu in 0.11.1 (Takt hält nicht mehr fest)

- Ein gewählter Takt (auch nach „Nächste prüfen“ oder einem Tipp daneben) schaltete die Werkzeuge auf „Takt“ und sprang bei „Noten“ sofort zurück. Jetzt werden ganze Takte nur unter „Takt“ gewählt, „Noten“ und „Zeichen“ schalten immer um und beenden das Einkreisen. Tipps knapp neben eine Note treffen die Note (`tests/e2e/auswahl.mjs`).

## Neu in 0.11.0 (Bearbeiten auf dem Handy, Sprechen)

- **Mehrere**: Noten nacheinander antippen, ohne Wischen erreichbar. Nach einer Änderung bleibt die Ansicht an der Stelle. Nach dem Einkreisen mit dem Finger lässt sich sofort wieder schieben (`tests/e2e/auswahl.mjs`).
- Falsch gelesene Triolen: Geht ein Takt nicht auf, mit genau einer anderen Gruppe aber schon, wird sie angeboten (`core/tupletfix.js`). Bei mehreren Möglichkeiten kein Vorschlag, nie eine Änderung ohne Tipp.
- **Sprechen**: Änderungen diktieren oder schreiben (`core/command.js`), mit Anzeige und Rücknahme. Geprüft mit rund 60 Sätzen und nachgebildeter Spracherkennung (`tests/unit/befehl.test.mjs`, `tests/e2e/sprechen.mjs`), nicht mit echtem Mikrofon.

## Neu in 0.10.1 (Bögen, Pflichtangaben)

- Bögen über einen Zeilenwechsel richteten sich nach den Noten der falschen Zeile und schossen quer durch die Noten; der Teil am Zeilenende fehlte ganz, ebenso Gabeln über den Zeilenwechsel. Nachgestellt nach Michaels Bild und behoben (`tests/e2e/zeilenbogen.mjs`).
- Bögen, deren Ende beim Lesen fehlt, stehen nur noch im Editor (orange, bei den unsicheren Stellen). Sie machen die folgenden Töne nicht mehr gebunden.
- Triole in einem längeren Balken: Klammer zeigt, welche Noten dazugehören.
- „Erkanntes prüfen“: Instrument als Pflichtangabe oben, zuletzt benutzte Instrumente mit einem Tipp; „Ohne Titel“, „Kein Untertitel“, „Unbekannt“ direkt am Feld (`tests/e2e/angaben.mjs`).

## Neu in 0.10.0 (eine Seite aus einem langen Stück)

- „Teilen → Übetool“: PDF, Foto oder MusicXML aus einer anderen App übergeben. Geht nur mit installierter App auf Android. Geprüft mit nachgebildetem Teilen bis zum gelesenen Stück (`tests/e2e/seite.mjs`), nicht aus MobileSheets.
- PDF-Auswahl: Seite antippen, **Seite 7 lesen**. Keine Seite ist vorgewählt.
- Taktzählung des ganzen Stücks: Die gedruckten Nummern am Zeilenanfang werden gelesen und mit den erkannten Takten abgeglichen, erst zwei passende Zeilen gelten als sicher. Sonst fragt das Übetool nach. Laufen Druck und Zählung auseinander, nennt es die Zeile. Geprüft mit einem zwölfseitigen PDF, Seite 7 mit Takt 267 bis 288, sauberer Druck und nachgebildeter schiefer, verrauschter Scan mit 150 dpi (dort gelesen: 271, 275, 279). Beim schlechten Scan ging der Doppelstrich verloren, damit auch der Abschnitt D. Echte Scans ungeprüft.
- Nachträglich ändern: `tests/e2e/zaehlung.mjs`; vorhandene Übeabschnitte bleiben an ihrer Stelle.
- Abschnittsbuchstaben werden nicht gelesen: Den ersten Abschnitt der Seite einmal eintragen, danach zählt es nach Doppelstrichen weiter.

## Neu in 0.9.0 (Drucken und PDF)

- Menü ⋮ im Stück: Noten drucken, als PDF speichern, an eine andere App teilen, als MusicXML für MuseScore ausgeben. DIN A4 hoch oder quer, drei Notengrößen, Partitur, einzelne Stimme oder jede Stimme auf eigenen Seiten, auf Wunsch mit Stifteintragungen.
- Das PDF entsteht auf dem Gerät, ohne Internet. Die Seiten sind Bilder mit 300 Punkten je Zoll: gut zum Drucken und Lesen, Text darin ist nicht durchsuchbar.
- Geprüft mit 90 Takten und mit zwei Stimmen (`tests/e2e/ausgabe.mjs`): Seitenzahl in PDF und Druckansicht gleich, keine Zeile geteilt, Dateien mit einem anderen PDF-Programm geöffnet. Teilen nur nachgebildet; echter Drucker, MobileSheets und MuseScore nicht geprüft.
- Stimmnamen in der Partitur berühren die Klammer nicht mehr.

## Neu in 0.8.0 (Balken und Bögen)

- Balken von Hand trennen, verbinden, wieder automatisch; auch Sechzehntel mit Achteln und über den Schlag hinweg. Pausen und Viertel unterbrechen einen Balken.
- Bindebogen, Haltebogen, Gabel, Dynamik, Text und Silbe antippen und verschieben: mit dem Finger ziehen oder mit Knöpfen Note für Note. Bindebögen lassen sich wölben und auf die andere Seite legen. Bögen weichen jetzt Hälsen und Balken aus.
- Geprüft mit nachgebildeter Berührung (`tests/e2e/boegen.mjs`) bei 384×780 und 1560×780: Ziehen scrollt die Seite nicht, jeder Schritt lässt sich zurücknehmen.
- MusicXML: von Hand gesetzte Balken sowie die Seite von Bindebogen und Triolenziffer werden mitgegeben, die eigene Wölbung nicht. In MuseScore selbst nicht geprüft.
- Grenze: Bindebögen dürfen ineinander liegen, sich aber nicht kreuzen.

## Neu in 0.7.4 (Triolen und Sextolen)

- Behoben: Bei Noten mit Hals nach unten zeichnete die App die Triolenziffer unter die Balken, ohne dafür Platz zu lassen. Am Zeilenende stand sie dann scheinbar in der nächsten Zeile. Mit c'' d'' c'' nachgestellt; jetzt steht sie über den Noten, auf Wunsch darunter mit eigenem Platz.
- Vorhandene Noten zu Triole, Quintole, Sextole oder Septole zusammenfassen, alle Töne bleiben. Auch ungleiche Werte: Achtel und vier Sechzehntel unter einer 6. Taktlänge und Einsätze nachgerechnet.
- Ziffer antippen: nach oben oder unten, auf andere Noten setzen, auflösen. Geprüft mit nachgebildeter Berührung bei 384×780 und 1560×780.

## Neu in 0.7.3 (Zählweise hörbar)

- Fehler behoben: Bei ungleichen Gruppen wie 2+2+3 klang nur ein Schlag je Gruppe, und Rhythmen wurden auf die Gruppenlänge gestreckt.
- Alle Zählweisen von 4/8 bis 12/8 sowie 5/16 und 7/16 rechnerisch geprüft. 7/8 (drei Zählweisen), 5/8 und 5/4 an den tatsächlich ausgelösten Klicks gemessen: Achtel gleichmäßig, Betonung an der richtigen Stelle.

## Neu in 0.7.2 (gerade Referenztöne)

- Fehler behoben: Mehrfaches Tippen, während ein Klang noch lud, ließ einen zweiten Referenzton weiterlaufen. Nach einer Änderung von Kammerton oder Ton schwebten beide, der Ton pulsierte. Nachgestellt und geprüft mit `tests/e2e/doppelton.mjs`.
- Alle 14 Klänge mit je 21 Tonhöhen vom Kontra-E bis e‴ gemessen (`tests/e2e/referenz.mjs alle`): Lautstärke schwankt um weniger als 0,01 dB, keine fremden Frequenzen. Auch das Klavier ist als Referenz jetzt ein Dauerton. Der Lautsprecher eines echten Handys ist nicht gemessen.

## Neu in 0.7.1

- Startseite: eine Kachel Stimmgerät statt drei, einheitliche Bezeichnungen, drei farblich getrennte Bereiche.

## Neu in 0.7.0 (Startseite, Stimmgerät mit drei Aufgaben)

- Startseite: alle Kacheln geprüft, jede führt an die richtige Stelle. Passt bei 360×740, 800×1232 und 1560×780 ohne Scrollen auf den Bildschirm.
- Intonation: Oboentöne mit 0 und +20 Cent über ein nachgebildetes Mikrofon je Ton richtig ausgewertet, der letzte Verlauf bleibt nach Neuladen, die Aufzeichnung endet nach der gewählten Dauer von selbst. Oberfläche mit Aufzeichnungen bis 70 Sekunden geprüft, die Rechnung zusätzlich mit längeren Messreihen. Eine Aufzeichnung über mehrere Minuten auf einem echten Gerät ist nicht geprüft.

## Neu in 0.6.0 (Noten zuerst, ruhigere Farben)

- Üben neu gegliedert. Auf 384 × 780 Pixeln bekommen die Noten 553 Pixel Höhe (71 %); auf dem Bildschirmfoto aus dem Praxistest war es etwa ein Drittel der App-Fläche.
- Behoben: Die Tempoanzeige blieb nach dem Verstellen des Reglers stehen. Das Mischpult ragte im Expertenmodus rechts hinaus. Beim Stimmgerät überdeckten sich Kammerton und Knöpfe auf dem Handy (Fehler seit 0.5.2).
- Alle Ansichten auf 360, 384, 800 und 1280 Pixeln Breite vermessen: Nichts ragt hinaus, außer den seitlich verschiebbaren Werkzeugen im Editor. Tippflächen mindestens 44 Pixel; die Tonnamen im Stimmgerät sind auf 360 Pixeln Breite 41 breit und 46 hoch.
- Ungeprüft: Bedienung auf einem echten Gerät.

## Neu in 0.5.3 (App-Wechsel und zweite Seite)

- Jede gelesene Notenzeile und jede Teilrechnung der Zeilensuche wird sofort gespeichert. Mit einem echten vierstimmigen Chorsatz (zwei Fotos) im Testbrowser zweimal mitten im Lesen geschlossen: Die Erkennung lief nach dem Öffnen von selbst weiter und war nach 11 bis 17 Sekunden wieder an derselben Stelle. Ergebnis vollständig: 6 und 22 Takte.
- Behoben: Lagen zwei Seiten auf einem Foto, ging eine davon verloren. Solche Fotos werden jetzt geteilt. Geprüft mit fünf zusammengesetzten Doppelseiten (gerade, geneigt, hochkant, schmaler Bund) und vier Einzelseiten: vier geteilt, die um 3 Grad gekippte führt zur Nachfrage, keine Einzelseite falsch geteilt. Echte Fotos eines aufgeschlagenen Hefts sind ungeprüft.
- Takte je Seite und fast gleiche Seiten werden vor dem Speichern gemeldet. Schließt Android die App, während die Kamera offen ist, weist sie auf das fehlende Foto hin.
- Ungeprüft: ob ein echtes Android-Gerät dank Tonspur und Benachrichtigung im Hintergrund weiterrechnet. Weiterlesen nach dem Schließen hängt davon nicht ab.

## Neu in 0.5.2 (Seiten gegen Versehen geschützt)

- Ursache des Verlusts: Tippen neben das Fenster oder auf dessen Rand, Zurück-Taste, „Abbrechen“ und „Verwerfen“ schlossen das Fenster ohne zu speichern; der Papierkorb löschte sofort. Welcher Weg es auf dem Gerät war, ist nicht bekannt.
- Jetzt im Testbrowser geprüft: danebentippen, Rand, Esc, Neuladen, eine und alle Seiten entfernen und zurückholen, zurück aus dem Prüfen ohne erneutes Lesen, Entwurf nach dem Speichern leer. Die echte Zurück-Taste und die Kamera eines Android-Geräts sind ungeprüft.
- Auch andere Fenster mit Eingabefeldern schließen nicht mehr durch Danebentippen.

## Neu in 0.5.1 (PDF als Quelle)

- PDF hochladen, Seiten antippen oder eintippen, mit Fotos mischen. Geprüft im Testbrowser: zwölfseitiges PDF, gescanntes PDF, Scan mit JPEG 2000, Kennwortschutz (richtig, falsch, abgebrochen), beschädigte Datei.
- Ein digital erzeugtes Notenblatt (8 Takte) komplett durch die Erkennung: Titel, Komponist und 8 Takte gelesen, ein Takt mit unpassender Länge markiert. Echte PDFs von Verlagen sind ungeprüft.
- PDF.js 6.5.438 (Mozilla, Apache 2.0) liegt mit in der App, rund 3 MB.

## Neu in 0.5.0 (Chorfotos, mehrere Seiten, Übeabschnitte aus Text)

- Ursache, warum ein echter Chorsatz einstimmig ankam: Fasste die Erkennung die Notenzeilen einer Seite ungleich zusammen (zum Beispiel 4 und 12), las sie jede Zeile einzeln. Jetzt wird die Zeilenzahl je System aus der ganzen Seite, den Schlüsseln, den Taktstrichen und den übrigen Seiten bestimmt. Einzelne falsch gelesene Taktstriche werden am Rest des Systems ausgerichtet.
- Zwei echte Fotos eines vierstimmigen Chorsatzes (nicht im Repository): vier Stimmen, 28 Takte, Tenor eine Oktave tiefer, keine Taktlängenfehler. Töne mit dem Foto nur stichprobenartig verglichen.
- Dieselben Fotos durch die fertige App im Browser: Ergebnis Note für Note gleich wie im Prüflauf außerhalb des Browsers, 221 Sekunden für beide Seiten auf dem Prüfrechner. Dabei gefunden und behoben: Lesen einzelne Stimmen Taktart oder Tonart falsch, gilt jetzt die Mehrheit; eine fehlende Taktart wird aus mindestens vier gleich langen Takten ergänzt.
- Nachgestellte Seiten mit drei und vier Stimmen, auch ohne Klammer links: alle Töne in der richtigen Stimme.
- Mehrere Seiten: Kamera und Galerie gemischt, entfernen, umordnen; Seite 2 übernimmt die Zeilenzahl von Seite 1. Andere Aufteilung nachträglich ohne neues Foto wählbar.
- Übeabschnitte aus Text: Taktbereiche, Doppelstrich, Taktart, Abschnitt, Zeile, Seite und Zahlwörter als Logiktest; Eingabe mit Vorschau in 412×800 und 800×1280 geprüft. Zeilen und Doppelstriche gelten nur so weit, wie sie auf dem Foto erkannt wurden.
- Notenansicht zeigt bei Chorsätzen die ganze Partitur; beim Bearbeiten wird die Stimme oben gewählt.
- Grenze: Liedtext, Dynamik und Vortragstexte werden vom Foto nicht übernommen.

## Neu in 0.4.2 (Chorsatz als Klavier)

- Chorsätze klingen ohne weitere Einstellung als Klavier, mit einem Tipp als Gesang. Umschalten während des Spielens geprüft, Lautstärken und stumme Stimmen bleiben dabei erhalten. Ein vorher bei einer Stimme einzeln gewählter Klang bleibt, bis der gemeinsame Klang gewechselt wird.
- Lautstärke je Stimme, stumm schalten und Tempo während des Spielens geprüft, in 412×800 und 800×1232.

## Neu in 0.4.1 (Gesangsklänge)

- Quelle: VocalSet 1.2 (Zenodo, CC BY 4.0), 20 professionelle Stimmen. Je Stimmlage und Halbton bis zu vier Stimmen gemischt, auf „a“ und auf „u“, zusammen 212 Klänge, 7,5 MB.
- Umfang: Sopran 58 bis 82, Alt 51 bis 77, Tenor 45 bis 70, Bass 38 bis 65 (MIDI-Tonnummern). Die Aufnahmen sind im Mittel 1 bis 2 Halbtöne umgestimmt; bei einzelnen Stimmen an den Rändern bis 10, die tiefsten Basstöne sind daher am wenigsten echt.
- Gemessen: Stimmung im Mittel unter 3 Cent, höchstens 15 Cent daneben. Klangspektrum wie bei den Originalaufnahmen. Ob es natürlich genug klingt, kann nur das Ohr entscheiden.

## Neu in 0.4.0 (Chorsätze)

- Stimmen trennen: drei nachgestellte Fotos eines vierstimmigen Satzes (zwei Zeilen mit Klammer, zwei Zeilen mit Akkolade, vier Zeilen; schräg, Schatten, Rauschen) durch die Notenerkennung geschickt. Alle 97 Töne standen mit richtiger Höhe, Lage und Dauer in der richtigen Stimme. Gemeinsame Hälse, Einklänge und Oktavlage des Tenors sind als Logiktest geprüft. Echte Chorfotos sind ungeprüft.
- Mischpult: Pegel jeder Stimme am Ausgang gemessen für alle gleich, hervorheben, nur diese, weglassen und stumm, auch während des Abspielens.

## Neu in 0.3.3 (Updates ohne Tippen, Tempowechsel)

- Updates: 0.2.1, 0.3.0, 0.3.1 und 0.3.2 wechselten im Testbrowser ohne Tippen nach etwa 5 Sekunden auf 0.3.3, auch wenn 0.3.2 schon mit leerem Knopf wartete. Stücke, Aufnahmen, Einstellungen und Übesitzungen danach unverändert. Laufendes Metronom und offene Bearbeitung wurden nicht unterbrochen. Auf echten Geräten ungeprüft; bei langsamem Internet dauert es länger.
- Metronom, Taktfolge: eigenes Tempo je Abschnitt, auf jeder Kachel sichtbar. Klickabstände bei 120 → 240 → 120 und beim allmählichen Übergang auf unter 1 ms genau gemessen. Verschieben und Löschen von Abschnitten ändert kein Tempo.

## Neu in 0.3.2 (Rückmeldungen vom Handy)

- Einheitliche Bezeichnung der Stücke, gezielte Fragen nach fehlenden Angaben, Eingabe per Tastatur oder Mikrofon. Mit nachgebildetem Diktat geprüft, auch der Fall ohne Internet. Echtes Diktat auf Android ist ungeprüft.
- Vorhandene Stücke bekommen den neuen Anzeigenamen; Noten, gespeicherte Angaben, Datum und Namen der Übeabschnitte bleiben unverändert (geprüft).
- Stimmgerät: Anzeige über die ganze Kartenbreite, Tonname darin, Meldung und Startknopf nebeneinander, Ton zum Mitstimmen in einer Zeile mit ♭ und ♯.
- Menü ☰ mit gezielter Update-Suche: aktuell, neue Version und Neuladen geprüft.

## Neu in 0.3.1 (Klang)

- 1015 statt 317 Aufnahmen. Tuba, Horn, Klarinette, Oboe, Querflöte, Trompete, Posaune und Fagott haben jetzt fast für jeden Halbton eine eigene Aufnahme, meist in leise, mittel und laut (Quelle: University of Iowa, Musical Instrument Samples).
- Lücken: Tuba 61, Posaune 35, 36 und 38 (MIDI-Tonnummern) sowie Töne außerhalb des aufgenommenen Umfangs werden aus dem nächsten Ton umgestimmt. Horn: Zwischen C und h fehlt „leise“, zwischen c und h auch „mittel“; dort füllen ältere Aufnahmen auf. 19 unbrauchbare Tuba-Aufnahmen wurden aussortiert, der Ton kommt dann aus einer anderen Lautstärke oder vom Nachbarton.
- Behoben: Beim Hinweis „Eine neue Version ist da“ war die Schrift auf dem Knopf unsichtbar, und der Offline-Status blieb nach einem Update bei „Wird geladen, 100 %“ stehen.
- Saxophon und Klavier: unverändert höchstens 2 Halbtöne Abstand.
- Lange Töne: Pegelschwankung in der Schleife im Mittel höchstens 0,9 dB (vorher bis 3,1 dB).

- Erkennung: Die neuen Aufnahmen stammen von anderen Musikern und zeigten eine Schwäche. Ansätze, die kurz stocken (tiefe Tuba), in die Tonhöhe rutschen (Horn) oder zuerst in der falschen Oktave ansprechen (Flöte), zählten als zwei Töne, und richtige Töne wurden rot. Im Messlauf mit neun Profilen sanken die Fehlurteile von 51 auf 5 von 1932 Tönen, ein Teil davon durch sauberer geschnittene Aufnahmen. Die übrigen 5 betreffen die Tuba bei Tempo 140.

## Neu in 0.3.0 (erster Praxistest)

- „Fehlt“ trotz richtig gespielter Töne, Stufen bleiben stehen: Ursache war ein Fehler. Bei Durchläufen über 45 Sekunden wurden die ersten erkannten Töne vergessen und nachträglich als fehlend gewertet. Nachgestellt mit 26 Takten bei Tempo 60 (104 Sekunden) und sehr leisem Signal: 93 von 93 Einsätzen richtig, Stufe steigt. Zusätzlich passt sich die Eingangsschwelle jetzt an die Umgebung an.
- Nötige Trefferquote: Leicht 70 %, Mittel 80 %, Schwer 90 % (vorher immer 90 %). Selbst geänderte Werte bleiben.
- Notenansicht: 90 Takte bei Tempo 240 in 800×1232 und 412×800, Scrollen und Umblättern: die laufende Stelle war immer ganz sichtbar. Wischen und Tippen mit nachgebildeter Berührung geprüft.
- Einkreisen: mit Maus, nachgebildetem Stift und Finger; Löschen und Rückgängig für jedes Zeichen.
- Kopfzeile vom Foto: an einem sauberen Beispielbild Überschrift, Komponist, Tempo richtig. Auf echten Fotos ungeprüft, daher immer Vorschlag zum Bestätigen.
- Klang: 317 statt 144 Aufnahmen, je nach Instrument zwei bis vier Lautstärkestufen; Dynamikzeichen und Gabeln werden hörbar. Nicht jeder Halbton hat eine eigene Aufnahme: Der Abstand beträgt bei Saxophon und Klavier 2, bei der Tuba höchstens 5 Halbtöne, dazwischen wird die nächste Aufnahme umgestimmt.
- Dauerton: Pegelschwankung bei der Tuba 0,4 dB statt 4,5 dB, Klarinette, Horn und Oboe höchstens 0,13 dB.

## Abgleich: Erinnerung und beste Fassung (0.67.0)

- `tests/unit/fassung.test.mjs`, `tests/e2e/fassungen.mjs`: drei Stücke auf beiden Geräten getrennt angelegt, Wahl am Tablet gilt über dieselbe Verbindung auch am Handy, Übeplan und Abschnitte ziehen mit, Erinnerung, Ignorieren, doppelte Änderung, „Später“. **Ungeprüft: zwei echte Geräte in einem echten WLAN.**

## Abgleich: Verbindung und Führung (0.70.0)

- Anlass: Am 02.01.2027 kam zwischen Michaels Tablet und Handy keine Verbindung zustande, selbes WLAN, ohne VPN. **Ursache nicht bewiesen.** Möglich: Ab Android 17 braucht Chrome eine eigene Erlaubnis für Geräte im Heimnetz.
- Zwei getrennte Netzwerkumgebungen auf einem Rechner (192.168.178.20 und .21): Verbindung steht, auch wenn die Antwort erst nach 40 Sekunden gelesen wird, und auch ohne Kamerafreigabe.
- `tests/e2e/abgleich.mjs`: nächster Schritt für beide Geräte, falscher und alter Code, Antwort per QR-Scanner im selben und in einem zweiten Fenster, Fehlerseite, vergrößerte Ansicht. `tests/unit/abgleich.test.mjs`: WLAN-Adresse zuerst, Mobilfunk raus.
- **Ungeprüft: echte Geräte, Android 17, das Erlaubnisfenster von Chrome auf Android.**

## Leeres Fenster „Welche Fassung bleibt?“ (0.70.1)

- Der Hinweis „gibt es doppelt“ wurde nach dem Löschen am Ende des Abgleichs nicht erneuert. Nachgestellt und behoben, `tests/e2e/fassungen.mjs`.

## Takte gleichmäßig auf Zeilen verteilt (0.73.0)

- Anlass: Im Übeausschnitt standen Takt 57 und 60 allein in ihrer Zeile, die übrigen zu zweit. Die Marke lief dort etwa doppelt so schnell.
- Übeansicht: je Zeile gleich viele und gleich breite Takte, auch in der letzten, kürzeren Zeile. Noten stehen im Abstand ihrer Dauer. Halb so lange Takte sind halb so breit. Regeln in `app/js/core/gleichmass.js`.
- Ausnahme: Sehr dichte Takte bekommen mehr Platz, wenn die Noten sonst aneinanderstoßen. Enge Vorzeichen und der Taktstrich verschieben einzelne Noten um wenige Pixel.
- Notenblatt, Bearbeiten und Druck behalten die Zeilen des Originals. „Zeile 3“ meint weiter die Zeile auf dem Blatt, wenn es ein Foto gibt.
- Anmerkungen merken sich zusätzlich den Zeitpunkt im Takt. Ältere werden beim Anzeigen umgerechnet, Gespeichertes bleibt unverändert.
- `tests/e2e/gleichmass.mjs` (800×1232, 1232×800, 384×780), `tests/unit/gleichmass.test.mjs`. **Ungeprüft: echtes Tablet.**
