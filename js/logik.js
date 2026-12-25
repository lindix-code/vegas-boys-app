/** Liest "12", "12,5", "12,50" oder "12.50" als Cent. Leer ergibt 0, Ungültiges null. */
export function inCent(text) {
  const wert = text.trim();
  if (!wert) return 0;
  const treffer = /^(\d{1,6})(?:[.,](\d{1,2}))?$/.exec(wert);
  return treffer ? Number(treffer[1]) * 100 + Number((treffer[2] ?? "").padEnd(2, "0")) : null;
}

const summe = (zahlen) => zahlen.reduce((a, b) => a + b, 0);

/** Beträge sind ganze Cent, damit beim Addieren nichts gerundet wird. */
export function summeEinzahlung(einzahlung) {
  return summe(Object.values(einzahlung.betraege));
}

export function summeVon(id, einzahlungen) {
  return summe(einzahlungen.map((e) => e.betraege[id] ?? 0));
}

export function gesamtstand(startstand, einzahlungen) {
  return startstand + summe(einzahlungen.map(summeEinzahlung));
}

export function terminZeit(termin) {
  return new Date(`${termin.datum}T${termin.zeit}`);
}

export function naechsterTermin(termine, jetzt) {
  return termine.filter((t) => terminZeit(t) >= jetzt).sort((a, b) => terminZeit(a) - terminZeit(b))[0];
}

/** Zählt Kalendertage, damit die Zeitumstellung das Ergebnis nicht verschiebt. */
export function tageBis(datum, jetzt) {
  const [jahr, monat, tag] = datum.split("-").map(Number);
  const heute = Date.UTC(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate());
  return Math.round((Date.UTC(jahr, monat - 1, tag) - heute) / 86400000);
}
