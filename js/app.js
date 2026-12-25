import {
  abmelden, anmelden, beiAnmeldung, beobachten, einladungAnnehmen, einladungLesen, loeschen, neueEinladung,
  neueEinzahlung, neuerSpieler, neuerTermin, passwortVergessen,
} from "./daten.js";
import { gesamtstand, inCent, naechsterTermin, summeEinzahlung, summeVon, tageBis, terminZeit } from "./logik.js";

// Gilt, solange es in der Datenbank kein Dokument einstellungen/kasse gibt.
const STANDARD = { ziel: "Las Vegas 2027", startstand: 50000 };

const $ = (auswahl) => document.querySelector(auswahl);
let daten = null;

const spieler = () => [...daten.spieler].sort((a, b) => a.name.localeCompare(b.name, "de"));
const nameVon = (id) => daten.spieler.find((s) => s.id === id)?.name;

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

// Der Admin ist kein Spieler und wird deshalb nirgends mit Namen genannt.
function vonWem(e) {
  const wer = nameVon(daten.mitglieder.find((m) => m.id === e.von)?.spieler);
  return `Eingetragen ${wer ? `von ${wer} ` : ""}am ${e.erstellt.toDate().toLocaleDateString("de-DE")}`;
}

function fehlerText(fehler) {
  return {
    "auth/invalid-credential": "E-Mail oder Passwort stimmt nicht.",
    "auth/wrong-password": "E-Mail oder Passwort stimmt nicht.",
    "auth/user-not-found": "E-Mail oder Passwort stimmt nicht.",
    "auth/too-many-requests": "Zu viele Versuche. Bitte warte ein paar Minuten.",
    "auth/network-request-failed": "Keine Verbindung zum Internet.",
    "auth/email-already-in-use": "Für diese E-Mail gibt es schon ein Konto.",
    "auth/weak-password": "Bitte wähle ein längeres Passwort.",
    "auth/invalid-email": "Diese E-Mail-Adresse ist ungültig.",
    "einladung-verbraucht": "Diese Einladung wurde schon benutzt.",
    "permission-denied": "Dafür fehlt dir die Berechtigung.",
  }[fehler.code] ?? "Das hat nicht geklappt. Bitte versuche es noch einmal.";
}

/** Sperrt den Knopf, bis die Aktion fertig ist, damit nichts doppelt gespeichert wird. */
async function ausfuehren(form, aktion) {
  const knopf = form.querySelector(".haupt");
  const meldung = form.querySelector(".fehler");
  meldung.textContent = "";
  // Ohne Netz würde Firebase endlos auf die Bestätigung warten.
  if (!navigator.onLine) {
    meldung.textContent = "Keine Verbindung zum Internet.";
    return;
  }
  knopf.disabled = true;
  try {
    await aktion();
  } catch (fehler) {
    console.error(fehler);
    meldung.textContent = fehlerText(fehler);
  } finally {
    knopf.disabled = false;
  }
}

function eintrag(titel, text, teil, e) {
  const li = el("li");
  const info = el("div");
  info.append(el("strong", titel), el("span", text, "leise"), el("div", vonWem(e), "leise"));
  const knopf = el("button", "Löschen", "loeschen");
  knopf.setAttribute("aria-label", `${titel} löschen`);
  knopf.onclick = () => {
    if (confirm(`„${titel}“ wirklich löschen?`)) {
      loeschen(teil, e.id).catch((fehler) => alert(fehlerText(fehler)));
    }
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
  const { startstand, ziel } = { ...STANDARD, ...daten.einstellungen.find((e) => e.id === "kasse") };
  $("#gesamt").textContent = euro(gesamtstand(startstand, daten.einzahlungen));
  $("#ziel").textContent = `Ziel: ${ziel}`;
  $("#startstand").textContent = `Startstand ${euro(startstand)} zählt zur gemeinsamen Kasse`;

  $("#spieler").replaceChildren(...spieler().map((s) => {
    const li = el("li", s.name);
    li.append(el("strong", euro(summeVon(s.id, daten.einzahlungen))));
    return li;
  }));
  for (const knopf of document.querySelectorAll("[data-dialog=einzahlung]")) knopf.hidden = !daten.spieler.length;
  if (!daten.spieler.length) $("#spieler").append(el("li", "Noch keine"));

  const einzahlungen = [...daten.einzahlungen].sort((a, b) => b.datum.localeCompare(a.datum) || b.erstellt.toMillis() - a.erstellt.toMillis());
  $("#verlauf").replaceChildren(...einzahlungen.map((e) => {
    const wer = Object.entries(e.betraege).map(([id, cent]) => `${nameVon(id) ?? "Unbekannt"}: ${euro(cent)}`).sort().join(", ");
    return eintrag(`${datumText(e.datum)}: ${euro(summeEinzahlung(e))}`, wer, "einzahlungen", e);
  }));
  if (!einzahlungen.length) $("#verlauf").append(el("li", "Noch keine Verluste eingetragen."));

  const termine = [...daten.termine].sort((a, b) => terminZeit(a) - terminZeit(b));
  $("#terminliste").replaceChildren(...termine.map((t) =>
    eintrag(`${datumText(t.datum)}, ${t.zeit} Uhr`, t.ort, "termine", t)));
  if (!termine.length) $("#terminliste").append(el("li", "Noch keine Termine."));

  $("nav a[href='#admin']").hidden = !daten.admin;
  if (daten.admin) $("#zugaenge").replaceChildren(...spieler().map(zugang));
}

function zugang(s) {
  const konto = daten.mitglieder.find((m) => m.spieler === s.id);
  const einladung = daten.einladungen.find((e) => e.spieler === s.id);
  const li = el("li");
  const info = el("div");
  info.append(el("strong", s.name), el("span", konto ? "Hat Zugang" : einladung ? "Link erstellt, noch nicht benutzt" : "Noch nicht eingeladen", "leise"));
  const reihe = el("div", "", "knopfreihe");
  const knopf = (text, aktion) => {
    const k = el("button", text, "loeschen");
    k.setAttribute("aria-label", `${text}: ${s.name}`);
    k.onclick = () => aktion().catch((fehler) => alert(fehlerText(fehler)));
    reihe.append(k);
  };
  if (konto) {
    knopf("Zugang entziehen", async () => {
      if (confirm(`${s.name} den Zugang entziehen? Die Beträge bleiben erhalten.`)) await loeschen("mitglieder", konto.id);
    });
  } else {
    knopf(einladung ? "Link teilen" : "Einladen", async () => {
      const code = einladung?.id ?? await neueEinladung(s);
      await teilen(s.name, `${location.origin}${location.pathname}#einladung=${code}`);
    });
    if (einladung) knopf("Link löschen", () => loeschen("einladungen", einladung.id));
    else if (!daten.einzahlungen.some((e) => e.betraege[s.id])) {
      knopf("Entfernen", async () => {
        if (confirm(`${s.name} wirklich entfernen?`)) await loeschen("spieler", s.id);
      });
    }
  }
  li.append(info, reihe);
  return li;
}

async function teilen(name, url) {
  if (navigator.share && matchMedia("(pointer: coarse)").matches) {
    try {
      await navigator.share({ title: "Vegas Boys", text: `Hallo ${name}, hier ist dein Zugang zur Vegas-Boys-App:`, url });
      return;
    } catch (fehler) {
      if (fehler.name === "AbortError") return;
    }
  }
  // Auch zum Kopieren von Hand, falls der Browser die Zwischenablage sperrt.
  await navigator.clipboard?.writeText(url).catch(() => {});
  prompt(`Link für ${name}. Er ist kopiert, du kannst ihn direkt einfügen:`, url);
}

function zeigeSeite() {
  if (!daten) return;
  const aktiv = ["kasse", "termine", ...(daten.admin ? ["admin"] : [])].find((id) => location.hash === `#${id}`) ?? "start";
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
    dialog.querySelector(".fehler").textContent = "";
    if (dialog.id === "einzahlung") {
      dialog.querySelector("[name=datum]").value = heute();
      $("#betraege").replaceChildren(...spieler().map((s) => {
        const label = el("label", s.name);
        const feld = el("input");
        Object.assign(feld, { name: s.id, inputMode: "decimal", placeholder: "0 €", autocomplete: "off" });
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
  const form = ereignis.target;
  const { datum, ...felder } = Object.fromEntries(new FormData(form));
  const alle = Object.entries(felder).map(([id, text]) => [id, inCent(text)]);
  const betraege = Object.fromEntries(alle.filter(([, cent]) => cent !== 0));
  const fehler = alle.some(([, cent]) => cent === null) ? "Bitte Beträge wie 20 oder 12,50 eingeben."
    : Object.keys(betraege).length === 0 ? "Bitte mindestens einen Betrag eintragen." : "";
  if (fehler) {
    form.querySelector(".fehler").textContent = fehler;
    return;
  }
  ausfuehren(form, async () => {
    await neueEinzahlung(datum, betraege);
    $("#einzahlung").close();
  });
};

$("#termin form").onsubmit = (ereignis) => {
  ereignis.preventDefault();
  const form = ereignis.target;
  const { datum, zeit, ort } = Object.fromEntries(new FormData(form));
  ausfuehren(form, async () => {
    await neuerTermin(datum, zeit, ort.trim());
    $("#termin").close();
  });
};

$("#login").onsubmit = (ereignis) => {
  ereignis.preventDefault();
  const form = ereignis.target;
  const { email, passwort } = Object.fromEntries(new FormData(form));
  ausfuehren(form, () => anmelden(email.trim(), passwort));
};

$("#vergessen").onclick = () => {
  const form = $("#login");
  if (!form.elements.email.reportValidity()) return;
  ausfuehren(form, async () => {
    await passwortVergessen(form.elements.email.value.trim());
    alert("Falls es dieses Konto gibt, kommt gleich eine E-Mail zum Zurücksetzen.");
  });
};

$("#neue-spieler").onsubmit = (ereignis) => {
  ereignis.preventDefault();
  const form = ereignis.target;
  const namen = form.elements.namen.value.split(",").map((n) => n.trim()).filter(Boolean);
  const vergeben = daten.spieler.map((s) => s.name);
  ausfuehren(form, async () => {
    await Promise.all([...new Set(namen)].filter((n) => !vergeben.includes(n)).map(neuerSpieler));
    form.reset();
  });
};

let beitritt = false;
$("#einladung").onsubmit = (ereignis) => {
  ereignis.preventDefault();
  const form = ereignis.target;
  const { email, passwort } = Object.fromEntries(new FormData(form));
  ausfuehren(form, async () => {
    beitritt = true;
    try {
      await einladungAnnehmen(einladungsCode(), email.trim(), passwort);
    } finally {
      beitritt = false;
    }
    history.replaceState(null, "", "#start");
    form.reset();
    starten(true);
  });
};

for (const knopf of document.querySelectorAll(".abmelden")) knopf.onclick = () => abmelden();

function ausblenden() {
  daten = null;
  for (const e of document.querySelectorAll(".seite, nav, #gesperrt")) e.hidden = true;
  for (const dialog of document.querySelectorAll("dialog[open]")) dialog.close();
}

const einladungsCode = () => /^#einladung=([\w-]+)$/.exec(location.hash)?.[1];

/** Zeigt das Formular zur Einladung im Link. Ohne gültige Einladung erscheint die Ersatzseite. */
async function zeigeEinladung(ersatz) {
  const code = einladungsCode();
  const einladung = code && await einladungLesen(code).catch(console.error);
  if (einladung) {
    $("#einladung-titel").textContent = `Hallo ${einladung.name}, willkommen bei den Vegas Boys!`;
    $("#status").textContent = "";
    $("#einladung").hidden = false;
  } else {
    ersatz();
    if (code) $("#status").textContent = "Dieser Einladungslink gilt nicht mehr. Hast du schon ein Konto, melde dich einfach an.";
  }
}

let beenden = () => {};
function starten(angemeldet) {
  beenden();
  beenden = () => {};
  ausblenden();
  $("#login").reset();
  $("#status").textContent = "Lädt …";
  if (!angemeldet) {
    zeigeEinladung(() => {
      $("#login").hidden = false;
      $("#status").textContent = "";
    });
    return;
  }
  beenden = beobachten((neu) => {
    const erstesMal = !daten;
    daten = neu;
    zeigen();
    if (erstesMal) {
      $("#status").textContent = "";
      $("nav").hidden = false;
      zeigeSeite();
    }
  }, (fehler) => {
    console.error(fehler);
    beenden();
    ausblenden();
    zeigeEinladung(() => {
      $("#gesperrt").hidden = false;
      $("#status").textContent = fehler.code === "permission-denied"
        ? "Dein Konto ist nicht freigeschaltet."
        : "Die Kasse lässt sich gerade nicht laden. Bitte öffne die App neu.";
    });
  });
}
// Während eine Einladung angenommen wird, fehlt dem neuen Konto noch die Berechtigung.
beiAnmeldung((nutzer) => { if (!beitritt) starten(Boolean(nutzer)); });

addEventListener("hashchange", zeigeSeite);
// Beim Zurückkehren in die App den Countdown auffrischen.
document.addEventListener("visibilitychange", () => { if (!document.hidden && daten) zeigeCountdown(); });
