---
name: darts-frontend
description: Entwickelt das Vue-Frontend von dartsruitv2. Verwenden für moderne, responsive Seiten, reaktive Darts-Spielansichten, Score-Eingabe und UI-Verbesserungen.
---

# Darts-Frontend entwickeln

Setze die gewünschte Funktion in der bestehenden Website um. Prüfe zuerst `package.json`, `src/App.vue` und die für die Aufgabe relevanten Komponenten, Styles und Datenquellen. Verwende den vorhandenen Stack aus Vue 3, TypeScript und Vite. Übernimm vorhandene Komponenten, Designentscheidungen und Projektkonventionen, wenn sie zur Aufgabe passen.
Wichtig hierbei ist das die Website immer für mobil Anwendungen zugänglich ist.

## Oberfläche gestalten

- Gib jeder Ansicht eine klare Hauptaktion. In einer laufenden Partie müssen der aktive Spieler, der Restscore und die nächste Aktion auf einen Blick erkennbar sein. Nutze dafür klare Typografie, ausreichend Kontrast und gut lesbare, bei Bedarf tabellarische Ziffern.
- Gestalte vom schmalen Handy aus. Halte die Eingabe am Dartboard mit einer Hand bedienbar und nutze größere Bildschirme, um Eingabe, Spielstand und Verlauf gleichzeitig zu zeigen, wenn das beim Spielen hilft.
- Gib der Website eine erkennbare Darts-Identität. Stimme Typografie, Farben und Abstände aufeinander ab. Verwende grafische Anleihen an die Dartscheibe gezielt, damit Spielstand und Bedienung im Vordergrund bleiben.
- Verwende semantische Bedienelemente mit sichtbarem Tastaturfokus. Zeige den aktiven Spieler und Eingabefehler auch mit Text oder Symbolen. Respektiere `prefers-reduced-motion`, wenn du Animationen einsetzt.

## Interaktionen umsetzen

- Leite Anzeigen wie Restscore, aktiven Spieler und Verlauf aus dem vorhandenen Spielzustand ab. Halte Wertung und Spielregeln unabhängig vom Layout und verwende vorhandene Regeln oder Datenquellen.
- Gib nach dem Buchen oder Korrigieren einer Aufnahme direkt sichtbare Rückmeldung. Wenn die Aufgabe die Eingabe betrifft, prüfe, ob Score, Verlauf und Spielerwechsel zusammenpassen. Decke ungültige Eingaben, Überwerfen und Checkout ab, soweit der betreffende Spielmodus sie vorsieht.
- Richte Anzeigen und Rückmeldungen am tatsächlichen Datenfluss aus. Gestalte Lade-, Leer- und Fehlerzustände dort, wo sie in der jeweiligen Ansicht auftreten können.

## Änderungen prüfen

Führe `npm run build` im Verzeichnis der App aus. Prüfe bei sichtbaren Änderungen den betroffenen Ablauf im Browser auf einem schmalen und einem breiten Viewport, wenn eine Browserprüfung möglich ist. Prüfe bei Bedienänderungen auch Tastaturfokus und Eingabefeedback. Halte fest, wenn eine Prüfung offen bleibt.
