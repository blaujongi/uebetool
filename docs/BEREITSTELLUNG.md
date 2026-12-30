# Bereitstellung

Die App ist ein Ordner mit statischen Dateien (`app/`). Jeder Webspace mit **https** genügt. Ohne https gibt der Browser weder Mikrofon noch Offlinebetrieb frei.

## GitHub Pages (vorgesehen)

1. Der Zweig `gh-pages` enthält den fertigen Inhalt von `app/`.
2. Projekt öffentlich schalten: **Settings → General → Danger Zone → Change repository visibility → Change to public**. Bei kostenlosen Konten geht Pages nur mit öffentlichem Projekt.
3. **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: gh-pages, Ordner / (root) → Save**.
4. Nach ein bis zwei Minuten ist die Adresse `https://<konto>.github.io/<projekt>/` erreichbar.

Grenzen von GitHub Pages laut GitHub: Seite höchstens 1 GB, etwa 100 GB Datenverkehr im Monat als Richtwert. Die App belegt rund 230 MB. Eine Person, die auch die Fotoerkennung lädt, verbraucht das einmal; der Richtwert reicht damit für rund 400 vollständige Erstinstallationen im Monat.

## Neue Version veröffentlichen

1. Versionsnummer in `app/js/version.js` erhöhen.
2. `node tools/build-sw.mjs` schreibt Dateiliste und Prüfsummen für den Offlinebetrieb.
3. Inhalt von `app/` auf den Zweig `gh-pages` übertragen: `sh tools/publish.sh`.

Geräte melden beim nächsten Öffnen mit Internet „Eine neue Version ist da“. Stücke, Aufnahmen, Profile und Einstellungen bleiben erhalten, weil sie getrennt von den Programmdateien in der Browser-Datenbank liegen. Voraussetzung: Die Adresse bleibt dieselbe. Bei einem Umzug vorher **Mehr → Sicherung speichern**.

## OneDrive

`CLIENT` in `app/js/onedrive.js` ist die Anwendungs-ID aus der Registrierung bei Microsoft Entra (öffentlich, kein Geheimnis). Leer heißt: OneDrive wird nirgends angeboten. Registrierung: nur persönliche Konten, Plattform „Single-page application“, Umleitungsadresse genau `https://blaujongi.github.io/uebetool/`, Rechte `Files.Read` und `Files.ReadWrite.AppFolder`. Anmeldungen dieser Art gelten laut Microsoft höchstens 24 Stunden.

## Eigener Erkennungsdienst (freiwillig)

Voreingestellt läuft die Notenerkennung vollständig auf dem Gerät. Wer einen Dienst betreibt, trägt dessen Adresse in `app/config.json` als `omrUrl` ein. Die App zeigt dann vor dem Senden einen Hinweis auf die Onlineverarbeitung. Zugangsschlüssel bleiben auf dem Server.
