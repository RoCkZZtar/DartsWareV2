# Übergabe an das Backend – Ligen, Staffeln und Teamzuordnung

Stand 18.12.2026 · Frontend `dartsruitv2` · Backend `backend` (Kotlin, Spring, JDBC, Liquibase)

**Liga A mit Staffel 1 und Staffel 2 funktioniert bereits in derselben Saison.**
Beide Staffeln verwenden dieselbe Liga-ID und dieselbe Saison-ID. Sie haben
unterschiedliche Bezeichnungen, eigene Staffel-IDs und eigene Spielpläne.
Dafür ist keine Änderung des Datenbankschemas erforderlich.

**Bitte im Backend prüfen und ergänzen**  
Für die Saisonübersicht benötigt das Frontend die zugeordneten Team-IDs und die
Anzahl der Spiele je Staffel. Bitte diese Angaben direkt aus der Datenbank liefern,
die bestehenden Schreibzugriffe kompatibel halten und die unten beschriebenen
Fälle testen. Abschnitt 3 ist ein Vorschlag für die API, noch kein implementierter
Vertrag. Bitte die tatsächlich umgesetzte Schnittstelle gemäß Abschnitt 7 zurückmelden.

## 1. Fachliche Regeln

Die Seite „Liga erstellen“ verwaltet den Spielbetrieb vorhandener Ligen.
Die Migration legt A, B und C an. Die Auswahl im Frontend kommt aus `GET /ligen`.
Die Person mit der Rolle `HAUPTADMIN` entscheidet anhand der Mannschaftszahl,
wie viele Staffeln eine Liga braucht und welche Teams in welcher Staffel spielen.

| Saison | Liga | Staffelname | Team-IDs | Spiele |
|---|---|---|---|---:|
| 1. Halbjahr 2027 | A | Staffel 1 | 11, 12, 13 | 6 |
| 1. Halbjahr 2027 | A | Staffel 2 | 14, 15, 16 | 6 |
| 1. Halbjahr 2027 | B | Staffel 1 | 17, 18 | 2 |
| 2. Halbjahr 2027 | B | Staffel 1 | 11, 14 | 2 |

- Jahr und Halbjahr bilden zusammen eine Saison. Die Zuordnung gilt für die gesamte Saison über alle Ligen hinweg.
- Team 11 aus A / Staffel 1 darf im ersten Halbjahr 2027 weder in A / Staffel 2 noch in B / Staffel 1 spielen. Im zweiten Halbjahr darf es neu zugeordnet werden.
- Pro Kombination aus Saison, Liga und Staffelname darf es nur eine Staffel geben. Der Name „Staffel 1“ darf in Liga B oder einer anderen Saison erneut vorkommen.
- Gespielt wird ausschließlich innerhalb der Staffel. Bei `n` Teams entstehen `n × (n − 1)` Heim- und Auswärtsspiele. Für die beiden A-Staffeln im Beispiel sind das insgesamt 12 Spiele.
- Eine Staffel ohne Spielplan ist zulässig und bleibt in der Übersicht sichtbar. Ein vorhandener Spielplan darf durch erneutes Anlegen nicht überschrieben werden.

„Staffel 1“ und „Staffel 2“ sind hier Werte von `bezeichnung`. Die Datenbank-ID
ist keine Staffelnummer. Freie Namen wie „Nord“ und der bisherige Standard
„Gesamt“ bleiben möglich. Eine automatische Aufteilung ist fachlich noch offen.
Dafür wären beispielsweise die maximale Staffelgröße, die Verteilung bei
ungerader Teamzahl und die Kriterien für die Einteilung zu klären. Der manuelle
Ablauf braucht diese Entscheidungen nicht.

## 2. Was heute zwischen Frontend und Backend passiert

Das Vue-Frontend sendet HTTP-Anfragen aus `src/api.ts`. Es verwendet JSON und
bei Schreibzugriffen den Header `Authorization: Bearer <accessToken>` aus der
Anmeldung. Vite leitet die relativen API-Pfade lokal an `http://localhost:8080`
weiter. In der Vercel-Konfiguration führen sie zum Railway-Backend.
`VITE_API_BASE_URL` kann die Basisadresse überschreiben. Es gibt keine automatische
Synchronisierung der TypeScript-Typen mit den Kotlin-Datenklassen.

| Bereits implementierte Route | Verwendung im Frontend |
|---|---|
| `GET /ligen` | Ligen anhand von `id` und `kuerzel` auswählen |
| `GET /teams` | Team-IDs den Namen zuordnen und die Teamauswahl aufbauen |
| `GET /staffeln` | Alle Staffeln laden und lokal nach Jahr und Halbjahr filtern |
| `GET /staffeln/{staffelId}/spielplan` | Für jede Staffel der Saison alle Paarungen abrufen und daraus die belegten Teams ableiten |
| `POST /staffeln` | Eine Staffel anlegen und die Saison anlegen oder wiederverwenden |
| `POST /staffeln/{staffelId}/spielplan` | Teams zuordnen und alle Paarungen der Staffel in einer Transaktion erzeugen |

### Beispiel für zwei Staffeln der Liga A

Alle IDs sind Beispielwerte. Für echte Aufrufe die IDs aus den Antworten verwenden.
Angenommen, `GET /ligen` liefert für A die ID 3. Beide folgenden Anfragen gehen
einzeln an `POST /staffeln` mit `Content-Type: application/json`.

```json
{"jahr":2027,"halbjahr":1,"ligaId":3,"bezeichnung":"Staffel 1"}
```

```json
{"jahr":2027,"halbjahr":1,"ligaId":3,"bezeichnung":"Staffel 2"}
```

Beide Aufrufe liefern jeweils `201 Created` mit einem Staffelobjekt. Angenommen,
die zurückgegebenen Staffel-IDs sind 41 und 42. Das Frontend sendet anschließend
je einen Spielplan pro Staffel.

| Anfrage | JSON-Body | Erwartete Antwort |
|---|---|---|
| `POST /staffeln/41/spielplan` | `{"teamIds":[11,12,13]}` | `201` mit sechs Spielen der Staffel 41 |
| `POST /staffeln/42/spielplan` | `{"teamIds":[14,15,16]}` | `201` mit sechs Spielen der Staffel 42 |

Im Formular erfolgt die Erstellung jeweils für eine Staffel samt Spielplan.
Ist die Staffel bereits vorhanden und noch ohne Spielplan, entfällt der erste POST.
Beide POSTs sind getrennte Transaktionen. Scheitert der Spielplan, bleibt die
zuvor erstellte Staffel bestehen und kann für einen neuen Versuch gewählt werden.

### Warum die aktuelle Lese-API nicht alle Fälle abdeckt

Die Übersicht zeigt Liga, Staffel, Teams und einen aufklappbaren Spielplan.
Das Frontend bildet die Menge der Teams derzeit aus `heimTeamId` und
`auswaertsTeamId`. Bei zehn Staffeln braucht es schon vor dem Aufklappen zehn
Spielplanabrufe zusätzlich zu den drei Listen. Außerdem liefert ein leerer
Spielplan keine Team-IDs. Ein Eintrag in `SaisonTeam` ohne Spiele bleibt damit
unsichtbar, obwohl der Server das Team bereits als belegt behandelt.

## 3. Gewünschte Erweiterung der Lese-API

**Vorschlag für eine kompatible Umsetzung**  
Bitte `GET /staffeln` um die optionalen gemeinsamen Filter `jahr` und `halbjahr`
erweitern. Die Antwort bleibt ein JSON-Array mit den bisherigen Feldern.
Pro Staffel kommen `teamIds` und `anzahlSpiele` hinzu. Der Pfad ist bereits in
den Weiterleitungen des Frontends enthalten.

```http
GET /staffeln?jahr=2027&halbjahr=1
Accept: application/json
```

Beispielantwort mit `200 OK` nach dem ersten Spielplan, während die zweite
Staffel noch offen ist und Liga B noch nicht angelegt wurde.

```json
[
  {
    "id": 41,
    "saisonId": 9,
    "jahr": 2027,
    "halbjahr": 1,
    "ligaId": 3,
    "ligaKuerzel": "A",
    "bezeichnung": "Staffel 1",
    "teamIds": [11, 12, 13],
    "anzahlSpiele": 6
  },
  {
    "id": 42,
    "saisonId": 9,
    "jahr": 2027,
    "halbjahr": 1,
    "ligaId": 3,
    "ligaKuerzel": "A",
    "bezeichnung": "Staffel 2",
    "teamIds": [],
    "anzahlSpiele": 0
  }
]
```

| Fall | Vorgeschlagenes Verhalten |
|---|---|
| Ohne Filter | Alle Staffeln wie bisher, bestehende Felder und Sortierung beibehalten |
| Beide Filter gültig | Alle Staffeln aller Ligen der gewählten Saison, auch leere Staffeln |
| Gültige Saison ohne Staffeln | `200 OK` mit `[]`, beim Lesen keine Saison anlegen |
| Nur ein Filter, ungültiges Jahr oder Halbjahr | `400 Bad Request`. Jahr 1–9999, Halbjahr 1 oder 2 |
| Keine Teamzuordnung | `teamIds: []`, niemals `null` |
| Zugeordnete Teams ohne Spiele | Tatsächliche IDs aus `SaisonTeam`, dazu `anzahlSpiele: 0` |
| Spielplan vorhanden | Eindeutige Team-IDs und Anzahl aller gespeicherten Spiele einschließlich solcher ohne Termin oder Ergebnis |

**Hinweise zur Umsetzung im Backend**

- `SaisonTeam` ist die maßgebliche Quelle. Gruppierung über `staffel_id`, Team-IDs als eindeutige Zahlen in stabiler Reihenfolge liefern.
- `anzahlSpiele` aus `Spiel` nach `staffel_id` zählen. Die Zahl gibt an, ob bereits ein Spielplan besteht. Aus der Teamzahl allein lässt sich das nicht ableiten.
- Bei einem direkten Join von Teams und Spielen entstehen für drei Teams und sechs Spiele bis zu 18 Zeilen. Spiele vor dem Join separat aggregieren oder Zuordnungen und Spielzahlen in getrennten Sammelabfragen laden. Leere Staffeln erhalten. Die Anzahl der Datenbankabfragen sollte nicht mit jeder Staffel steigen.
- Die bestehende Detailroute `GET /staffeln/{staffelId}/spielplan` und die bisherigen POST-Antworten bleiben nutzbar. Neue Pflichtfelder in den POST-Anfragen werden nicht benötigt.
- Die bisherige Staffelliste ist öffentlich. Falls Teamzuordnungen ohne veröffentlichten Spielplan vertraulich sein sollen, die erweiterte Ansicht nur berechtigt ausliefern und den genauen Pfad samt erforderlicher Rolle zurückmelden. Das Frontend sendet bei den bisherigen GETs keinen Token.

## 4. Zuordnung, Konflikte und Rollen

Die Datenbank schützt die Saison über `UNIQUE (jahr, halbjahr)`, die Staffel
über `UNIQUE (saison_id, liga_id, bezeichnung)` und die Mannschaft über
`PRIMARY KEY (saison_id, team_id)` in `SaisonTeam`. Bitte diese Regeln beibehalten.
Die Staffel-ID gehört nicht zusätzlich in den Primärschlüssel der Teamzuordnung,
weil sonst dasselbe Team in derselben Saison mehrfach eingetragen werden könnte.

`SpielplanService.create` prüft bereits die Staffel, einen vorhandenen Spielplan,
die Teams, deren Saisonzuordnung und die Vollständigkeit bereits zugeordneter
Teams. Diese Prüfung bleibt auch bei gesperrten Checkboxen im Frontend nötig.
Bei zwei gleichzeitigen Anfragen für dasselbe Team muss genau eine Zuordnung
gelingen. Bitte auch den Fall eines Datenbankkonflikts auf eine saubere
`409`-Antwort und vollständiges Zurückrollen des fehlgeschlagenen Spielplans prüfen.

Die bestehenden HTTP-Statuscodes reichen für die aktuelle Anbindung. Optional
würden stabile Fehlercodes dem Frontend genauere Meldungen ermöglichen.

| HTTP | Anlass | Optionaler maschinenlesbarer Code |
|---|---|---|
| 409 | Gleiche Staffel bereits vorhanden | `STAFFEL_EXISTS` |
| 409 | Spielplan bereits vorhanden | `SPIELPLAN_EXISTS` |
| 409 | Team in anderer Staffel der Saison | `TEAM_ALREADY_ASSIGNED` |
| 409 | Bereits zugeordnete Teams fehlen in der Auswahl | `ASSIGNED_TEAMS_MISSING` |

**Rollenentscheidung separat behandeln.** Die Seite und der Menüeintrag sind
im Frontend nur für `HAUPTADMIN` sichtbar. `SecurityConfig.kt` erlaubt bei
`POST /staffeln` und `POST /staffeln/*/spielplan` aktuell auch `ADMIN`.
Die Vorgabe zur Sichtbarkeit allein entscheidet nicht, ob bestehende API-Rechte
entzogen werden sollen. Bitte die aktuell gültige Regel zurückmelden. Falls
auch das Anlegen über die API ausschließlich Hauptadmins vorbehalten sein soll,
beide POST-Regeln gemeinsam umstellen und die bestehenden Tests mit
`ROLE_ADMIN` anpassen. Andere Rechte wie Termin- und Ergebnispflege getrennt behandeln.

## 5. Was sich danach im Frontend ändert

Nach Bestätigung der Schnittstelle wird die Anbindung im Frontend separat angepasst.

1. Beim Saisonwechsel die gefilterte Übersicht für alle Ligen laden. Die Tabelle zeigt eine Zeile je Staffel. Die Auswahl einer Liga im Formular begrenzt nur die auswählbaren Staffeln.
2. Anhand der `teamIds` die belegten Teams sperren und ihre Liga und Staffel anzeigen. Wenn eine offene Staffel bereits Mitglieder hat, diese bei Auswahl der eigenen Staffel fest auswählen und beim POST mitsenden. Für jede andere Staffel bleiben sie gesperrt.
3. Für `anzahlSpiele > 0` den Spielplan beim Aufklappen über die Detailroute laden. Bei null Spielen die Staffel als offen anzeigen.
4. Nach erfolgreicher Anlage oder HTTP 409 die Saisonübersicht aktualisieren. Bei unvollständiger Antwort die Teamverfügbarkeit nicht als frei annehmen.

Bis dahin nutzt das Frontend die bisherigen Spielplanabrufe. Die Reihenfolge
für die Umstellung ist zuerst die kompatible Backend-Erweiterung, danach die
Umstellung der Lesezugriffe in `src/api.ts`, `ScheduleCreator.vue` und
`SeasonOverview.vue`.

## 6. Prüffälle für die Übergabe

Bitte im Backend mit einer isolierten Testdatenbank prüfen. Die vorhandenen
Tests in `StaffelTests.kt` und `SpielplanTests.kt` decken bereits Teile davon ab.

| Prüffall | Erwartung |
|---|---|
| Liga A, gleiche Saison, „Staffel 1“ und „Staffel 2“ anlegen | Zwei IDs, gleiche Liga-ID und Saison-ID, beide in der Liste |
| „Staffel 1“ nochmals in A und anschließend in B anlegen | In A `409`, in B `201` |
| Je drei unterschiedliche Teams in zwei A-Staffeln | Je sechs Spiele, keine Paarung zwischen den Staffeln |
| Ein Team aus A / Staffel 1 für A / Staffel 2 oder B / Staffel 1 verwenden | Jeweils eine noch offene Zielstaffel verwenden. `409`, keine teilweise gespeicherten Spiele oder neuen Zuordnungen |
| Dasselbe Team im nächsten Halbjahr zuordnen | Zulässig, frühere Saison bleibt unverändert |
| Offene Staffel mit bereits zugeordnetem Team ohne Spiele | Übersicht enthält die Team-ID und null Spiele. Weglassen beim Spielplan-POST ergibt `409` |
| Filter gültig, leer, unvollständig und ungültig | Antworten entsprechend Abschnitt 3. Ein GET verändert keine Daten |
| Zwei parallele Spielplan-POSTs für verschiedene Staffeln mit einem gemeinsamen Team | Ein Erfolg und ein Konflikt, genau eine Zuordnung in dieser Saison |
| Rollen prüfen | Ohne Anmeldung `401`, unberechtigte Rolle `403`, berechtigte Rolle `201` für gültige neue Daten |

## 7. Benötigte Rückmeldung an das Frontend

Bitte die folgenden Angaben zusammen mit der aktualisierten API-Dokumentation
als Markdown oder vorhandene OpenAPI-Beschreibung zurückgeben. Eine Beispielantwort
aus einem Integrationstest reicht aus. Zugangsdaten und echte Tokens werden nicht benötigt.

- Tatsächlicher Pfad, HTTP-Methode, Filter, Berechtigungen und Verhalten ohne Filter.
- Vollständige JSON-Beispielantwort mit zwei Staffeln derselben Liga, einer offenen und einer mit Spielplan. Bitte Feldnamen, Datentypen und leere Werte bestätigen.
- Bestätigung, dass die Zuordnungen aus `SaisonTeam` stammen und auch ohne Spiele geliefert werden.
- Gültige Rollen für beide POST-Routen, Statuscodes und gegebenenfalls das neue Fehlerformat.
- Ergebnis der Prüffälle, Abweichungen vom Vorschlag und Angabe, in welcher Umgebung die Änderung bereits verfügbar ist.

### Orientierung im Backend-Projekt

Die folgenden Pfade sind relativ zum Stammverzeichnis von `backend`.

| Pfad | Inhalt |
|---|---|
| `src/main/resources/db/changelog/changes/004-ligabetrieb.sql` | Tabellen und Eindeutigkeit von Liga, Saison, Staffel und SaisonTeam |
| `src/main/resources/db/changelog/changes/005-spielplan.sql` | Spiele und Zuordnung der Heim- und Gastteams |
| `src/main/kotlin/org/dartsruit/backend/controllers/StaffelController.kt` | Ligen, Staffelliste und Anlage |
| `src/main/kotlin/org/dartsruit/backend/services/datatypes/StaffelTypes.kt` | Felder der Anfragen und Antworten |
| `src/main/kotlin/org/dartsruit/backend/repositories/StaffelRepository.kt` | Aktuelle Listenabfrage und Sortierung |
| `src/main/kotlin/org/dartsruit/backend/services/SpielplanService.kt` | Prüfung und Erstellung der Spielpläne |
| `src/main/kotlin/org/dartsruit/backend/repositories/SpielplanRepository.kt` | Sperren, Mitgliedschaften und Spiele |
| `src/main/kotlin/org/dartsruit/backend/SecurityConfig.kt` | Rollen je HTTP-Methode und Pfad |
