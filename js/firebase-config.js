import { initializeApp } from "https://gstatic.com";
import { getAuth } from "https://gstatic.com";
import { getFirestore } from "https://gstatic.com";

const firebaseConfig = {
  apiKey: "AIzaSyC1B29lnjTRHIJbOss0vXDqGapABF3yHgc",
  authDomain: "://firebaseapp.com",
  projectId: "helping-hands-9419d",
  storageBucket: "helping-hands-9419d.firebasestorage.app",
  messagingSenderId: "720401773859",
  appId: "1:720401773859:web:5829cf27fc7f6a0d424896",
  measurementId: "G-8ZNV78K204"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);