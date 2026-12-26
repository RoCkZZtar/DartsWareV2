# API-Requests mit Beispielwerten

Diese Übersicht beschreibt alle aktuell implementierten API-Endpunkte.
Die cURL-Blöcke können einzeln in Insomnia über **Import → Clipboard** importiert werden.
Sie sind für den Import gedacht; die mehrzeilige Shell-Schreibweise ist nicht für PowerShell vorgesehen.

## Vorbereitung

- Lokale Basis-URL: `http://localhost:8080` (bei abweichendem Port oder Deployment ersetzen).
- Backend mit den aktuellen Änderungen starten.
- `DEIN_TOKEN` durch den `accessToken` aus der Login-Antwort ersetzen.
- Alle numerischen IDs sind Beispiele. Verwende die tatsächlich zurückgegebenen IDs.
- JSON-Bodies verwenden den Header `Content-Type: application/json`.
- Geschützte Requests verwenden `Authorization: Bearer DEIN_TOKEN`.

Öffentliche GET-Requests benötigen keinen Token. Für fachliche Schreibzugriffe sind
`ADMIN` oder `HAUPTADMIN` erforderlich. Ein frisch registrierter Benutzer ist `MEMBER`.
Ein bestehender berechtigter Benutzer muss dessen Rolle ändern. Die öffentliche
Registrierung kann keinen ersten Admin oder Hauptadmin erzeugen.

## Übersicht

| Methode | Pfad | Funktion | Berechtigung |
|---|---|---|---|
| GET | `/ping` | Erreichbarkeit prüfen | Öffentlich |
| POST | `/auth/register` | Benutzer registrieren | Öffentlich |
| POST | `/auth/login` | Token erhalten | Öffentlich |
| POST | `/auth/logout` | Verwendeten Token widerrufen | Angemeldet |
| GET | `/auth/me` | Eigenes Spielerprofil mit Mannschaften, Ergebnissen und Trophäen | Angemeldet |
| PATCH | `/users/{id}/role` | Benutzerrolle ändern | ADMIN / HAUPTADMIN, siehe Regeln unten |
| GET | `/teams` | Teams mit IDs und Adressdaten abrufen, optional nach `heimmannschaft=true` oder `false` filtern | Öffentlich |
| PATCH | `/teams/{id}/heimmannschaft` | Sichtbarkeit unter „Teams“ ändern. JSON-Body `true` oder `false`, Antwort 204 | ADMIN / HAUPTADMIN |
| PUT | `/teams` | Neues Team anlegen | ADMIN / HAUPTADMIN |
| GET | `/teams/{id}/spieler` | Kader anzeigen | ADMIN / HAUPTADMIN |
| GET | `/teams/{id}/spieler/auswahl` | Registrierte Spielerkonten zur Auswahl anzeigen | ADMIN / HAUPTADMIN |
| POST | `/teams/{id}/spieler` | Spielerkonto per `{"username":"max.muller"}` zuordnen | ADMIN / HAUPTADMIN |
| GET | `/ligen` | Verfügbare Ligen abrufen | Öffentlich |
| GET | `/staffeln` | Bestehende Staffeln abrufen | Öffentlich |
| POST | `/staffeln` | Staffel und gegebenenfalls Saison anlegen | ADMIN / HAUPTADMIN |
| POST | `/staffeln/{staffelId}/spielplan` | Hin- und Rückspiele erzeugen | ADMIN / HAUPTADMIN |
| GET | `/staffeln/{staffelId}/spielplan` | Spielplan mit Terminen und Ergebnissen lesen | Öffentlich |
| PATCH | `/spiele/{spielId}/termin` | Spieltag und/oder Datum nachtragen | ADMIN / HAUPTADMIN |
| PUT | `/spiele/{spielId}/ergebnis` | Ergebnis speichern oder korrigieren | ADMIN / HAUPTADMIN |

## Spielerprofil und Teamzuordnung

`GET /auth/me` verwendet das Konto aus dem Bearer-Token. Die Antwort enthält
`spieler` mit Benutzername, Vor- und Nachname sowie `teams` mit den zugeordneten
Mannschaften. Jeder Eintrag enthält `team`, `scoring` und `erfolge`.
Die Ergebnisse sind aus Sicht der jeweiligen Mannschaft angegeben. Vereinsweite
Trophäen ohne Mannschaftszuordnung erscheinen nicht im Profil.

Admins wählen aus den Konten, die sich mit Vor- und Nachname registriert haben.
Der Kader kann weiterhin ältere Einträge ohne verknüpftes Benutzerkonto enthalten.

## So nutzt „Liga erstellen“ die API

Das Frontend verwendet die HTTP-Routen und JSON-Feldnamen aus den Spring-Controllern
des Backends. Die Aufrufe stehen in `src/api.ts`. Die TypeScript-Typen beschreiben
die erwarteten Daten im Frontend. Sie werden nicht automatisch aus dem Kotlin-Code
erzeugt. Änderungen an Routen oder Feldern müssen in beiden Projekten abgeglichen werden.

Bei relativen URLs leitet Vite die Anfragen lokal an `http://localhost:8080`
weiter. Für Vercel stehen die Weiterleitungen zum Vionity-Backend in `vercel.json`.
`VITE_API_BASE_URL` kann die Zieladresse überschreiben.

1. Die Seite lädt `GET /ligen`, `GET /teams` und die Saisonübersicht, z. B.
   `GET /staffeln?jahr=2027&halbjahr=1`. Ein Saisonwechsel lädt die Übersicht neu.
2. Die `teamIds` aller Staffeln zeigen, welche Teams in dieser Saison belegt sind.
   Bereits zugeordnete Teams der ausgewählten offenen Staffel werden fest ausgewählt
   und beim Speichern mitgesendet. Fehlen die Belegungsdaten, bleibt das Speichern
   gesperrt. Bei `anzahlSpiele > 0` lädt die Seite die Paarungen beim Aufklappen
   über `GET /staffeln/{staffelId}/spielplan`.
3. Für eine neue Staffel sendet die Seite `POST /staffeln`. Danach verwendet sie
   die zurückgegebene ID für `POST /staffeln/{staffelId}/spielplan`. Beide
   Aufrufe verwenden den Bearer-Token aus der Anmeldung. Schlägt nur der zweite
   Aufruf fehl, bleibt die Staffel ohne Spielplan bestehen.
4. Das Backend prüft die tatsächliche Zuordnung in `SaisonTeam`. Der Primärschlüssel
   aus `saison_id` und `team_id` verhindert eine zweite Zuordnung in derselben
   Saison. Nach erfolgreicher Erstellung und bei HTTP 409 lädt die Seite den Stand neu.

Die Seite ist nur für `HAUPTADMIN` sichtbar. Die beiden POST-Routen erlauben laut
`SecurityConfig.kt` auch `ADMIN`.

## 1. Erreichbarkeit prüfen

`GET /ping` prüft, ob die Anwendung antwortet. Es verändert keine Daten und prüft
nicht gesondert die Datenbankverbindung.

```bash
curl --request GET 'http://localhost:8080/ping'
```

Erwartet: **200 OK**, Text `Pong`.

## 2. Benutzer registrieren

`POST /auth/register` legt einen Benutzer mit der Rolle `MEMBER` an.
Der Request meldet den Benutzer noch nicht an und liefert keinen Token.

```bash
curl --request POST 'http://localhost:8080/auth/register' \
  --header 'Content-Type: application/json' \
  --data '{
    "firstName": "Max",
    "lastName": "Müller",
    "password": "Darts-Test-2027!"
  }'
```

Beispielantwort (**201 Created**):

```json
{"id":"max.muller","role":"MEMBER"}
```

Vorname und Nachname sind Pflichtfelder mit je höchstens 100 Zeichen. Das
Passwort darf nicht leer sein und höchstens 72 UTF-8-Bytes umfassen. Ungültige
Werte ergeben **400**. Die Antwort enthält in `id` den erzeugten Benutzernamen
für die Anmeldung. Bei Namensgleichheit erhält der Benutzername einen Zusatz.

## 3. Anmelden

`POST /auth/login` prüft die Zugangsdaten und erzeugt einen Bearer-Token.
Verwende für Admin-Requests die Zugangsdaten eines bestehenden Admins oder Hauptadmins.

```bash
curl --request POST 'http://localhost:8080/auth/login' \
  --header 'Content-Type: application/json' \
  --data '{
    "username": "admin",
    "password": "DEIN_ADMIN_PASSWORT"
  }'
```

Beispielantwort (**200 OK**, Token hier nur als Platzhalter):

```json
{"accessToken":"DEIN_TOKEN","expiresIn":3600,"username":"admin","role":"ADMIN"}
```

Der Token gilt eine Stunde; `expiresIn` ist in Sekunden angegeben.
`username` ist der Accountname des erfolgreich angemeldeten Benutzers.
`role` ist dessen aktuelle Rolle beim Login: `MEMBER`, `TEAM_LEADER`, `ADMIN` oder
`HAUPTADMIN`. Sie wird vom Backend anhand des authentifizierten Kontos ermittelt.
Nach einer Rollenänderung liefert ein erneuter Login die neue Rolle. Die
Berechtigungen für geschützte Requests werden weiterhin serverseitig geprüft.
Falsche Zugangsdaten ergeben **401 Unauthorized**.

## 4. Benutzerrolle ändern

`PATCH /users/{id}/role` ändert die Rolle eines bestehenden Benutzers.
`max` im Pfad ist der Benutzername, keine numerische ID.

```bash
curl --request PATCH 'http://localhost:8080/users/max/role' \
  --header 'Authorization: Bearer DEIN_TOKEN' \
  --header 'Content-Type: application/json' \
  --data '{
    "role": "TEAM_LEADER"
  }'
```

Beispielantwort (**200 OK**):

```json
{"id":"max","role":"TEAM_LEADER"}
```

- `ADMIN` darf Benutzer zwischen `MEMBER` und `TEAM_LEADER` umstellen.
- `HAUPTADMIN` darf Benutzer zwischen `MEMBER`, `TEAM_LEADER` und `ADMIN` umstellen.
- Die aktuelle Rolle des Zielbenutzers muss ebenfalls zu den erlaubten Rollen gehören.
- `HAUPTADMIN` kann über diesen Endpunkt weder vergeben noch geändert werden.

Unzulässige Änderungen ergeben **403**, unbekannte Zielbenutzer **404**.
Für eine Beförderung zu `ADMIN` denselben Request mit Hauptadmin-Token und
`{"role":"ADMIN"}` verwenden.

## 5. Neues Team anlegen

`PUT /teams` legt bei jedem erfolgreichen Aufruf ein neues Team an.
Das optionale Boolean-Feld `heimmannschaft` hat den Standardwert `false`. Bei `true` erscheint das Team mit seinen Adressdaten auf der öffentlichen Vereinsseite.
Trotz der PUT-Methode aktualisiert dieser Endpunkt kein bestehendes Team.

```bash
curl --request PUT 'http://localhost:8080/teams' \
  --header 'Authorization: Bearer DEIN_TOKEN' \
  --header 'Content-Type: application/json' \
  --data '{
    "name": "Darts Ruit 1",
    "strasse": "Sportstrasse 12",
    "plz": "73760",
    "ort": "Ostfildern"
  }'
```

Beispielantwort (**201 Created**):

```json
{
  "name": "Darts Ruit 1",
  "strasse": "Sportstrasse 12",
  "plz": "73760",
  "ort": "Ostfildern",
  "id": 1
}
```

Nur `name` ist erforderlich und darf nicht leer sein. `name`, `strasse` und `ort`
dürfen maximal 255 Zeichen haben, `plz` maximal 20. Ungültige Werte ergeben **400**.
Die ID wird vom Backend vergeben. Für weitere Teams den Namen ändern und den Request
erneut senden, beispielsweise mit `Darts Ruit 2` und `Darts Ruit 3`.

## 6. Teams abrufen

`GET /teams` liefert alle Teams alphabetisch nach Namen, inklusive ihrer IDs.
Diese IDs werden beim Anlegen des Spielplans benötigt.

```bash
curl --request GET 'http://localhost:8080/teams'
```

Erwartet: **200 OK**, eine Liste von Team-Objekten wie oben; ohne Teams `[]`.

## 7. Ligen abrufen

`GET /ligen` liefert die verfügbaren Ligen mit ID und Kürzel.
Die Datenbankmigration legt die Ligen A, B und C an. Die konkrete Liga-ID aus der
Antwort wird beim Anlegen einer Staffel verwendet.

```bash
curl --request GET 'http://localhost:8080/ligen'
```

Beispielantwort (**200 OK**):

```json
[
  {"id":1,"kuerzel":"A"},
  {"id":2,"kuerzel":"B"},
  {"id":3,"kuerzel":"C"}
]
```

## 8. Staffel anlegen

`POST /staffeln` legt eine Staffel für eine Liga und eine Saison an. Eine Saison
ist durch Jahr und Halbjahr bestimmt. Sie wird automatisch angelegt, falls sie
noch nicht existiert; ansonsten wird die vorhandene Saison wiederverwendet.

```bash
curl --request POST 'http://localhost:8080/staffeln' \
  --header 'Authorization: Bearer DEIN_TOKEN' \
  --header 'Content-Type: application/json' \
  --data '{
    "jahr": 2027,
    "halbjahr": 1,
    "ligaId": 1,
    "bezeichnung": "Gesamt"
  }'
```

Beispielantwort (**201 Created**):

```json
{
  "id": 1,
  "saisonId": 1,
  "jahr": 2027,
  "halbjahr": 1,
  "ligaId": 1,
  "ligaKuerzel": "A",
  "bezeichnung": "Gesamt"
}
```

`id` ist die spätere `staffelId`; `saisonId` bezeichnet die zugehörige Saison.

- `jahr`: erforderlich, 1–9999.
- `halbjahr`: erforderlich, 1 oder 2.
- `ligaId`: erforderlich, positive ID einer bestehenden Liga.
- `bezeichnung`: optional, standardmäßig `Gesamt`; nach Entfernen äußerer
  Leerzeichen 1–100 Zeichen. Beispielsweise sind auch `Nord` und `Süd` möglich.

Ungültige Werte ergeben **400**, eine unbekannte Liga **404**. Eine identische
Kombination aus Saison, Liga und Bezeichnung ergibt **409 Conflict**.

## 9. Staffeln abrufen

`GET /staffeln` liefert alle Staffeln. Mit `jahr` und `halbjahr` liefert die Route
alle Ligen der gewählten Saison. Beide Filter gemeinsam angeben oder beide weglassen.
Nur ein Filter, leere Werte, Jahre außerhalb von 1–9999 oder ein anderes Halbjahr
als 1 oder 2 ergeben **400**.

```bash
curl --request GET 'http://localhost:8080/staffeln?jahr=2027&halbjahr=1'
```

Erwartet wird **200 OK** mit einer Liste, ohne passende Staffeln `[]`. Die Liste
ist nach Jahr und Halbjahr absteigend, danach Liga-Kürzel und Bezeichnung sortiert.
Jeder Eintrag enthält zusätzlich zur POST-Antwort die Felder `teamIds` und
`anzahlSpiele`. Die IDs stammen aus `SaisonTeam`, auch wenn noch keine Spiele
vorliegen. Ohne Zuordnung ist `teamIds` ein leeres Array.

```json
[
  {"id":41,"saisonId":9,"jahr":2027,"halbjahr":1,"ligaId":3,"ligaKuerzel":"A","bezeichnung":"Staffel 1","teamIds":[11,12,13],"anzahlSpiele":6},
  {"id":42,"saisonId":9,"jahr":2027,"halbjahr":1,"ligaId":3,"ligaKuerzel":"A","bezeichnung":"Staffel 2","teamIds":[14],"anzahlSpiele":0}
]
```

## 10. Spielplan erzeugen

`POST /staffeln/{staffelId}/spielplan` ordnet die übergebenen Teams der Staffel
für deren Saison zu und erzeugt alle Hin- und Rückspiele. Jedes Team spielt gegen
jedes andere einmal zu Hause und einmal auswärts.

```bash
curl --request POST 'http://localhost:8080/staffeln/1/spielplan' \
  --header 'Authorization: Bearer DEIN_TOKEN' \
  --header 'Content-Type: application/json' \
  --data '{
    "teamIds": [1, 2, 3]
  }'
```

Erwartet: **201 Created**, eine Liste aller erzeugten Spiele. Bei drei Teams
entstehen sechs Spiele: 1–2, 1–3, 2–1, 2–3, 3–1 und 3–2. Allgemein entstehen
für n Teams genau n × (n − 1) Spiele.

Ein einzelnes Spiel sieht zunächst beispielsweise so aus:

```json
{
  "id": 42,
  "staffelId": 1,
  "heimTeamId": 1,
  "auswaertsTeamId": 2,
  "spieltag": null,
  "datum": null,
  "ergebnis": null
}
```

Die tatsächliche `id` aus der Antwort wird für Termin und Ergebnis verwendet.
Spieltag, Datum und Ergebnis werden noch nicht gesetzt. Die Paarungen erhalten
keine automatisch berechnete zeitliche Reihenfolge.

- Mindestens zwei unterschiedliche, positive Team-IDs sind erforderlich: sonst **400**.
- Staffel und Teams müssen existieren: sonst **404**.
- Ein Team darf pro Saison nur einer Staffel angehören: Konflikte ergeben **409**.
- Bereits dieser Staffel zugeordnete Teams müssen im Request enthalten sein: sonst **409**.
- Pro Staffel kann nur ein Spielplan angelegt werden: erneuter Aufruf ergibt **409**.

Der Request überschreibt keinen vorhandenen Spielplan. Die Erstellung erfolgt
vollständig in einer Transaktion.

## 11. Spielplan abrufen

`GET /staffeln/{staffelId}/spielplan` liefert alle Spiele dieser Staffel mit
Heimteam-ID, Auswärtsteam-ID, Spieltag, Datum und aktuellem Ergebnis.

```bash
curl --request GET 'http://localhost:8080/staffeln/1/spielplan'
```

Erwartet: **200 OK**, eine nach Spiel-ID sortierte Liste von Spiel-Objekten wie
oben. Eine bestehende Staffel ohne Spiele liefert `[]`, eine unbekannte Staffel **404**.

## 12. Spieltag und Datum nachtragen oder ändern

`PATCH /spiele/{spielId}/termin` aktualisiert die Terminplanung eines bestehenden
Spiels. Heimteam und Auswärtsteam bleiben dabei erhalten.

```bash
curl --request PATCH 'http://localhost:8080/spiele/42/termin' \
  --header 'Authorization: Bearer DEIN_TOKEN' \
  --header 'Content-Type: application/json' \
  --data '{
    "spieltag": 3,
    "datum": "2027-03-05"
  }'
```

Spieltag und Datum können auch einzeln übergeben werden. Beispiel: Nur das Datum
ändern und den bisherigen Spieltag beibehalten:

```bash
curl --request PATCH 'http://localhost:8080/spiele/42/termin' \
  --header 'Authorization: Bearer DEIN_TOKEN' \
  --header 'Content-Type: application/json' \
  --data '{"datum":"2027-03-12"}'
```

Nur den Spieltag ändern:

```bash
curl --request PATCH 'http://localhost:8080/spiele/42/termin' \
  --header 'Authorization: Bearer DEIN_TOKEN' \
  --header 'Content-Type: application/json' \
  --data '{"spieltag":4}'
```

Erwartet: **200 OK** mit dem aktualisierten Spiel. Spieltage beginnen bei 1;
das Datum muss ein gültiges Datum im Format `YYYY-MM-DD` sein.
Mindestens eines der beiden Felder muss einen Wert enthalten, sonst **400**.
Nicht übergebene oder auf `null` gesetzte Felder behalten ihren bisherigen Stand.
Ein bereits gesetzter Wert kann über diesen Endpunkt nicht gelöscht werden.
Unbekannte Spiel-ID: **404**.

## 13. Ergebnis eintragen oder korrigieren

`PUT /spiele/{spielId}/ergebnis` speichert ein Ergebnis zum bestehenden Spiel.
Ein weiterer Aufruf für dasselbe Spiel ersetzt das bisherige Ergebnis.

```bash
curl --request PUT 'http://localhost:8080/spiele/42/ergebnis' \
  --header 'Authorization: Bearer DEIN_TOKEN' \
  --header 'Content-Type: application/json' \
  --data '{
    "heimLegs": 10,
    "auswaertsLegs": 8
  }'
```

Beispielantwort (**200 OK**, nach der Terminänderung aus dem Beispiel oben):

```json
{
  "id": 42,
  "staffelId": 1,
  "heimTeamId": 1,
  "auswaertsTeamId": 2,
  "spieltag": 4,
  "datum": "2027-03-12",
  "ergebnis": {
    "heimLegs": 10,
    "auswaertsLegs": 8
  }
}
```

Beide Leg-Werte sind erforderlich und müssen ganze Zahlen ab 0 sein; fehlende,
auf `null` gesetzte oder negative Werte ergeben **400**. `0:0` ist ein
eingetragenes Ergebnis. Ein noch nicht erfasstes Ergebnis wird als `null` geliefert.
Eine unbekannte Spiel-ID ergibt **404**. Das Ergebnis kann auch erfasst werden,
wenn Spieltag oder Datum noch fehlen.

## 14. Abmelden

`POST /auth/logout` widerruft genau den im Request verwendeten Token.
Der Token kann anschließend nicht mehr für geschützte Requests verwendet werden.

```bash
curl --request POST 'http://localhost:8080/auth/logout' \
  --header 'Authorization: Bearer DEIN_TOKEN'
```

Erwartet: **204 No Content**, ohne Antwort-Body. Andere Tokens desselben Benutzers
werden dadurch nicht widerrufen. Zum erneuten Anmelden `/auth/login` verwenden.

## Typische Testreihenfolge

1. `/ping` aufrufen.
2. Mit einem bestehenden Admin oder Hauptadmin anmelden und Token übernehmen.
3. Teams anlegen und deren IDs aus den Antworten oder `/teams` übernehmen.
4. `/ligen` abrufen und die gewünschte Liga-ID auswählen.
5. Staffel anlegen; `id` aus der Antwort als `staffelId` übernehmen.
6. Spielplan mit den tatsächlichen Team-IDs erzeugen.
7. Spielplan abrufen und eine Spiel-ID auswählen.
8. Spieltag und Datum für diese Spiel-ID setzen.
9. Ergebnis eintragen und gegebenenfalls korrigieren.
10. Spielplan erneut abrufen, um die gespeicherten Werte zu prüfen.
11. Abmelden.

## Häufige Statuscodes

| Status | Bedeutung |
|---|---|
| 200 | Abfrage oder Änderung erfolgreich |
| 201 | Datensatz oder Spielplan angelegt |
| 204 | Abgemeldet, kein Antwort-Body |
| 400 | Request enthält ungültige oder fehlende Werte |
| 401 | Anmeldung fehlt oder Token/Zugangsdaten sind ungültig bzw. abgelaufen |
| 403 | Benutzer hat keine ausreichende Berechtigung |
| 404 | Angegebene Ressource existiert nicht |
| 409 | Konflikt, etwa doppelte Staffel oder vorhandener Spielplan |

Die Fehlerantwort kann je nach Spring-Konfiguration unterschiedlich aussehen.
Die genannten Statuscodes sind für die Einordnung entscheidend.
