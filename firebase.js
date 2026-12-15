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
  setDoc,
  updateDoc,
  addDoc,
  collection,
  getDocs,
  query,
  where,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyA8i8ZVu8t4_tqIbGIErb6MjyYn-8LA3Qc",
  authDomain: "secondary-school-8d90a.firebaseapp.com",
  projectId: "secondary-school-8d90a",
  storageBucket: "secondary-school-8d90a.firebasestorage.app",
  messagingSenderId: "185118623717",
  appId: "1:185118623717:web:3a19424da8f30008b0910c"
};

export const DEFAULT_STAFF_PASSWORD = "123456";
export const DEFAULT_PARENT_PASSWORD = "202626";

const DOMAIN = "manhil.app";

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

// تطبيق ثاني لإنشاء حسابات من غير ما يخرج المستخدم الحالي
const helperApp = initializeApp(firebaseConfig, "account-helper");
const helperAuth = getAuth(helperApp);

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

export function staffEmail(phone) {
  const digits = normalizeDigits(phone).replace(/\D/g, "");
  return `${digits}@${DOMAIN}`;
}

export function parentEmail(section, code) {
  const id = normalizeDigits(code).replace(/[^0-9]/g, "");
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

async function createAccount(email, password) {
  const cred = await createUserWithEmailAndPassword(helperAuth, email, password);
  const uid = cred.user.uid;
  await signOut(helperAuth);
  return uid;
}

// ولي الأمر: تسجيل طلب بدون حساب
export function submitParentRequest({ section, classId, studentName, parentPhone }) {
  return addDoc(collection(db, "parentRequests"), {
    section,
    classId,
    studentName: studentName.trim(),
    parentPhone: normalizeDigits(parentPhone).replace(/\D/g, ""),
    status: "pending",
    createdAt: serverTimestamp()
  });
}

// المشرف: الطلبات المعلقة في قسمه
export async function getPendingRequests(section) {
  const q = query(
    collection(db, "parentRequests"),
    where("section", "==", section),
    where("status", "==", "pending")
  );
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

// المشرف: تأكيد الطلب وتوليد رقم الدخول
export async function approveRequest(request) {
  for (let i = 0; i < 15; i++) {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const email = parentEmail(request.section, code);
    try {
      const uid = await createAccount(email, DEFAULT_PARENT_PASSWORD);
      await setDoc(doc(db, "users", uid), {
        role: "parent",
        name: request.studentName,
        section: request.section,
        classId: request.classId,
        phone: request.parentPhone,
        loginCode: code,
        mustChangePassword: true
      });
      await updateDoc(doc(db, "parentRequests", request.id), {
        status: "approved",
        loginCode: code
      });
      return code;
    } catch (err) {
      if (err.code !== "auth/email-already-in-use") throw err;
    }
  }
  throw new Error("CODE_FAILED");
}

// المشرف: رفض الطلب
export function rejectRequest(requestId) {
  return updateDoc(doc(db, "parentRequests", requestId), { status: "rejected" });
    }
