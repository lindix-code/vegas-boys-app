import { laden, speichern } from "./daten.js";
import { gesamtstand, inCent, naechsterTermin, summeProSpieler, tageBis, terminZeit } from "./logik.js";

const $ = (auswahl) => document.querySelector(auswahl);
let daten = laden();

const euro = (cent) =>
  new Intl.NumberFormat("de-DE", {
    style: "currency", currency: "EUR", minimumFractionDigits: cent % 100 ? 2 : 0, maximumFractionDigits: 2,
  }).format(cent / 100);
const datumText = (datum) =>
  new Date(`${datum}T12:00`).toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "long", year: "numeric" });

// Texte immer über textContent setzen, nie als HTML: Eingaben kommen von Nutzern.
function el(tag, text = "", klasse = "") {
  const e = document.createElement(tag);
  e.textContent = text;
  if (klasse) e.className = klasse;
  return e;
}

function aendern(neu) {
  const naechste = { ...daten, ...neu };
  try {
    speichern(naechste);
  } catch {
    alert("Speichern hat nicht geklappt. Ist der private Modus an?");
    return false;
  }
  daten = naechste;
  zeigen();
  return true;
}

function eintrag(titel, text, liste, id) {
  const li = el("li");
  const info = el("div");
  info.append(el("strong", titel), el("span", text, "leise"));
  const knopf = el("button", "Löschen", "loeschen");
  knopf.setAttribute("aria-label", `${titel} löschen`);
  knopf.onclick = () => {
    if (confirm(`„${titel}“ wirklich löschen?`)) aendern({ [liste]: daten[liste].filter((e) => e.id !== id) });
  };
  li.append(info, knopf);
  return li;
}

function zeigeCountdown() {
  const jetzt = new Date();
  const termin = naechsterTermin(daten.termine, jetzt);
  const info = el("div");
  info.append(el("span", "Nächster Spieleabend"));
  if (!termin) {
    info.append(el("strong", "Noch kein Termin"));
    $("#countdown").replaceChildren(info);
    return;
  }
  info.append(el("strong", `${datumText(termin.datum)}, ${termin.zeit} Uhr`), el("span", termin.ort));
  const tage = tageBis(termin.datum, jetzt);
  const zahl = el("div", "", "zahl");
  if (tage === 0) zahl.append(el("strong", "Heute!"));
  else zahl.append(el("span", String(tage), "tage"), el("span", tage === 1 ? "Tag" : "Tage"));
  $("#countdown").replaceChildren(info, zahl);
}

function zeigen() {
  zeigeCountdown();
  $("#gesamt").textContent = euro(gesamtstand(daten));
  $("#ziel").textContent = `Ziel: ${daten.ziel}`;
  $("#startstand").textContent = `Startstand ${euro(daten.startstand)} zählt zur gemeinsamen Kasse`;

  const summen = summeProSpieler(daten);
  $("#spieler").replaceChildren(...daten.spieler.map((name, i) => {
    const li = el("li", name);
    li.append(el("strong", euro(summen[i])));
    return li;
  }));

  const einzahlungen = [...daten.einzahlungen].sort((a, b) => b.datum.localeCompare(a.datum));
  $("#verlauf").replaceChildren(...einzahlungen.map((e) => {
    const wer = daten.spieler.flatMap((name, i) => (e.betraege[i] ? `${name}: ${euro(e.betraege[i])}` : [])).join(", ");
    const summe = e.betraege.reduce((a, b) => a + b, 0);
    return eintrag(`${datumText(e.datum)}: ${euro(summe)}`, wer, "einzahlungen", e.id);
  }));
  if (!einzahlungen.length) $("#verlauf").append(el("li", "Noch keine Einzahlungen."));

  const termine = [...daten.termine].sort((a, b) => terminZeit(a) - terminZeit(b));
  $("#terminliste").replaceChildren(...termine.map((t) =>
    eintrag(`${datumText(t.datum)}, ${t.zeit} Uhr`, t.ort, "termine", t.id)));
  if (!termine.length) $("#terminliste").append(el("li", "Noch keine Termine."));
}

function zeigeSeite() {
  const aktiv = ["kasse", "termine"].find((id) => location.hash === `#${id}`) ?? "start";
  for (const seite of document.querySelectorAll(".seite")) seite.hidden = seite.id !== aktiv;
  for (const link of document.querySelectorAll("nav a")) {
    if (link.hash === `#${aktiv}`) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  scrollTo(0, 0);
}

function heute() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}

for (const knopf of document.querySelectorAll("[data-dialog]")) {
  knopf.onclick = () => {
    const dialog = $(`#${knopf.dataset.dialog}`);
    dialog.querySelector("form").reset();
    if (dialog.id === "einzahlung") {
      dialog.querySelector("[name=datum]").value = heute();
      dialog.querySelector(".fehler").textContent = "";
      $("#betraege").replaceChildren(...daten.spieler.map((name) => {
        const label = el("label", name);
        const feld = el("input");
        Object.assign(feld, { name: "betrag", inputMode: "decimal", placeholder: "0 €", autocomplete: "off" });
        label.append(feld);
        return label;
      }));
    }
    dialog.showModal();
  };
}
for (const knopf of document.querySelectorAll("[data-schliessen]")) {
  knopf.onclick = () => knopf.closest("dialog").close();
}

$("#einzahlung form").onsubmit = (ereignis) => {
  ereignis.preventDefault();
  const form = new FormData(ereignis.target);
  const betraege = form.getAll("betrag").map(inCent);
  const fehler = betraege.includes(null) ? "Bitte Beträge wie 20 oder 12,50 eingeben."
    : betraege.every((b) => b === 0) ? "Bitte mindestens einen Betrag eintragen." : "";
  $("#einzahlung .fehler").textContent = fehler;
  if (fehler) return;
  const neu = { id: crypto.randomUUID(), datum: form.get("datum"), betraege };
  if (aendern({ einzahlungen: [...daten.einzahlungen, neu] })) $("#einzahlung").close();
};

$("#termin form").onsubmit = (ereignis) => {
  ereignis.preventDefault();
  const form = new FormData(ereignis.target);
  const neu = { id: crypto.randomUUID(), datum: form.get("datum"), zeit: form.get("zeit"), ort: form.get("ort").trim() };
  if (aendern({ termine: [...daten.termine, neu] })) $("#termin").close();
};

addEventListener("hashchange", zeigeSeite);
// Beim Zurückkehren in die App den Countdown auffrischen.
document.addEventListener("visibilitychange", () => { if (!document.hidden) zeigeCountdown(); });
zeigen();
zeigeSeite();
