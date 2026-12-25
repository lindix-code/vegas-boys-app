// Nur diese Teile von Firebase landen in vendor/firebase.js (Befehl: siehe README).
export { initializeApp } from "firebase/app";
export {
  connectAuthEmulator, createUserWithEmailAndPassword, getAuth, onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut,
} from "firebase/auth";
export {
  addDoc, collection, connectFirestoreEmulator, deleteDoc, doc, getDoc, getFirestore, onSnapshot, serverTimestamp, writeBatch,
} from "firebase/firestore";
