# Teststrategie und Testübersicht

Stand: nach Schritt 3 (Pull-Request-Handler, Fehlerbehandlung, doppelte Webhook-Zustellungen).
Ausführen: `npm test` (Vitest). Einzelne Datei: `npx vitest run tests/handlers/pull-request-handler.test.ts`.

## Überblick

| Datei                                          |  Tests | Gegenstand                                                  |
| ---------------------------------------------- | -----: | ----------------------------------------------------------- |
| `tests/handlers/issue-handler.test.ts`         |      7 | Begrüßungskommentar bei neuen Issues                        |
| `tests/handlers/issue-comment-handler.test.ts` |     15 | Befehle `/help`, `/ack`, `/status` in Issue-Kommentaren     |
| `tests/handlers/pull-request-handler.test.ts`  |     19 | Automatisches Approval, Fehlerbehandlung, Duplikate         |
| `tests/utils/idempotency.test.ts`              |      9 | Marker-Erkennung und Schutz vor gleichzeitiger Verarbeitung |
| `tests/utils/http-error.test.ts`               |      7 | Auslesen des HTTP-Status aus Octokit-Fehlern                |
| **Summe**                                      | **57** |                                                             |

Die Zahl 57 stammt aus einem Probelauf mit einem Ersatz-Runner. Maßgeblich ist das eigene `npm test`; kleine Abweichungen in der Zählung sind möglich, es darf aber nichts rot, `skipped` oder `todo` sein.

## Wie getestet wird

Die Handler werden direkt aufgerufen. Probot, Webhook-Signatur und Netzwerk sind nicht beteiligt. Der Context ist ein kleines Objekt, das nur die Felder enthält, die der Handler wirklich liest. Liest ein Handler später ein weiteres Feld, schlägt der Test fehl, statt stillschweigend `undefined` zu bekommen.

Zwei Arten von Test-Doubles:

1. **Aufruf-Mocks** (`vi.fn`) für einfache Fälle. Frage: "Wurde die richtige Route mit den richtigen Parametern aufgerufen?"
2. **Fake-GitHub** (`tests/helpers/fake-github.ts`), ein kleiner In-Memory-Speicher für Kommentare und Reviews. Frage: "Wie viele Kommentare bzw. Reviews existieren nach zwei Zustellungen?" Jeder Aufruf wartet kurz, damit gleichzeitige Zustellungen sich wirklich überlappen. Unbekannte Routen werfen einen Fehler.

Hilfsdateien: `tests/helpers/probot-mock.ts` (Probot-Attrappe mit Handler-Registry und Logger), `tests/helpers/fake-github.ts`.

## Details je Datei

### `issue-handler.test.ts` (7)

| Test                                                                 | Was er absichert                                                    |
| -------------------------------------------------------------------- | ------------------------------------------------------------------- |
| posts an acknowledgment for a newly opened issue                     | Neues Issue erhält genau einen Kommentar an den Autor               |
| ignores pull requests                                                | `issues`-Events zu PRs werden übergangen, auch ohne API-Lesezugriff |
| acknowledges once when the same event is delivered twice in a row    | Spätere Wiederholung (Redeliver) erzeugt keinen zweiten Kommentar   |
| acknowledges once when two deliveries are processed at the same time | Gleichzeitige Zustellung erzeugt keinen zweiten Kommentar           |
| acknowledges every issue once                                        | Der Schutz gilt je Issue, nicht global                              |
| lets a redelivery succeed after the first attempt failed             | Nach einem Fehler funktioniert die Wiederholung                     |
| cannot be silenced by a user who pastes the marker into a comment    | Ein von Menschen eingefügter Marker unterdrückt den Bot nicht       |

### `issue-comment-handler.test.ts` (15)

| Gruppe                    | Tests                                                                                                                                                  |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Befehle (4)               | `/help` liefert die Befehlsliste; `/ack` erwähnt den Autor; `/status` zeigt Titel und Autor; nur das erste Wort zählt, Groß-/Kleinschreibung egal      |
| Ignorierte Kommentare (7) | normaler Kommentar, unbekannter Befehl, leerer Kommentar, Kommentar ohne Body, ohne User, von einem Bot, auf einem Pull Request: jeweils keine Antwort |
| Duplikate (4)             | gleicher Kommentar zweimal nacheinander, gleichzeitig, zweiter `/help` in anderem Kommentar wird beantwortet, Wiederholung nach Fehler                 |

### `pull-request-handler.test.ts` (19)

| Gruppe               | Tests                                                                                                                                                                                                                                                      |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Approval (4)         | PR eines Menschen wird freigegeben (Route, `pull_number`, `event: APPROVE`); Review-Text sagt, dass es kein manuelles Review ist; versteckter Marker im Review-Text; Draft wird bei `ready_for_review` freigegeben                                         |
| Keine Freigabe (3)   | Draft, PR eines Bots, PR ohne Autor (mit Warnung)                                                                                                                                                                                                          |
| Fehlerbehandlung (5) | 422: Warnung, kein Wurf, kein Fehler-Log; 500 und 403: Fehler-Log und derselbe Fehler wird weitergeworfen; Fehler ohne Status (z. B. Netzwerk) wird weitergeworfen; nach Fehlschlag keine Erfolgsmeldung im Log                                            |
| Duplikate (7)        | zweimal nacheinander; gleichzeitig; `opened` und danach `ready_for_review`; jeder PR einmal; Wiederholung nach Fehler; Review eines Menschen mit Marker wird ignoriert; zurückgezogenes (`DISMISSED`) Approval wird erneut erteilt (bewusste Entscheidung) |

### `idempotency.test.ts` (9)

| Gruppe             | Tests                                                                                                                                                                                                                                                              |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `hasBotMarker` (5) | Marker in Bot-Beitrag gefunden; Marker von Mensch ignoriert; Bot ohne Marker; fehlender User oder Body; jeder Kommentar hat einen eigenen Marker                                                                                                                   |
| `runOnce` (4)      | gleicher Schlüssel gleichzeitig: Aufgabe läuft einmal, zweiter Aufruf erhält `duplicate`; verschiedene Schlüssel laufen unabhängig; Schlüssel wird nach Abschluss freigegeben; bei Fehler schlägt auch der wartende Aufruf fehl und der Schlüssel wird freigegeben |

### `http-error.test.ts` (7)

Status eines Octokit-ähnlichen Fehlers wird gelesen; `undefined` bei Fehler ohne Status, bei nicht-numerischem Status und bei `null`, `undefined`, String, Zahl.

## Zuordnung zu den Anforderungen

| Anforderung                                           | Abgesichert durch                                             |
| ----------------------------------------------------- | ------------------------------------------------------------- |
| Bot antwortet auf neue Issues                         | `issue-handler`: Begrüßung, PR-Filter                         |
| Bot erkennt Issue-Kommentare und reagiert             | `issue-comment-handler`: Befehle, Filter                      |
| Bei geöffnetem Pull Request gibt der Bot ein Approval | `pull-request-handler`: Approval, Draft, Bot-PRs              |
| Betriebsreife: Fehlerverhalten                        | `pull-request-handler`: 422, 5xx, 403, Netzwerk; `http-error` |
| Betriebsreife: doppelte Webhooks                      | Duplikat-Gruppen in allen drei Handlern; `idempotency`        |

## Qualitätsprüfung der Duplikat-Tests

Beim Probelauf wurden Fehler gezielt in den Code eingebaut, um zu sehen, ob die Tests anschlagen:

- Ohne Schutz vor gleichzeitiger Verarbeitung (`runOnce`) werden 4 Tests rot: die drei "gleichzeitig"-Tests der Handler und der `runOnce`-Test.
- Ohne Prüfung vorhandener Kommentare werden 2 Tests rot: die "zweimal nacheinander"-Tests von Issue- und Kommentar-Handler.

Die Tests prüfen also tatsächlich den Schutz und laufen nicht nur zufällig durch.

## Nicht abgedeckt (bewusste Grenzen)

- **Probot-Pipeline:** Signaturprüfung, Routing und Authentifizierung werden nicht getestet (Probot-Verantwortung). Das echte Zusammenspiel prüft ein manueller Test mit GitHub-App und smee.io.
- **Mehrere Bot-Instanzen:** `runOnce` schützt nur innerhalb eines Prozesses. Gleichzeitige Zustellungen an zwei Instanzen sind nicht getestet und nicht abgedeckt; spätere Duplikate fängt der Marker.
- **Eigene Identität des Bots:** Der Marker zählt nur in Beiträgen von Bot-Accounts, nicht nur der eigenen App.
- **Container und CI:** Dockerfile und Workflow haben noch keine Tests; die CI führt die obigen Tests später bei jedem Pull Request aus.
- **Echte GitHub-Antworten:** Das Fake-GitHub bildet nur die genutzten Felder nach. Abweichungen der echten API fallen erst beim manuellen Test auf.
