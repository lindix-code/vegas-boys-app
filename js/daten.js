// Einziger Ort, der Daten liest und schreibt. Später ersetzt Firebase den
// Gerätespeicher. Keine echten Namen oder Beträge hier eintragen: Das Repo ist öffentlich.
const SCHLUESSEL = "vegas-boys-test-v1";

// Beträge sind immer ganze Cent, damit beim Addieren nichts gerundet wird.
const BEISPIEL = {
  ziel: "Las Vegas 2027",
  startstand: 50000,
  spieler: ["Spieler 1", "Spieler 2", "Spieler 3", "Spieler 4", "Spieler 5", "Spieler 6"],
  einzahlungen: [],
  termine: [{ id: "beispiel", datum: "2027-01-09", zeit: "19:00", ort: "Beispieltermin" }],
};

export function laden() {
  try {
    return JSON.parse(localStorage.getItem(SCHLUESSEL)) ?? structuredClone(BEISPIEL);
  } catch {
    return structuredClone(BEISPIEL);
  }
}

export function speichern(daten) {
  localStorage.setItem(SCHLUESSEL, JSON.stringify(daten));
}
