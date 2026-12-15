import {
  signIn, logout, onUserChange, getProfile, changeOwnPassword,
  staffEmail, parentEmail, DEFAULT_STAFF_PASSWORD, DEFAULT_PARENT_PASSWORD,
  getPendingRequests, approveRequest, rejectRequest
} from "./firebase.js";

const T = {
  ar: {
    schoolName: "المنهل الثانوية",
    schoolSub: "Al-Manhil Secondary School",
    chooseSection: "اختر القسم",
    boys: "بنين",
    girls: "بنات",
    back: "رجوع",
    chooseType: "اختر نوع الدخول",
    parent: "ولي أمر",
    supervisor: "مشرف",
    director: "مدير",
    password: "كلمة السر",
    login: "دخول",
    idParent: "رقم الدخول",
    idStaff: "رقم التلفون",
    loginTitle: { parent: "دخول ولي الأمر", supervisor: "دخول المشرف", director: "دخول المدير" },
    changeTitle: "تغيير كلمة السر",
    changeHint: "لازم تغير كلمة السر المؤقتة قبل ما تكمل",
    newPass: "كلمة السر الجديدة",
    confirmPass: "تأكيد كلمة السر",
    save: "حفظ",
    welcome: "أهلاً",
    logout: "تسجيل الخروج",
    soon: "الصفحات دي هتتكتب في الخطوة الجاية",
    openRequests: "طلبات أولياء الأمور",
    requestsTitle: "طلبات أولياء الأمور",
    noRequests: "مفيش طلبات في الانتظار",
    approve: "تأكيد",
    reject: "رفض",
    classLabel: "الفصل",
    phoneLabel: "رقم ولي الأمر",
    codeLabel: "رقم الدخول (بلّغه لولي الأمر):",
    roles: {
      general: "المدير العام",
      boysDirector: "مدير البنين",
      girlsDirector: "مدير البنات",
      supervisor: "مشرف",
      parent: "ولي أمر"
    },
    errEmpty: "اكتب الرقم وكلمة السر",
    errInvalid: "الرقم أو كلمة السر غلط",
    errWrongAccount: "الحساب ده مش تابع للقسم أو نوع الدخول اللي اخترته",
    errNoProfile: "الحساب ده مش مسجل في النظام",
    errNetwork: "مشكلة في الاتصال بالإنترنت",
    errTooMany: "محاولات كتير. استنى شوية وجرب تاني",
    errRecent: "سجل دخول تاني وبعدين غير كلمة السر",
    errShort: "كلمة السر لازم تكون 6 أحرف أو أرقام على الأقل",
    errMismatch: "كلمتين السر مش متطابقين",
    errSameDefault: "اختار كلمة سر غير الكلمة المؤقتة",
    errGeneric: "حصل خطأ، جرب تاني"
  },
  en: {
    schoolName: "Al-Manhil Secondary School",
    schoolSub: "المنهل الثانوية",
    chooseSection: "Choose Section",
    boys: "Boys",
    girls: "Girls",
    back: "Back",
    chooseType: "Choose Login Type",
    parent: "Parent",
    supervisor: "Supervisor",
    director: "Director",
    password: "Password",
    login: "Login",
    idParent: "Login code",
    idStaff: "Phone number",
    loginTitle: { parent: "Parent Login", supervisor: "Supervisor Login", director: "Director Login" },
    changeTitle: "Change Password",
    changeHint: "You must change the temporary password before continuing",
    newPass: "New password",
    confirmPass: "Confirm password",
    save: "Save",
    welcome: "Welcome",
    logout: "Log out",
    soon: "These screens will be built in the next step",
    openRequests: "Parent Requests",
    requestsTitle: "Parent Requests",
    noRequests: "No pending requests",
    approve: "Approve",
    reject: "Reject",
    classLabel: "Class",
    phoneLabel: "Parent phone",
    codeLabel: "Login code (give it to the parent):",
    roles: {
      general: "General Manager",
      boysDirector: "Boys Director",
      girlsDirector: "Girls Director",
      supervisor: "Supervisor",
      parent: "Parent"
    },
    errEmpty: "Enter the ID and password",
    errInvalid: "Wrong ID or password",
    errWrongAccount: "This account does not belong to the section or login type you chose",
    errNoProfile: "This account is not registered in the system",
    errNetwork: "Internet connection problem",
    errTooMany: "Too many attempts. Wait a bit and try again",
    errRecent: "Log in again, then change your password",
    errShort: "Password must be at least 6 characters",
    errMismatch: "The passwords do not match",
    errSameDefault: "Choose a password different from the temporary one",
    errGeneric: "Something went wrong, please try again"
  }
};

// أنواع الدخول والأدوار المسموحة لكل نوع
const ALLOWED_ROLES = {
  parent: ["parent"],
  supervisor: ["supervisor"],
  director: ["boysDirector", "girlsDirector", "general"]
};

const state = { lang: "ar", section: null, type: null, profile: null };

const $ = id => document.getElementById(id);
const screens = {};
document.querySelectorAll(".screen").forEach(s => {
  screens[s.id.replace("screen-", "")] = s;
});

function showScreen(name) {
  Object.values(screens).forEach(s => s.classList.remove("active"));
  screens[name].classList.add("active");
}

function t(key) {
  return T[state.lang][key] ?? key;
}

function showError(id, key) {
  const el = $(id);
  el.textContent = t(key);
  el.hidden = false;
}

function hideError(id) {
  $(id).hidden = true;
}

// تحويل أخطاء Firebase لرسائل مفهومة
function errorKey(err) {
  if (err.message === "NO_PROFILE") return "errNoProfile";
  if (err.message === "WRONG_ACCOUNT") return "errWrongAccount";
  const code = err.code || "";
  if (["auth/invalid-credential", "auth/wrong-password", "auth/user-not-found", "auth/invalid-email"].includes(code)) {
    return "errInvalid";
  }
  if (code === "auth/too-many-requests") return "errTooMany";
  if (code === "auth/network-request-failed") return "errNetwork";
  if (code === "auth/requires-recent-login") return "errRecent";
  return "errGeneric";
}

function applyLanguage(lang) {
  state.lang = lang;
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  document.querySelectorAll("[data-i18n]").forEach(el => {
    el.textContent = t(el.dataset.i18n);
  });
  updateLoginLabels();
  if (state.profile) renderDashboard();
}

function updateLoginLabels() {
  if (!state.type) return;
  $("login-title").textContent = T[state.lang].loginTitle[state.type];
  $("login-id-label").textContent = state.type === "parent" ? t("idParent") : t("idStaff");
  $("login-id").inputMode = state.type === "parent" ? "text" : "tel";
}

function renderDashboard() {
  const p = state.profile;
  if (!p) return;
  $("dash-name").textContent = `${t("welcome")} ${p.name || ""}`;
  $("dash-role").textContent = T[state.lang].roles[p.role] || "";
  $("dash-soon").textContent = t("soon");
  // زر الطلبات يظهر للمشرف بس
  $("open-requests").hidden = p.role !== "supervisor";
}

// بعد تسجيل الدخول: تغيير كلمة السر لو لازم، وإلا الشاشة الرئيسية
function routeAfterAuth() {
  if (state.profile.mustChangePassword) {
    showScreen("changePassword");
  } else {
    renderDashboard();
    showScreen("dashboard");
  }
}

// ===== طلبات أولياء الأمور (للمشرف) =====

// الفصول اللي المشرف مسؤول عنها
function mySupervisedClasses() {
  return state.profile?.classes || [];
}

async function showRequests() {
  hideError("requests-error");
  const list = $("requests-list");
  list.innerHTML = "";
  showScreen("requests");

  try {
    const all = await getPendingRequests(state.profile.section);
    const mine = all.filter(r => mySupervisedClasses().includes(r.classId));

    if (mine.length === 0) {
      list.innerHTML = `<p class="soon">${t("noRequests")}</p>`;
      return;
    }
    mine.forEach(r => renderRequest(list, r));
  } catch (err) {
    showError("requests-error", "errGeneric");
  }
}

function renderRequest(list, r) {
  const item = document.createElement("div");
  item.className = "request-item";
  item.innerHTML = `
    <h3></h3>
    <p class="cls"></p>
    <p class="phone"></p>
    <div class="request-actions">
      <button class="btn approve">${t("approve")}</button>
      <button class="btn btn-reject reject">${t("reject")}</button>
    </div>
    <div class="result"></div>
  `;
  item.querySelector("h3").textContent = r.studentName;
  item.querySelector(".cls").textContent = `${t("classLabel")}: ${r.classId}`;
  item.querySelector(".phone").textContent = `${t("phoneLabel")}: ${r.parentPhone}`;

  const approveBtn = item.querySelector(".approve");
  const rejectBtn = item.querySelector(".reject");

  approveBtn.addEventListener("click", async () => {
    approveBtn.disabled = true;
    rejectBtn.disabled = true;
    try {
      const code = await approveRequest(r);
      item.querySelector(".request-actions").remove();
      const box = document.createElement("div");
      box.className = "code-box";
      box.textContent = t("codeLabel");
      const strong = document.createElement("strong");
      strong.textContent = code;
      box.appendChild(strong);
      item.querySelector(".result").appendChild(box);
    } catch (err) {
      approveBtn.disabled = false;
      rejectBtn.disabled = false;
      showError("requests-error", "errGeneric");
    }
  });

  rejectBtn.addEventListener("click", async () => {
    rejectBtn.disabled = true;
    approveBtn.disabled = true;
    try {
      await rejectRequest(r.id);
      item.remove();
    } catch (err) {
      approveBtn.disabled = false;
      rejectBtn.disabled = false;
      showError("requests-error", "errGeneric");
    }
  });

  list.appendChild(item);
}

// ===== الأحداث =====

// اختيار اللغة
document.querySelectorAll("[data-lang]").forEach(btn => {
  btn.addEventListener("click", () => {
    localStorage.setItem("lang", btn.dataset.lang);
    applyLanguage(btn.dataset.lang);
    showScreen("section");
  });
});

// اختيار القسم
document.querySelectorAll("[data-section]").forEach(btn => {
  btn.addEventListener("click", () => {
    state.section = btn.dataset.section;
    showScreen("type");
  });
});

// اختيار نوع الدخول
document.querySelectorAll("[data-type]").forEach(btn => {
  btn.addEventListener("click", () => {
    state.type = btn.dataset.type;
    $("login-form").reset();
    hideError("login-error");
    updateLoginLabels();
    showScreen("login");
  });
});

// أزرار الرجوع
document.querySelectorAll("[data-back]").forEach(btn => {
  btn.addEventListener("click", () => showScreen(btn.dataset.back));
});

// زر الطلبات في الشاشة الرئيسية
$("open-requests").addEventListener("click", showRequests);

// تسجيل الدخول
$("login-form").addEventListener("submit", async e => {
  e.preventDefault();
  hideError("login-error");

  const id = $("login-id").value.trim();
  const pass = $("login-pass").value;
  if (!id || !pass) {
    showError("login-error", "errEmpty");
    return;
  }

  const submit = e.target.querySelector("button[type=submit]");
  submit.disabled = true;

  try {
    const email = state.type === "parent" ? parentEmail(state.section, id) : staffEmail(id);
    const cred = await signIn(email, pass);
    const profile = await getProfile(cred.user.uid);
    if (!profile) throw new Error("NO_PROFILE");

    const roleOk = ALLOWED_ROLES[state.type].includes(profile.role);
    const sectionOk = profile.role === "general" || profile.section === state.section;
    if (!roleOk || !sectionOk) throw new Error("WRONG_ACCOUNT");

    state.profile = profile;
    routeAfterAuth();
  } catch (err) {
    await logout().catch(() => {});
    showError("login-error", errorKey(err));
  } finally {
    submit.disabled = false;
  }
});

// تغيير كلمة السر في أول دخول
$("change-form").addEventListener("submit", async e => {
  e.preventDefault();
  hideError("change-error");

  const p1 = $("new-pass").value;
  const p2 = $("confirm-pass").value;

  if (p1.length < 6) return showError("change-error", "errShort");
  if (p1 !== p2) return showError("change-error", "errMismatch");
  if (p1 === DEFAULT_STAFF_PASSWORD || p1 === DEFAULT_PARENT_PASSWORD) {
    return showError("change-error", "errSameDefault");
  }

  try {
    await changeOwnPassword(p1);
    state.profile.mustChangePassword = false;
    $("change-form").reset();
    routeAfterAuth();
  } catch (err) {
    showError("change-error", errorKey(err));
  }
});

// تسجيل الخروج
$("logout-btn").addEventListener("click", async () => {
  await logout();
  state.profile = null;
  state.section = null;
  state.type = null;
  showScreen("section");
});

// ===== البداية =====
const savedLang = localStorage.getItem("lang");
applyLanguage(savedLang && T[savedLang] ? savedLang : "ar");

const unsubscribe = onUserChange(async user => {
  unsubscribe();
  if (user) {
    const profile = await getProfile(user.uid);
    if (profile) {
      state.profile = profile;
      routeAfterAuth();
      return;
    }
    await logout();
  }
  showScreen(savedLang && T[savedLang] ? "section" : "language");
});
