# LISSY · FAM-Weihnachtsbaum

Der echte Baum startet leer. Die Probe hat ihre eigenen, erfundenen Daten. Beide Ansichten verwenden denselben Baum und dieselben Schmuckgrafiken. Eine Probe verbraucht keine Bits und verändert den echten Baum nie.

| Ansicht | Lokaler Link | Funktion |
| --- | --- | --- |
| Interaktive Probe | [Probebaum](http://localhost:3417/probe) | Zeit von 0 bis 8 Stunden, 0 bis 2.000 Beispiel-Cheers, einzelne Motive per Klick ergänzen |
| Öffentliche Seite | [Community-Baum](http://localhost:3417/) | Anhänger per Hover, Fokus oder Antippen erkunden. Klick fixiert den Verlauf. Katalog für die Großansicht öffnen |
| Regie | [Admin-Dashboard](http://localhost:3417/admin) | Twitch, OBS, Beginn, Pause, Preise, Namen, manuelle Ergänzungen und Finale |
| Transparente Browserquelle | [Overlay](http://localhost:3417/overlay) | Für den Stream den schnelleren Link aus der Regie kopieren |
| OBS-Probe | [Probe-Overlay](http://localhost:3417/probe-overlay) | Der Button „OBS-Ansicht“ auf der Probeseite übernimmt die gewählte Simulation |

## Lokal starten

Auf dem eingerichteten Rechner genügt `npm start` im Projektordner. Die lokale Konfiguration liegt in `.env.local`, die SQLite-Datei in `.fam/baum.sqlite`. Den laufenden Server mit Strg+C beenden, falls er im eigenen Terminal läuft. Bei einer frischen Kopie mit Node.js ab 22.13 zuerst Folgendes ausführen.

```sh
npm ci
npm run setup
npm start
```

Der Einrichtungsdialog fragt nach Benutzername und Passwort. Er legt den Passwort-Hash und zwei zufällige Schlüssel an. Er überschreibt keine vorhandene Datei. Die lokale Regie immer über `http://localhost:3417/admin` öffnen, damit die Adresse zu APP_URL passt. Eine lokale Twitch-Verbindung ist absichtlich deaktiviert. Manuelle Einträge funktionieren ohne Twitch.

## Auf Vercel veröffentlichen

1. Das GitHub-Repository als eigenes Vercel-Projekt importieren. Vercel verwendet die Einstellungen aus `vercel.json` mit dem Framework „Other“, `npm run build`, Ausgabeverzeichnis `public` und [Node.js Functions](https://vercel.com/docs/functions/runtimes/node-js) in Frankfurt. Auch die Build-Abhängigkeit Sharp installieren. Das reine Verzeichnis `public` enthält keine API.
2. Eine eigene PostgreSQL-Datenbank in der Nähe der Functions anbinden. Die vom Anbieter gelieferte gepoolte TLS-Verbindungsadresse als `DATABASE_URL` setzen. Alternativ wird `POSTGRES_URL` erkannt. Die App legt beim ersten Zugriff die Tabellen `fam_state`, `fam_events` und `fam_access` an. Vorschau-Deployments von Produktionsdaten und -schlüsseln trennen.
3. Die endgültige HTTPS-Adresse als `APP_URL` ohne Pfad hinterlegen, zum Beispiel `https://baum.example.org`. Eine stabile Produktionsadresse mit vercel.app funktioniert ebenfalls. Wer `/admin` über eine weitere Projektdomain aufruft, wechselt vor dem Login automatisch zur Regie auf `APP_URL`. Der öffentliche Baum bleibt unter jeder verbundenen Domain erreichbar. Die Twitch-Callback-URL muss direkt auf `APP_URL` liegen.
4. Über `npm run setup -- --production` ein eigenes Produktionspasswort und neue Schlüssel einrichten. Die vier Werte aus `.env.production.local` einzeln in den Vercel-Projekteinstellungen als Produktionsvariablen setzen. Die Datei weder hochladen noch einchecken.
5. Die Adressen der eigenen Datenschutzerklärung und des Impressums unter `PRIVACY_URL` und `IMPRINT_URL` setzen. Die Community-Seite verlinkt HTTPS-Adressen im Fußbereich. Vor Veröffentlichung die Web- und kommerziellen Nutzungsrechte der bereitgestellten Schriften prüfen, insbesondere bei Akira Expanded Demo.
6. Produktion deployen und `/admin` auf der eingetragenen Domain öffnen. Die Regie muss PostgreSQL als Speicher anzeigen. Änderungen an Vercel-Variablen erfordern ein neues Deployment.

Vercel ruft `/api/cleanup` einmal täglich auf. Der Zeitplan `0 3 * * *` entspricht dem [Cron-Limit des Hobby-Tarifs](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing). Vercel kann den Job in diesem Tarif zwischen 03:00 und 03:59 Uhr UTC ausführen. Für die Bereinigung muss [CRON_SECRET](https://vercel.com/docs/cron-jobs/manage-cron-jobs) in der Produktionsumgebung gesetzt sein. Vercel sendet den Wert automatisch als Bearer-Token. Den ersten erfolgreichen Aufruf in den Logs prüfen. Twitch-Zustellungen und die Anzeige des Baums laufen unabhängig davon.

| Variable | Verwendung |
| --- | --- |
| ADMIN_USER, ADMIN_HASH | Login und gesalzener scrypt-Hash. Der Server erwartet das Format aus dem Setup |
| APP_KEY | 64 Hex-Zeichen. Schützt Sitzungen, OBS-Link, EventSub-Signatur und gespeichertes Twitch-App-Secret. Stabil halten und getrennt sichern |
| CRON_SECRET | Zweiter zufälliger Schlüssel für die Bereinigung |
| APP_URL, DATABASE_URL | Öffentliche Basisadresse und PostgreSQL-Zugang |
| TWITCH_CLIENT_ID, TWITCH_CLIENT_SECRET | Optional als Paar anstelle der Eingabe in der Regie. In der Regie gespeicherte Werte haben Vorrang |

## Twitch einrichten

1. In der [Twitch Developer Console](https://dev.twitch.tv/console/apps) eine vertrauliche Anwendung für den Kanal anlegen. Unter **Regie → Twitch** die angezeigte OAuth-Weiterleitungsadresse kopieren und exakt bei Twitch eintragen. Sie endet auf `/api/twitch`.
2. Client-ID und Client-Secret in der Regie speichern oder als Umgebungsvariablen setzen. Das über die Regie eingegebene Secret wird mit AES-256-GCM verschlüsselt gespeichert. Der Browser erhält es beim Abruf des Dashboards nicht zurück.
3. „Twitch verbinden“ wählen und als Kanalinhaber den Zugriff `bits:read` erlauben. Die App prüft die Autorisierung und richtet [channel.cheer](https://dev.twitch.tv/docs/eventsub/reference/channel) per App-Token ein. Das Webhook-Ziel endet auf `/api/eventsub` und muss [öffentlich über HTTPS auf Port 443](https://dev.twitch.tv/docs/eventsub/handling-webhook-events/) antworten. Twitch prüft es automatisch. Diese URL gehört nicht ins OAuth-Feld.
4. In der Regie den Status prüfen. Erst bei „Verbunden“ ist das Abo aktiv. Bei einer Störung den Status erneut prüfen. Vor einem Wechsel der Domain, des APP_KEY oder der Twitch-App das bisherige Abo trennen und danach neu verbinden.

## Ablauf am Streamtag

- Vorab mit `/probe` die Dichte und die Motive ansehen. Im Tab **Schmuck & Bits** die tatsächlichen Schwellen einstellen. Der Probebaum verwendet immer die Standardwerte.
- In der Regie den OBS-Link kopieren und in OBS als [Browserquelle](https://obsproject.com/kb/browser-source) mit **720 × 1.080 px und 30 fps** anlegen. Der Hintergrund ist transparent. Der Link enthält einen Leseschlüssel im URL-Fragment und gehört nur in die Regie. Als Community-Link die Startseite ohne Zusatz teilen.
- Ausblenden in der Regie testen. Die OBS-Vorschau in der Regie bleibt zur Kontrolle sichtbar. Alternativ in OBS die Quelle per Auge oder Hotkey ein- und ausblenden. Bei Ausfall der Verbindung zeigt das Overlay den letzten Stand.
- Optional auf einem separaten Testbaum manuell einen Anhänger ergänzen und in allen Ansichten prüfen. Manuelle Einträge zählen am echten Baum mit. Einen Probebestand nur vor der Aktion und nach Kontrolle zurücksetzen. Das Leeren ist dauerhaft, deaktiviert öffentliche Details und behält die Stufen sowie die Twitch-Verbindung.
- **Aktion starten** aktivieren. Vor dem Start und während einer Pause eingehende Cheers werden verworfen. Um den Baum im Stream auszublenden und weiter zu sammeln, ausschließlich die Sichtbarkeit ändern. Die Aktion hat kein automatisches Ende. Die Uhr zählt ab dem ersten Start einschließlich Pausen.
- Zum Abschluss bei sichtbarem Baum und aktiven Effekten das Finale auslösen. Danach pausieren und prüfen, ob alle erwarteten Einträge angekommen sind. Fehlende Cheers lassen sich manuell nachtragen. Twitch garantiert über diesen Ablauf keine nachträgliche vollständige Liste.
- Regie bei Streamende abmelden. Eine Sitzung dauert maximal zwölf Stunden. Beim Trennen des Twitch-Kanals entfernt die App die gespeicherten Namen.

## Wie sich der Baum füllt

Jeder einzelne Cheer erzeugt den Anhänger für die höchste erreichte Stufe. Kleinere Cheers werden nicht addiert. Änderungen an den Preisen gelten nur für neue Anhänger. Der Baum verteilt die ersten 180 regulären Anhänger über die Äste und legt dann weitere Schichten darüber. Pro Position bleiben die neuesten drei sichtbar. Ab dem 541. regulären Beitrag bleiben die älteren im anklickbaren Verlauf erhalten. Die goldene Spitze hat einen eigenen Verlauf und leuchtet bei erneuter Auslösung wieder auf. Bis 2.000 Beiträge kommen in 13 Stufen Lichter, Girlanden und Glanzpunkte hinzu.

| Ab Bits | Schmuck | Ab Bits | Schmuck |
| ---: | --- | ---: | --- |
| 50 | Schneeflocke | 750 | Bierkugel |
| 100 | Glaskugel in vier Farben | 1.000 | Festtagskugel |
| 150 | Herz | 1.500 | LISSY-Badge |
| 200 | Musiknote | 2.000 | Foto-Emote |
| 250 | Goldstern | 2.500 | Schneemann |
| 300 | Samma | 3.500 | LISSY-Schriftzug |
| 350 | Pfeffi | 5.000 | Goldglocke |
| 400 | Blitz | 7.500 | Animiertes Regenbogenherz |
| 450 | Zuckerstange | 10.000 | Kack-Haufen |
| 500 | Waschi | 20.000 | Goldenes L |
| 600 | Flirt | | |

## Namen und Moderation

Die öffentliche Seite zeigt anfangs nur Motive, Stufen und den Verlauf ohne persönliche Angaben. **Namen, Bits & Uhrzeit veröffentlichen** gilt nach dem Einschalten für alle künftigen nicht anonymen Cheers mit Namen. Die App holt keine individuelle Einwilligung ein. Vor dem Einschalten die Freigabe zur Veröffentlichung, [Twitch-Bedingungen](https://legal.twitch.com/en/legal/developer-agreement/), [Bits-Richtlinie](https://legal.twitch.com/en/legal/bits-acceptable-use/) und Datenschutzhinweise klären. Die Community-Seite ist frei zugänglich.

Die Namenssuche führt direkt zum Anhänger. Die angezeigte Uhrzeit entspricht der Benachrichtigung in der Zeitzone Europe/Berlin. Anonyme Cheers bleiben anonym. Chattexte und Twitch-Nutzer-IDs der Cheerenden werden nicht gespeichert. Die Regie kann einzelne Namen entfernen oder alle gespeicherten Namen durch Ausschalten der Option löschen. Eine erneute Aktivierung stellt sie nicht wieder her. Aktualisierte Clients übernehmen die Änderung bei der nächsten Synchronisation.

Alle Cheers am aktuellen Baum bleiben bis zum manuellen Zurücksetzen gespeichert, auch wenn ihr die Aktion zwischen Streams pausiert. Die tägliche Bereinigung entfernt ausschließlich abgelaufene Regie-Sitzungen und Anmeldeversuche. Die Regie zeigt die letzten 100 Beiträge an und durchsucht bei einer Namenssuche den gesamten Baum.

Öffentlich freigegebene Namen, Beträge und Zeitpunkte sind ohne Zeitlimit sichtbar. Top-Schmücker, Suche und die optionale Namensliste im PNG berücksichtigen alle weiterhin freigegebenen Beiträge. Eine Anonymisierung, das Abschalten der Namensanzeige oder das Trennen bzw. der Widerruf der Twitch-Verbindung kann Namen dauerhaft entfernen. Der Detail-Endpunkt liefert keine öffentlich cachebaren Antworten.

## Betrieb und Tests

Die Web-App verwendet HTML, CSS, JavaScript und einen gemeinsamen Renderer für Regie, Website und OBS. Der Server verarbeitet gültige, signierte Twitch-Nachrichten in Datenbanktransaktionen und zählt eine Zustell-ID nur einmal. Die öffentlichen Baumdaten enthalten pro Cheer ein Zeichen für Motiv und Farbe. Die Website fragt ungefähr alle zehn Sekunden nach Änderungen. Vercel darf den allgemeinen Baumstand zwei Sekunden zwischenspeichern. Das öffentliche Overlay aktualisiert alle vier Sekunden, die Regie-URL für OBS etwa jede Sekunde. Twitch-Zustellung und Stream-Latenz kommen hinzu.

Bei 2.500 durchgehend geöffneten Community-Seiten über acht Stunden ergeben sich rechnerisch etwa 7,2 Millionen Abfragen des Baumstands vor Cache-Effekten. Das ist ein Lastszenario, keine Vorhersage für 2.500 Twitch-Zuschauer. Freigegebene Namen verursachen zusätzliche ungecachte Detailabfragen bei Änderungen. Vor dem Stream Vercel-Verbrauch, PostgreSQL-Pool und Webhook-Fehler im Blick behalten. Die lokalen Tests ersetzen keinen achtstündigen Produktionstest.

- `npm test` prüft Platzierung, Speicherung, Zugriff, Moderation und simulierte Twitch-Zustellungen.
- Mit `FAM_TEST_PG_URL` für eine separate Testdatenbank prüft der Lauf auch PostgreSQL mit parallelem Kaltstart, 400 Zustellungen, Dubletten und Rollback. Der Test legt ein eigenes Schema an und entfernt es anschließend.
- `npm run build` erzeugt WebP-Bilder und die statischen Seiten in `public`.
- [Grafiken und Prompts](demo/assets/README.md) und [ursprüngliche Machbarkeitsstudie](STUDIE.md) sind im Projekt enthalten. Die Studie beschreibt den früheren Prototyp.
