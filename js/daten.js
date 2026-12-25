// Einziger Ort, der mit Firebase spricht.
// Die Konfiguration ist kein Geheimnis. Den Zugriff schützen Login und firestore.rules.
import {
  addDoc, collection, connectAuthEmulator, connectFirestoreEmulator, deleteDoc, doc, getAuth, getFirestore,
  initializeApp, onAuthStateChanged, onSnapshot, sendPasswordResetEmail, serverTimestamp,
  signInWithEmailAndPassword, signOut,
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

/** Meldet jede Änderung an der gemeinsamen Kasse. Gibt eine Funktion zum Beenden zurück. */
export function beobachten(beiDaten, beiFehler) {
  const daten = {};
  const teile = ["mitglieder", "einzahlungen", "termine", "einstellungen"];
  const enden = teile.map((teil) => onSnapshot(collection(db, teil), (stand) => {
    daten[teil] = stand.docs.map((d) => ({ ...d.data({ serverTimestamps: "estimate" }), id: d.id }));
    if (teile.every((t) => daten[t])) beiDaten({ ...daten });
  }, beiFehler));
  return () => enden.forEach((ende) => ende());
}

const anlegen = (teil, eintrag) =>
  addDoc(collection(db, teil), { ...eintrag, von: auth.currentUser.uid, erstellt: serverTimestamp() });
export const neueEinzahlung = (datum, betraege) => anlegen("einzahlungen", { datum, betraege });
export const neuerTermin = (datum, zeit, ort) => anlegen("termine", { datum, zeit, ort });
export const loeschen = (teil, id) => deleteDoc(doc(db, teil, id));
