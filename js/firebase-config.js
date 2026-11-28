import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyC1B29lnjTRHIJbOss0vXDqGapABF3yHgc",
  authDomain: "helping-hands-9419d.firebaseapp.com",
  projectId: "helping-hands-9419d",
  storageBucket: "helping-hands-9419d.firebasestorage.app",
  messagingSenderId: "720401773859",
  appId: "1:720401773859:web:5829cf27fc7f6a0d424896",
  measurementId: "G-8ZNV78K204"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);