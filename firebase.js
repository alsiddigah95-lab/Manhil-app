import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updatePassword,
  createUserWithEmailAndPassword
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  updateDoc
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyA8i8ZVu8t4_tqIbGIErb6MjyYn-8LA3Qc",
  authDomain: "secondary-school-8d90a.firebaseapp.com",
  projectId: "secondary-school-8d90a",
  storageBucket: "secondary-school-8d90a.firebasestorage.app",
  messagingSenderId: "185118623717",
  appId: "1:185118623717:web:3a19424da8f30008b0910c"
};

// كلمات السر الافتراضية (لازم تكون 6 أحرف على الأقل)
export const DEFAULT_STAFF_PASSWORD = "123456";
export const DEFAULT_PARENT_PASSWORD = "202626";

const DOMAIN = "manhil.app";

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

// تطبيق ثاني بيُستخدم لإنشاء حسابات جديدة من غير ما يخرج المستخدم الحالي
const helperApp = initializeApp(firebaseConfig, "account-helper");
const helperAuth = getAuth(helperApp);

// تحويل الأرقام العربية لإنجليزية
export function normalizeDigits(value) {
  const ar = "٠١٢٣٤٥٦٧٨٩";
  const fa = "۰۱۲۳۴۵۶۷۸۹";
  return value
    .split("")
    .map(ch => {
      if (ar.includes(ch)) return String(ar.indexOf(ch));
      if (fa.includes(ch)) return String(fa.indexOf(ch));
      return ch;
    })
    .join("")
    .trim();
}

// إيميل داخلي للمشرفين والمديرين من رقم التلفون
export function staffEmail(phone) {
  const digits = normalizeDigits(phone).replace(/\D/g, "");
  return `${digits}@${DOMAIN}`;
}

// إيميل داخلي لولي الأمر من القسم ورقم الطالب
export function parentEmail(section, studentId) {
  const id = normalizeDigits(studentId).toLowerCase().replace(/[^a-z0-9-]/g, "");
  return `${section}-${id}@${DOMAIN}`;
}

export function signIn(email, password) {
  return signInWithEmailAndPassword(auth, email, password);
}

export function logout() {
  return signOut(auth);
}

export function onUserChange(callback) {
  return onAuthStateChanged(auth, callback);
}

export async function getProfile(uid) {
  const snap = await getDoc(doc(db, "users", uid));
  return snap.exists() ? snap.data() : null;
}

export async function changeOwnPassword(newPassword) {
  const user = auth.currentUser;
  await updatePassword(user, newPassword);
  await updateDoc(doc(db, "users", user.uid), { mustChangePassword: false });
}

// إنشاء حساب جديد (هنستخدمها في شاشات الإدارة)
export async function createAccount(email, password) {
  const cred = await createUserWithEmailAndPassword(helperAuth, email, password);
  const uid = cred.user.uid;
  await signOut(helperAuth);
  return uid;
}
