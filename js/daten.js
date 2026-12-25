// Einziger Ort, der mit Firebase spricht.
// Die Konfiguration ist kein Geheimnis. Den Zugriff schützen Login und firestore.rules.
import {
  addDoc, collection, connectAuthEmulator, connectFirestoreEmulator, createUserWithEmailAndPassword, deleteDoc, doc,
  getAuth, getDoc, getFirestore, initializeApp, onAuthStateChanged, onSnapshot, sendPasswordResetEmail,
  serverTimestamp, signInWithEmailAndPassword, signOut, writeBatch,
} from "../vendor/firebase.js";

const app = initializeApp({
  apiKey: "AIzaSyAB4vF_jLhnX3yeawM9YlEXQGFlXkQEN0s",
  authDomain: "vegas-boys-app.firebaseapp.com",
  projectId: "vegas-boys-app",
  storageBucket: "vegas-boys-app.firebasestorage.app",
  messagingSenderId: "569826847665",
  appId: "1:569826847665:web:53aa22d7f67f57ca12eb90",
});
const auth = getAuth(app);
const db = getFirestore(app);

// Lokale Tests laufen gegen den Firebase-Emulator statt gegen die echte Kasse.
if (location.hostname === "127.0.0.1") {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
}

export const anmelden = (email, passwort) => signInWithEmailAndPassword(auth, email, passwort);
export const abmelden = () => signOut(auth);
export const passwortVergessen = (email) => sendPasswordResetEmail(auth, email);
export const beiAnmeldung = (rueckruf) => onAuthStateChanged(auth, rueckruf);

/**
 * Meldet jede Änderung an der gemeinsamen Kasse. Gibt eine Funktion zum Beenden zurück.
 * Admin ist, wer in mitglieder/<UID> das Feld spieler: false hat. Alle anderen
 * haben dort die ID ihres Eintrags in der Sammlung spieler.
 */
export function beobachten(beiDaten, beiFehler) {
  const daten = {};
  const enden = [];
  const lauschen = (teil) => enden.push(onSnapshot(collection(db, teil), (stand) => {
    daten[teil] = stand.docs.map((d) => ({ ...d.data({ serverTimestamps: "estimate" }), id: d.id }));
    if (teil === "mitglieder") {
      daten.admin = daten.mitglieder.find((m) => m.id === auth.currentUser?.uid)?.spieler === false;
      if (daten.admin && !teile.includes("einladungen")) {
        teile.push("einladungen");
        lauschen("einladungen");
      }
    }
    if (teile.every((t) => daten[t])) beiDaten({ ...daten });
  }, beiFehler));
  const teile = ["mitglieder", "spieler", "einzahlungen", "termine", "einstellungen"];
  [...teile].forEach(lauschen);
  return () => enden.forEach((ende) => ende());
}

/** Liefert die Einladung zum Code aus dem Link oder undefined, wenn sie verbraucht ist. */
export const einladungLesen = async (code) => (await getDoc(doc(db, "einladungen", code))).data();

/** Legt das Konto an und verbindet es mit dem Spieler. Die Einladung gilt danach nicht mehr. */
export async function einladungAnnehmen(code, email, passwort) {
  const einladung = await einladungLesen(code);
  if (!einladung) throw Object.assign(new Error("Einladung verbraucht"), { code: "einladung-verbraucht" });
  try {
    await createUserWithEmailAndPassword(auth, email, passwort);
  } catch (fehler) {
    // Beim letzten Versuch wurde vielleicht nur das Konto fertig.
    if (fehler.code !== "auth/email-already-in-use") throw fehler;
    await signInWithEmailAndPassword(auth, email, passwort);
  }
  const buendel = writeBatch(db);
  buendel.set(doc(db, "mitglieder", auth.currentUser.uid), { spieler: einladung.spieler, einladung: code });
  buendel.delete(doc(db, "einladungen", code));
  await buendel.commit();
}

export const neuerSpieler = (name) => addDoc(collection(db, "spieler"), { name });
export async function neueEinladung(spieler) {
  const { id } = await addDoc(collection(db, "einladungen"), { spieler: spieler.id, name: spieler.name });
  return id;
}

const anlegen = (teil, eintrag) =>
  addDoc(collection(db, teil), { ...eintrag, von: auth.currentUser.uid, erstellt: serverTimestamp() });
export const neueEinzahlung = (datum, betraege) => anlegen("einzahlungen", { datum, betraege });
export const neuerTermin = (datum, zeit, ort) => anlegen("termine", { datum, zeit, ort });
export const loeschen = (teil, id) => deleteDoc(doc(db, teil, id));
