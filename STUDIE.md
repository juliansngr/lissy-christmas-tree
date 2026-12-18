# FAM · Der Weihnachtsbaum im Livestream

> Historischer Entwurf vor der Umsetzung. Die gebaute Version nutzt 180 Plätze mit bis zu drei sichtbaren Anhängern pro Platz, 21 Stufen einschließlich der goldenen Spitze. Für Betrieb, Datenschutzfunktionen und aktuelle Technik gilt die [Startanleitung](README.md).

Technische Machbarkeitsstudie · 18. Dezember 2026 · 8 Stunden · ab 2.500 Zuschauern

## Ein Baum für den ganzen Stream

**Technisch machbar.** Wir empfehlen einen gemeinsamen Baum mit 64 wechselnden Schmuckplätzen und einer eigenen Spitze. Die ersten acht Plätze stehen sofort bereit. Alle acht Minuten kommt ein Platz hinzu. So bleibt auch nach einer Welle von Cheers noch Luft für das Finale.

### Was die Community erlebt

Der erste Cheer ab 50 Bits schmückt die leere Tanne. In OBS leuchtet der betroffene Ast kurz auf. Auf der frei zugänglichen Website lässt sich derselbe Baum per Maus oder Touch erkunden. Wer einen früheren Anhänger sucht, öffnet den Verlauf am Ast. Namen, genaue Zeiten und Einzelbeträge bleiben bis zur Freigabe der Datennutzung ausgeschaltet.

### Was schon funktioniert

[Die lokale Vorschau](demo/index.html) zeigt mit fiktiven Daten sechs Stunden eines lebhaften Streams. Mit „Leerer Baum“ startet ihr bei null. Wählt ein Motiv für einen Test-Cheer oder stellt unten die Menge und die Streamzeit ein. „OBS-Ansicht“ öffnet eine transparente Momentaufnahme. Die Dateien laufen nach dem Öffnen direkt im Browser.

### Was noch fehlt

**Für den Sendebetrieb** fehlen Twitch-Anbindung, Datenbank, Veröffentlichung, Moderation und eine Generalprobe. Für die reduzierte Live-Version schätzen wir 12 bis 18 Arbeitsstunden bei vorhandenen Zugängen. Die öffentliche Namensanzeige braucht eine gesonderte Prüfung.

## Neun Stufen für den Baumschmuck

Pro Cheer zählt die Gesamtzahl der Bits in dieser einen Nachricht. Es gilt die höchste erreichte Stufe. 499 Bits ergeben einen Goldstern, 500 eine Zuckerstange. Mehrere kleine Cheers werden nicht addiert. Unter 50 Bits bleibt der Baum unverändert.

| Bits je Cheer | Motiv | Wirkung im Stream |
| --- | --- | --- |
| 50 bis 99 | Schneeflocke | Kleine helle Form mit eisblauem Schimmer |
| 100 bis 249 | Glaskugel | Rubinrot, Türkis, Honiggold oder Rosa |
| 250 bis 499 | Goldstern | Facettierter Stern direkt am Zweig |
| 500 bis 999 | Zuckerstange | Rot-weiße Streifen und kurzes Pendeln |
| 1.000 bis 2.499 | Festtagskugel | Nachtblaues Glas mit Goldverzierung |
| 2.500 bis 4.999 | Schneemann | Eigene Figur mit Hut und rotem Schal |
| 5.000 bis 9.999 | Goldglocke | Glanzlicht wandert über das Metall |
| 10.000 bis 19.999 | Eiskristall | Kurzes blaues Funkeln über den Ästen |
| ab 20.000 | Baumspitze | Ein fester Stern über der Tanne |

### Der Stern bleibt etwas Besonderes

Der erste Cheer ab 20.000 Bits setzt den Stern. Jeder weitere ab dieser Schwelle lässt ihn erneut aufleuchten und erhält einen Eintrag am selben Stern. Bei gleichzeitigem Eingang zählt die in der Datenbank vergebene Reihenfolge. Bleibt die Spitze leer, schließt eine gemeinsame Lichtwelle den Stream ab.

### Gestaltung und Dateien

Die Vorschau enthält eine freigestellte Tanne mit Holzfuß (1.024 × 1.536 Pixel), eine Winterlandschaft und neun skalierbare SVG-Motive. Das Licht wird bei 1, 25, 100 und 250 qualifizierten Cheers dichter. Für die Sendung fehlen noch die individuellen Bewegungen, eine Lichtwelle fürs Finale und die Prüfung auf hellem und dunklem Videobild. Für die Website die PNGs als WebP optimieren und die Originale aufbewahren.

**Vorab prüfen** · Die Kanalgrenzen für einen Cheer und ein einzelnes Cheermote müssen 50 Bits zulassen. Vor der Ankündigung die 20.000er-Stufe simulieren und prüfen, welche Beträge die Eingabe im Kanal zulässt.

Quellen · [Twitch: Cheer-Einstellungen](https://help.twitch.tv/s/article/cheering-for-partners-affiliates?language=en_US) · [Twitch: Cheer-Nachrichten](https://help.twitch.tv/s/article/guide-to-cheering-with-bits?language=en_US)

## Wie voll wird der Baum?

Die Zuschauerzahl sagt wenig darüber aus, wie oft einzelne Menschen cheeren. Wir rechnen mit drei Szenarien und verteilen die Cheers gleichmäßig über acht Stunden. Die Bilder zeigen den Verlauf bei 500 Cheers. Der Stern ist im Beispiel bewusst gesetzt.

| Szenario | Rechnung | Cheers | Nach 1 h | Nach 4 h | Nach 8 h |
| --- | --- | --- | --- | --- | --- |
| Ruhig | 50 Personen × 2 | 100 | 12 | 37 | 64 |
| Lebhaft | 125 Personen × 4 | 500 | 15 | 37 | 64 |
| Großer Andrang | 250 Personen × 8 | 2.000 | 15 | 37 | 64 |

Die drei rechten Spalten zählen belegte Plätze ohne Spitze. Wir nehmen 2 %, 5 % und 10 % von 2.500 Personen als Beteiligung an. Über acht Stunden können weit mehr unterschiedliche Zuschauer einschalten. Für eine genauere Planung hilft die Cheer-Historie vergleichbarer Streams.

### Jeder Ast hat einen Verlauf

Zu Beginn sind acht Plätze frei und keiner belegt. Alle acht Minuten kommt ein Platz hinzu, der letzte nach 7 Stunden und 28 Minuten. Freie Plätze füllen sich erst beim nächsten passenden Cheer. Daher sind nach vier Stunden im Versuch 37 von 38 möglichen Plätzen belegt.

Ist alles belegt, wechselt der am längsten unveränderte Platz zum neuen Motiv. Die bisherigen Beiträge bleiben dort aufrufbar. Bei 2.000 Cheers hat der längste Verlauf 73 Einträge. Die Namenssuche der Demo springt direkt zum Eintrag. Ohne Namensfreigabe helfen Motiv und Zeitabschnitt beim Eingrenzen.

### Wenn alle gleichzeitig cheeren

Der lokale Extremtest mit 2.000 Ereignissen in Sekunde null ergibt acht sichtbare Plätze mit je 250 Einträgen. Im Live-Betrieb mehrere Effekte in einem kurzen Lichtimpuls bündeln, etwa „+42 Cheers“. Der Stand wird sofort aktualisiert, der Stern erhält Vorrang. Die Modelltests prüfen nur die Platzvergabe, keine Serverlast.

Quellen · [Modell im Projekt](demo/modell.js) · [Sieben Tests mit node --test tests/modell.test.js](tests/modell.test.js)

## Vom Twitch-Chat bis zu OBS

**Empfehlung** · Next.js mit TypeScript auf Vercel, Node.js Route Handler für Twitch und Neon Postgres in Frankfurt. Beide Ansichten verwenden dieselbe Baumkomponente. HTML und SVG reichen für die 64 interaktiven Plätze. Eine 3D-Engine würde die Abnahme in OBS erschweren.

### 1 · Kanal einmalig verbinden

Eine Twitch-App registrieren. Der Kanalinhaber erteilt per OAuth den Scope `bits:read`. Mit einem App Access Token genau ein EventSub-Abo `channel.cheer` v1 für die Broadcaster-ID anlegen. Nur reguläre Cheers zählen. Wer auch Power-ups einbeziehen möchte, kann stattdessen `channel.bits.use` prüfen. Beide Abos parallel würden Cheers doppelt melden. Fortbestehende OAuth-Sitzungen beim Start und stündlich validieren.

### 2 · Webhook prüfen und speichern

`POST /api/twitch/eventsub` auf einer stabilen, öffentlich erreichbaren HTTPS-Adresse bereitstellen. Vor dem Parsen die Twitch-Signatur mit HMAC-SHA256 über Message-ID, Zeitstempel und unveränderte Body-Bytes prüfen. Konstantzeitvergleich, Zeitfenster von zehn Minuten, Kanal, Typ und Version prüfen. Die signierte Challenge als Klartext beantworten. Bei Widerruf Alarm auslösen.

**Robuste Annahme** · Pro Sendung die Zustandszeile kurz sperren. Die Message-ID eindeutig speichern, eine laufende Nummer vergeben und Platz, Zähler und Version in derselben Transaktion aktualisieren. Erst nach Commit zügig mit 2xx antworten. Wiederholungen bestätigen, ohne erneut zu zählen. Bei Datenbankfehlern 5xx und Alarm auslösen. Keine Chattexte oder Rohdaten protokollieren.

### 3 · Zwei Ansichten, derselbe Stand

`/overlay` lädt transparent und ohne Bedienfeld. `/` zeigt die Landschaft, Legende und bedienbare Anhänger. Der erste Abruf holt den vollständigen Stand, danach zählen nur höhere Versionen. Bei Neuverbindung den Stand ersetzen und vergangene Effekte überspringen. Das Overlay hat keinerlei Schreib- oder Moderationsrechte.

**Datenmodell** · Eine Sendung enthält Start, Ende, Status und Version. Pro Ereignis genügen eine Referenz zur Dublettenprüfung, Sequenz, Platz, Motiv und Farbvariante. Die Variante einmal festlegen. Personenbezogene Details nur separat nach Freigabe und mit Löschfrist speichern.

Quellen · [Twitch: Ereignisse](https://dev.twitch.tv/docs/eventsub/reference/channel) · [Abos](https://dev.twitch.tv/docs/eventsub/manage-subscriptions/) · [Webhook-Prüfung](https://dev.twitch.tv/docs/eventsub/handling-webhook-events/) · [Replay-Schutz](https://dev.twitch.tv/docs/eventsub/) · [Tokenprüfung](https://dev.twitch.tv/docs/authentication/validate-tokens/)

## Last, Latenz und laufende Kosten

Die Schreiblast bleibt im Modell klein. 2.000 Cheers in acht Stunden sind im Mittel 4,17 pro Minute. Die größeren Kosten entstehen beim Verteilen der Aktualisierungen an viele offene Browser. Entscheidend sind die gleichzeitigen Tabs und ihre Verweildauer.

### Ein gemeinsamer, kleiner Datenstand

Die Webseite fragt alle zehn Sekunden einen kompakten Stand ohne Namen ab. Für alle Besucher dieselbe URL verwenden. Ein CDN-Cache von zwei Sekunden mit `s-maxage=2` reduziert die Datenbankzugriffe je Region. Hintergrund-Tabs pausieren, Startzeiten leicht streuen. Das Overlay fragt separat jede Sekunde ab, ohne Cache. Diesen schnellen Abruf auf die Regie beschränken.

| Dauerhaft offene Tabs | Abrufe pro Sekunde | Abrufe in 8 h | Bei 5 kB je Antwort |
| --- | --- | --- | --- |
| 100 | 10 | 288.000 | 1,44 GB |
| 250 | 25 | 720.000 | 3,60 GB |
| 1.000 | 100 | 2.880.000 | 14,40 GB |
| 2.500 | 250 | 7.200.000 | 36,00 GB |

Rechnung je Tab pro Stream mit 28.800 Sekunden geteilt durch 10. Das sind 2.880 Abrufe. Hinzu kommen 28.800 pro OBS-Quelle, Bilder, Erstaufrufe und Detailabfragen. Die 5 kB sind ein Zielwert für komprimierte Nutzdaten ohne Header. CDN-Treffer sparen Serverarbeit, zählen aber weiterhin als Abrufe.

### Welcher Tarif passt?

**Vercel Pro** für den monetarisierten Stream einplanen. Hobby ist auf persönliche bzw. nichtkommerzielle Nutzung beschränkt. Pro beginnt bei 20 US-Dollar im Monat. Bei Flat Rate CDN enthält die Basisstufe 1 Million Abrufe und 1 TB. Die Stufe mit 10 Millionen Abrufen kostet 20 US-Dollar zusätzlich im Monat. Aktuellen Teamtarif, bisherigen Verbrauch und möglichen Stufenwechsel im Folgemonat prüfen.

Für das große Szenario mit passender CDN-Stufe sind somit grob **40 US-Dollar pro Monat** für Pro und CDN anzusetzen. Dazu können Domain, Datenbank, weitere Nutzer, Rechenleistung und Steuern kommen. Neon Free bietet 100 CU-Stunden pro Projekt und Monat. Vor der Probe Kontingente und Verbindungsgrenzen prüfen.

### Wie schnell erscheint ein Cheer?

Ab erfolgreicher Speicherung sind unter zwei Sekunden in OBS und etwa zwölf Sekunden auf der Website sinnvolle Testziele. Twitch-Zustellung und Videolatenz kommen hinzu. Falls die Website ebenfalls sekundenschnell reagieren muss, bietet sich ein Push-Dienst an. Eigene WebSockets auf Vercel erfordern zusätzliche Logik für Wiederverbindung und Verteilung zwischen Instanzen.

Quellen · [Vercel: Tarife](https://vercel.com/pricing) · [Nutzungsbedingungen](https://vercel.com/legal/terms) · [CDN-Stufen](https://vercel.com/docs/pricing/flat-rate-cdn) · [Caching](https://vercel.com/docs/caching/cache-control-headers) · [WebSockets](https://vercel.com/changelog/websocket-support-is-now-generally-available) · [Neon](https://neon.com/pricing)

## Was öffentlich sichtbar sein darf

**Wichtigste Entscheidung vor der Ankündigung** · Der Cheer löst die Reaktion im Twitch-Stream aus. Die externe Seite ist für alle kostenlos und frei zugänglich. Eine dauerhafte persönliche Nennung auf einer externen Website sollte das Team nicht als Gegenleistung anbieten.

### Twitch-Regeln für Bits

Twitch nennt Anerkennung im Overlay, ausgelöste Inhalte und gemeinsame Ziele als zulässige Beispiele. Funktionalität oder Erlebnisse außerhalb von Twitch gegen Bits sind eingeschränkt. Die Regeln bestätigen diese konkrete Spiegelung nicht ausdrücklich. Bei ungeklärter Einordnung den Baum im Stream zeigen und die externe Seite vorerst auf eine allgemeine Ansicht ohne individuelle Cheer-Historie beschränken.

### Zwei mögliche Freigabestufen

**Für den schnellen Start** · Auf der Website nur den grafischen Zustand spiegeln. Beim Antippen erscheinen Motiv, Stufe und gegebenenfalls ein grober Streamabschnitt. Keine Twitch-IDs, Chattexte, Einzelbeträge oder identifizierenden Zeitangaben an öffentliche Clients liefern. Anonyme Cheers bleiben immer anonym. Seltene Motive können indirekt erkennbar sein.

**Nach geklärter Freigabe** · Bei Hover, Tastaturfokus oder Tap erscheinen freigegebener Anzeigename, tatsächliche Bits und Uhrzeit. Der EventSub-Header liefert die Benachrichtigungszeit, keine sekundengenaue Garantie für den Chatzeitpunkt. Intern UTC verwenden, in Europe/Berlin anzeigen. Die Namenssuche darf nur freigegebene Einträge finden.

### Was die Freigabe voraussetzt

Die Twitch-Entwicklerbedingungen zu Speicherung, Anzeige und Weitergabe sowie die datenschutzrechtliche Grundlage prüfen. Die 24-Stunden-Cache-Ausnahme erlaubt keine pauschale Weitergabe. Ein Hinweis oder eine Einwilligung allein ersetzt keine nötigen Twitch-Rechte. Vor dem Start Zweck, Dauer, Empfänger und Kontakt in einem Datenschutzhinweis erklären. Bei Unsicherheit rechtliche Prüfung einholen.

Moderation muss Namen sofort ausblenden und Einträge entfernen können. Änderungen müssen auch aus Suche und Verlauf verschwinden. Dafür Detailantworten ohne öffentlichen Cache ausliefern und bei jeder Versionsänderung erneut prüfen. Rohdaten vermeiden, personenbezogene Daten nach der Aktion oder bei Widerruf nach den einschlägigen Pflichten löschen. Als Erinnerung nur ein freigegebenes Bild ohne Personenbezug behalten.

**Vorschlag für die Ansage** · „Ab 50 Bits schmückt euer Cheer unseren Baum im Stream. Die Anhänger an den Ästen wechseln sich ab. Den aktuellen Baum könnt ihr alle kostenlos anschauen.“

Quellen · [Bits-Richtlinie](https://legal.twitch.com/en/legal/bits-acceptable-use/) · [Twitch-Entwicklervertrag](https://legal.twitch.com/en/legal/developer-agreement/) · [DSGVO, Art. 5, 6, 13 und 17](https://eur-lex.europa.eu/eli/reg/2016/679/oj/deu)

## Vom Prototyp zur Generalprobe

Für einen kurzfristigen Termin hat die verlässliche Reaktion im Stream Vorrang. Die Regie muss die Quelle jederzeit ausblenden können. Die Datenerfassung läuft unabhängig davon auf dem Server weiter.

| Arbeitspaket | Schätzung | Abnahmekriterium |
| --- | --- | --- |
| Kanal und Infrastruktur | 2 bis 3 h | OAuth, Webhook und Domain erreichbar |
| Speicherung und Anzeige | 4 bis 6 h | Derselbe Stand in OBS und Browser |
| Regie und Ausfallschutz | 3 bis 4 h | Start, Ende, Pause der Effekte, Alarm |
| Tests und Generalprobe | 3 bis 5 h | Last, Neustart und Ausfall geprobt |

Geschätzter Aufwand einer erfahrenen Entwicklungskraft für einen Kanal mit bestehendem Vercel-Zugang und verfügbaren Twitch-Rechten. Für freigegebene persönliche Verläufe, Suche und Löschfunktionen zusätzlich 4 bis 8 Stunden veranschlagen. Externe Freigaben, DNS-Wartezeit und ein achtstündiger Dauertest kommen separat hinzu.

### OBS einrichten

Für die Stellprobe [demo/overlay.html](demo/overlay.html) als lokale Browserquelle laden. Später durch die echte URL ersetzen, etwa `https://baum.example.org/overlay`. Mit 720 × 1.080 Pixeln, 30 fps und transparentem Hintergrund starten. Abschalten bei Unsichtbarkeit und Neuladen bei Szenenwechsel deaktivieren. Unter „Hotkeys“ Tasten zum Ein- und Ausblenden zuweisen. Dieselbe Quelle in weiteren Szenen wiederverwenden. Bei 1080p zuerst mit 460 bis 600 Pixeln Anzeigehöhe testen und fürs Finale vergrößern.

### Freigabe vor dem Start

**Technik** · Subdomain in Vercel hinterlegen, DNS und TLS prüfen. Wenn die Domain spät kommt, die stabile Produktionsadresse von Vercel verwenden. EventSub-Status „enabled“ prüfen. Auf separater Testumgebung mit Twitch CLI Challenge, anonymen Cheer, Wiederholung, falsche Signatur und Widerruf testen. Keine Testdaten im Live-Baum. Zugänge und Webhook-Secret ausschließlich serverseitig halten.

**Regie** · Startzeit, Ende und eventuelle Verlängerung festlegen. Auf eigener Testumgebung 2.500 gleichzeitige Aufrufe, 250 Abrufe pro Sekunde und 100 Cheers in zehn Sekunden erproben. Ziel sind null doppelte oder verlorene bestätigte Ereignisse und eine Reaktionszeit unter zwei Sekunden bei mindestens 95 % der OBS-Aktualisierungen. Browser neu laden und mit dem Datenbankstand vergleichen.

**Bei Störungen** · Letzten gültigen Stand anzeigen, mit wachsenden Wartezeiten erneut verbinden, Regie warnen. Bei abgerissenem Twitch-Abo die Aktion pausieren und prüfen, welche Ereignisse wirklich ankamen. Keine lückenlose Nachlieferung versprechen. Falls die Probe scheitert, auf einen manuell geschmückten Baum ohne individuelle Bits-Zusagen wechseln.

Quellen · [OBS: Browserquelle](https://obsproject.com/kb/browser-source) · [OBS: Hotkeys](https://obsproject.com/kb/obs-studio-overview) · [Twitch CLI](https://dev.twitch.tv/docs/cli/event-command) · [Vercel: Domains](https://vercel.com/docs/domains/working-with-domains/add-a-domain) · [Datenbank](https://vercel.com/docs/postgres)
