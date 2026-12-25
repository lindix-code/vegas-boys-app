# Vegas Boys App

Web-App für die Reisekasse und die Spieleabende der Vegas Boys.

Sie läuft auf GitHub Pages. Login und Daten liegen bei Firebase (Projekt `vegas-boys-app`).

- `index.html`, `style.css`: Aufbau und Aussehen
- `js/app.js`: Anzeige und Knöpfe
- `js/logik.js`: Summen und Countdown
- `js/daten.js`: Verbindung zu Firebase
- `firestore.rules`: wer was lesen und ändern darf
- `vendor/firebase.js`: gebündeltes Firebase, nicht von Hand ändern

Dieses Repository ist öffentlich. Keine Passwörter, echten Namen oder Beträge eintragen.

Verlust und Einzahlung sind dasselbe: Was jemand beim Spielen verliert, zählt für die Reisekasse. Im Code heißt das `einzahlungen`. Die App schreibt nur mit, es fließt kein Geld.

## Mitspieler einladen

Der Admin legt Mitspieler in der App im Bereich **Admin** an und schickt jedem seinen Einladungslink. Damit legt die Person ihr eigenes Konto an. Jeder Link gilt nur einmal.

## Admin einrichten

1. Firebase-Konsole, Authentication: Nutzer anlegen und die **Nutzer-UID** kopieren.
2. Firestore, Sammlung `mitglieder`: Dokument mit der Nutzer-UID als ID und dem Feld `spieler` (boolean) mit dem Wert `false`.

Der Admin erscheint in der App nicht als Mitspieler und nicht mit Namen.

## Startstand und Ziel

Startstand und Ziel ändert man im Dokument `einstellungen/kasse` mit den Feldern `startstand` (number, in Cent) und `ziel` (string).

## Regeln ändern

`firestore.rules` wirkt erst, wenn der Inhalt in der Firebase-Konsole unter Firestore, Regeln veröffentlicht ist.

## Lokal testen

Unter `127.0.0.1` nutzt die App den Firebase-Emulator (braucht Java), nie die echte Kasse:

```
npx firebase-tools emulators:start --project vegas-boys-app
npx http-server -a 127.0.0.1
```

## Firebase aktualisieren

```
npm install --no-save firebase esbuild
npx esbuild vendor/firebase-auswahl.js --bundle --minify --format=esm --target=es2020 --legal-comments=eof --outfile=vendor/firebase.js
```
