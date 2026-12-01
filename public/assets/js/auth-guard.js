import { FIREBASE_CONFIG, isFirebaseConfigured } from "./firebase-config.js";

const DEMO_STORAGE_KEY = "pt_logs_demo_db_v1";
const DEMO_SESSION_KEY = "pt_logs_demo_session_v1";

/**
 * 한국 시간(Asia/Seoul) 기준 YYYY-MM-DD 문자열 반환
 */
export function getSeoulDateKey(date = new Date()) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  });
  return formatter.format(date);
}

/**
 * YYYY-MM-DD 문자열에 일수를 더한 YYYY-MM-DD 반환
 */
export function addDaysToDateKey(dateKey, days) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + days));
  return utc.toISOString().slice(0, 10);
}

/**
 * 기준 날짜가 포함된 주의 월요일~일요일 dateKey 배열(7일) 반환
 */
export function getWeekDateKeys(baseDateKey = getSeoulDateKey()) {
  const [y, m, d] = baseDateKey.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  const day = utc.getUTCDay(); // 0(일) ~ 6(토)
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = addDaysToDateKey(baseDateKey, diffToMonday);
  return Array.from({ length: 7 }, (_, i) => addDaysToDateKey(monday, i));
}

/**
 * 날짜 키를 한국어 표기로 변환 (예: 2026년 12월 1일 (화))
 */
export function formatKoreanDate(dateKey) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  const weekdays = ["일", "월", "화", "수", "목", "금", "토"];
  return `${y}년 ${m}월 ${d}일 (${weekdays[utc.getUTCDay()]})`;
}

async function sha256Hex(text) {
  const data = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function generateRandomCode(length = 12) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 혼동 문자(0,O,1,I) 제외
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

function generateRandomHex(bytesLen = 8) {
  const bytes = new Uint8Array(bytesLen);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/* ==========================================================================
   데모 모드 로컬 저장소 (Firebase 설정 전 UI/기능 테스트용)
   ========================================================================== */
function createInitialDemoDb() {
  const today = getSeoulDateKey();
  const weekKeys = getWeekDateKeys(today);
  const prevWeekStart = addDaysToDateKey(weekKeys[0], -7);

  return {
    trainer: {
      uid: "demo-trainer-1",
      name: "이소영 트레이너",
      email: "trainer@example.com",
      active: true
    },
    members: {
      "demo-member-1": {
        uid: "demo-member-1",
        trainerId: "demo-trainer-1",
        name: "김민준",
        active: true,
        code: "DEMO2026PT01",
        createdAt: prevWeekStart
      },
      "demo-member-2": {
        uid: "demo-member-2",
        trainerId: "demo-trainer-1",
        name: "박서연",
        active: true,
        code: "DEMO2026PT02",
        createdAt: prevWeekStart
      },
      "demo-member-3": {
        uid: "demo-member-3",
        trainerId: "demo-trainer-1",
        name: "정우성",
        active: false,
        code: "DEMO2026PT03",
        createdAt: prevWeekStart
      }
    },
    exercises: {
      "demo-member-1": [
        { id: "ex-1", name: "스쿼트", active: true, sortOrder: 1 },
        { id: "ex-2", name: "런지", active: true, sortOrder: 2 },
        { id: "ex-3", name: "플랭크", active: true, sortOrder: 3 },
        { id: "ex-4", name: "스트레칭", active: true, sortOrder: 4 },
        { id: "ex-5", name: "유산소 30분", active: true, sortOrder: 5 }
      ],
      "demo-member-2": [
        { id: "ex-1", name: "힙 브릿지", active: true, sortOrder: 1 },
        { id: "ex-2", name: "푸시업", active: true, sortOrder: 2 },
        { id: "ex-3", name: "플랭크", active: true, sortOrder: 3 },
        { id: "ex-4", name: "폼롤러 스트레칭", active: true, sortOrder: 4 }
      ],
      "demo-member-3": [
        { id: "ex-1", name: "스쿼트", active: true, sortOrder: 1 },
        { id: "ex-2", name: "유산소 20분", active: true, sortOrder: 2 }
      ]
    },
    records: {
      "demo-member-1": {
        [addDaysToDateKey(weekKeys[0], -5)]: {
          dateKey: addDaysToDateKey(weekKeys[0], -5),
          exerciseIds: ["ex-1", "ex-3"],
          exerciseNames: ["스쿼트", "플랭크"],
          weightKg: 74.2,
          updatedAt: new Date().toISOString()
        },
        [addDaysToDateKey(weekKeys[0], -3)]: {
          dateKey: addDaysToDateKey(weekKeys[0], -3),
          exerciseIds: ["ex-2", "ex-4", "ex-5"],
          exerciseNames: ["런지", "스트레칭", "유산소 30분"],
          weightKg: 73.8,
          updatedAt: new Date().toISOString()
        },
        [weekKeys[0]]: {
          dateKey: weekKeys[0],
          exerciseIds: ["ex-1", "ex-4"],
          exerciseNames: ["스쿼트", "스트레칭"],
          weightKg: 73.5,
          updatedAt: new Date().toISOString()
        }
      },
      "demo-member-2": {
        [addDaysToDateKey(weekKeys[0], -4)]: {
          dateKey: addDaysToDateKey(weekKeys[0], -4),
          exerciseIds: ["ex-1", "ex-2"],
          exerciseNames: ["힙 브릿지", "푸시업"],
          weightKg: 58.4,
          updatedAt: new Date().toISOString()
        },
        [weekKeys[0]]: {
          dateKey: weekKeys[0],
          exerciseIds: ["ex-1", "ex-3", "ex-4"],
          exerciseNames: ["힙 브릿지", "플랭크", "폼롤러 스트레칭"],
          weightKg: 58.0,
          updatedAt: new Date().toISOString()
        }
      },
      "demo-member-3": {}
    }
  };
}

function getDemoDb() {
  const raw = localStorage.getItem(DEMO_STORAGE_KEY);
  if (!raw) {
    const initial = createInitialDemoDb();
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(initial));
    return initial;
  }
  return JSON.parse(raw);
}

function saveDemoDb(db) {
  localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(db));
}

/* ==========================================================================
   Firebase SDK 로더 (Spark 무료 요금제: Auth + Firestore만 사용)
   ========================================================================== */
let firebaseInstances = null;

async function getFirebase() {
  if (firebaseInstances) return firebaseInstances;
  const [appMod, authMod, fsMod] = await Promise.all([
    import("https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js"),
    import("https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js"),
    import("https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js")
  ]);

  const app = appMod.initializeApp(FIREBASE_CONFIG);
  const auth = authMod.getAuth(app);
  const db = fsMod.getFirestore(app);

  firebaseInstances = { app, auth, db, appMod, authMod, fsMod };
  return firebaseInstances;
}

/**
 * 데모 모드 안내 배너 렌더링
 */
export function renderDemoBanner() {
  if (isFirebaseConfigured()) return;
  if (document.querySelector(".demo-banner")) return;

  const banner = document.createElement("div");
  banner.className = "demo-banner";
  banner.setAttribute("role", "status");
  banner.textContent =
    "로컬 데모 모드 실행 중 (Firebase 미연결) — 예시 회원 코드: DEMO2026PT01 / 강사 로그인은 버튼 클릭으로 테스트 가능";
  document.body.prepend(banner);
}

/**
 * 현재 로그인 세션 조회 (Firestore trainers / members 컬렉션 기반 역할 검증)
 * 반환: { uid, role: 'member'|'trainer', name, email? } | null
 */
export async function getCurrentSession() {
  if (!isFirebaseConfigured()) {
    const raw = localStorage.getItem(DEMO_SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw);
    const db = getDemoDb();
    if (session.role === "member") {
      const m = db.members[session.uid];
      if (!m || !m.active) {
        localStorage.removeItem(DEMO_SESSION_KEY);
        return null;
      }
      return { uid: m.uid, role: "member", name: m.name };
    }
    if (session.role === "trainer") {
      if (!db.trainer || !db.trainer.active) {
        localStorage.removeItem(DEMO_SESSION_KEY);
        return null;
      }
      return { uid: db.trainer.uid, role: "trainer", name: db.trainer.name, email: db.trainer.email };
    }
    return null;
  }

  const { auth, db, authMod, fsMod } = await getFirebase();
  const user = await new Promise((resolve) => {
    const unsub = authMod.onAuthStateChanged(auth, (u) => {
      unsub();
      resolve(u);
    });
  });

  if (!user) return null;

  // 1. 승인된 트레이너인지 확인
  try {
    const trainerSnap = await fsMod.getDoc(fsMod.doc(db, "trainers", user.uid));
    if (trainerSnap.exists() && trainerSnap.data().active === true) {
      const tData = trainerSnap.data();
      return {
        uid: user.uid,
        role: "trainer",
        name: tData.name || user.displayName || "트레이너",
        email: user.email || tData.email || ""
      };
    }
  } catch {
    // 권한 없음 등 무시하고 회원 확인으로 진행
  }

  // 2. 활성 회원인지 확인
  try {
    const memberSnap = await fsMod.getDoc(fsMod.doc(db, "members", user.uid));
    if (memberSnap.exists() && memberSnap.data().active === true) {
      const mData = memberSnap.data();
      return {
        uid: user.uid,
        role: "member",
        name: mData.name || "회원"
      };
    }
  } catch {
    // 비활성 또는 미등록 계정
  }

  return null;
}

/**
 * 경로 접근 제어 (각 index.html 시작 시 호출)
 * @param {'member'|'trainer'|null} expectedRole - null이면 메인 로그인 페이지
 * @param {string} mainPath - 메인 index.html 상대 경로
 */
export async function guardRoute(expectedRole, mainPath = "../index.html") {
  renderDemoBanner();
  const session = await getCurrentSession();

  if (expectedRole === null) {
    if (session?.role === "member") {
      window.location.replace("./member/index.html");
      return null;
    }
    if (session?.role === "trainer") {
      window.location.replace("./trainer/index.html");
      return null;
    }
    return null;
  }

  if (!session || session.role !== expectedRole) {
    window.location.replace(mainPath);
    return null;
  }

  return session;
}

/**
 * 로그아웃 후 메인으로 이동
 */
export async function signOutAndRedirect(mainPath = "../index.html") {
  if (!isFirebaseConfigured()) {
    localStorage.removeItem(DEMO_SESSION_KEY);
    window.location.replace(mainPath);
    return;
  }
  const { auth, authMod } = await getFirebase();
  await authMod.signOut(auth);
  window.location.replace(mainPath);
}

/* ==========================================================================
   로그인 액션 (회원 코드 / 트레이너 Google 로그인)
   ========================================================================== */
export async function loginWithMemberCode(rawCode) {
  const code = String(rawCode || "").trim().toUpperCase().replace(/\s+/g, "");
  if (!code) {
    throw new Error("접속 코드를 입력해 주세요.");
  }

  if (!isFirebaseConfigured()) {
    const db = getDemoDb();
    const matched = Object.values(db.members).find((m) => m.code === code);
    if (!matched || !matched.active) {
      throw new Error("접속 코드가 올바르지 않거나 비활성화된 계정입니다.");
    }
    localStorage.setItem(
      DEMO_SESSION_KEY,
      JSON.stringify({ uid: matched.uid, role: "member", name: matched.name })
    );
    return { uid: matched.uid, role: "member", name: matched.name };
  }

  const { auth, db, authMod, fsMod } = await getFirebase();
  const codeHash = await sha256Hex(code);
  const codeSnap = await fsMod.getDoc(fsMod.doc(db, "memberCodes", codeHash));

  if (!codeSnap.exists() || codeSnap.data().active !== true) {
    throw new Error("접속 코드가 올바르지 않거나 비활성화된 계정입니다.");
  }

  const { email } = codeSnap.data();
  try {
    const cred = await authMod.signInWithEmailAndPassword(auth, email, code);
    const memberSnap = await fsMod.getDoc(fsMod.doc(db, "members", cred.user.uid));
    if (!memberSnap.exists() || memberSnap.data().active !== true) {
      await authMod.signOut(auth);
      throw new Error("비활성화된 회원 계정입니다. 트레이너에게 문의해 주세요.");
    }
    return {
      uid: cred.user.uid,
      role: "member",
      name: memberSnap.data().name || "회원"
    };
  } catch (err) {
    if (err?.code === "auth/too-many-requests") {
      throw new Error("로그인 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.");
    }
    throw new Error(err?.message || "접속 코드가 올바르지 않거나 비활성화된 계정입니다.");
  }
}

export async function loginWithTrainerGoogle() {
  if (!isFirebaseConfigured()) {
    const db = getDemoDb();
    localStorage.setItem(
      DEMO_SESSION_KEY,
      JSON.stringify({
        uid: db.trainer.uid,
        role: "trainer",
        name: db.trainer.name,
        email: db.trainer.email
      })
    );
    return { uid: db.trainer.uid, role: "trainer", name: db.trainer.name };
  }

  const { auth, db, authMod, fsMod } = await getFirebase();
  const provider = new authMod.GoogleAuthProvider();
  const cred = await authMod.signInWithPopup(auth, provider);

  try {
    const trainerSnap = await fsMod.getDoc(fsMod.doc(db, "trainers", cred.user.uid));
    if (!trainerSnap.exists() || trainerSnap.data().active !== true) {
      await authMod.signOut(auth);
      throw new Error(
        `승인된 트레이너 계정이 아닙니다. (UID: ${cred.user.uid} — Firebase Console의 trainers 컬렉션에 등록 필요)`
      );
    }
    const tData = trainerSnap.data();
    return {
      uid: cred.user.uid,
      role: "trainer",
      name: tData.name || cred.user.displayName || "트레이너"
    };
  } catch (err) {
    await authMod.signOut(auth);
    throw new Error(err?.message || "승인된 트레이너 계정이 아닙니다.");
  }
}

/* ==========================================================================
   데이터 API (회원용 / 강사용 공통 — Firestore 직접 통신)
   ========================================================================== */
export async function fetchMemberTodayContext(memberUid) {
  const todayKey = getSeoulDateKey();

  if (!isFirebaseConfigured()) {
    const db = getDemoDb();
    const member = db.members[memberUid];
    if (!member || !member.active) {
      throw new Error("비활성화된 계정입니다.");
    }
    const exercises = (db.exercises[memberUid] || [])
      .filter((e) => e.active)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    const todayRecord = (db.records[memberUid] || {})[todayKey] || null;
    return { member, exercises, todayKey, todayRecord };
  }

  const { db, fsMod } = await getFirebase();
  const memberSnap = await fsMod.getDoc(fsMod.doc(db, "members", memberUid));
  if (!memberSnap.exists() || memberSnap.data().active !== true) {
    throw new Error("비활성화된 계정입니다.");
  }

  const exSnap = await fsMod.getDocs(fsMod.collection(db, "members", memberUid, "exercises"));
  const exercises = exSnap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((e) => e.active === true)
    .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

  const recSnap = await fsMod.getDoc(fsMod.doc(db, "members", memberUid, "records", todayKey));
  const todayRecord = recSnap.exists() ? recSnap.data() : null;

  return {
    member: { uid: memberUid, ...memberSnap.data() },
    exercises,
    todayKey,
    todayRecord
  };
}

export async function saveMemberWorkoutRecord({ exerciseIds, weightKg }) {
  if (!isFirebaseConfigured()) {
    const session = await getCurrentSession();
    if (!session || session.role !== "member") {
      throw new Error("로그인이 필요합니다.");
    }
    const db = getDemoDb();
    const member = db.members[session.uid];
    if (!member || !member.active) {
      throw new Error("비활성 회원은 기록할 수 없습니다.");
    }
    const activeExMap = new Map(
      (db.exercises[session.uid] || []).filter((e) => e.active).map((e) => [e.id, e])
    );
    const validIds = [...new Set(exerciseIds)].filter((id) => activeExMap.has(id));
    const parsedWeight =
      weightKg === null || weightKg === undefined || weightKg === ""
        ? null
        : Math.round(Number(weightKg) * 10) / 10;

    if (parsedWeight !== null && (!Number.isFinite(parsedWeight) || parsedWeight <= 0)) {
      throw new Error("체중은 0보다 큰 숫자만 입력할 수 있습니다.");
    }
    if (validIds.length === 0 && parsedWeight === null) {
      throw new Error("운동 항목 또는 체중 중 하나 이상을 입력해 주세요.");
    }

    const todayKey = getSeoulDateKey();
    if (!db.records[session.uid]) db.records[session.uid] = {};
    const prev = db.records[session.uid][todayKey];
    const nowIso = new Date().toISOString();

    const record = {
      dateKey: todayKey,
      exerciseIds: validIds,
      exerciseNames: validIds.map((id) => activeExMap.get(id).name),
      weightKg: parsedWeight,
      createdAt: prev?.createdAt || nowIso,
      updatedAt: nowIso
    };
    db.records[session.uid][todayKey] = record;
    saveDemoDb(db);
    return record;
  }

  const { auth, db, fsMod } = await getFirebase();
  const user = auth.currentUser;
  if (!user) throw new Error("로그인이 필요합니다.");

  const memberRef = fsMod.doc(db, "members", user.uid);
  const memberSnap = await fsMod.getDoc(memberRef);
  if (!memberSnap.exists() || memberSnap.data().active !== true) {
    throw new Error("비활성 회원은 기록할 수 없습니다.");
  }

  const exSnap = await fsMod.getDocs(fsMod.collection(db, "members", user.uid, "exercises"));
  const activeExMap = new Map(
    exSnap.docs
      .filter((d) => d.data().active === true)
      .map((d) => [d.id, d.data()])
  );

  const validIds = [...new Set(exerciseIds)].filter((id) => activeExMap.has(id));
  const exerciseNames = validIds.map((id) => activeExMap.get(id).name);

  let parsedWeight = null;
  if (weightKg !== null && weightKg !== undefined && weightKg !== "") {
    const num = Math.round(Number(weightKg) * 10) / 10;
    if (!Number.isFinite(num) || num <= 0 || num > 500) {
      throw new Error("체중은 0보다 큰 올바른 숫자여야 합니다.");
    }
    parsedWeight = num;
  }

  if (validIds.length === 0 && parsedWeight === null) {
    throw new Error("운동 항목 또는 체중 중 하나 이상을 입력해 주세요.");
  }

  const todayKey = getSeoulDateKey();
  const recordRef = fsMod.doc(db, "members", user.uid, "records", todayKey);
  const existingRec = await fsMod.getDoc(recordRef);
  const nowTs = fsMod.serverTimestamp();

  const payload = {
    dateKey: todayKey,
    exerciseIds: validIds,
    exerciseNames,
    weightKg: parsedWeight,
    updatedAt: nowTs
  };
  if (!existingRec.exists()) {
    payload.createdAt = nowTs;
  }

  await fsMod.setDoc(recordRef, payload, { merge: true });

  return {
    dateKey: todayKey,
    exerciseIds: validIds,
    exerciseNames,
    weightKg: parsedWeight,
    updatedAt: new Date().toISOString()
  };
}

export async function fetchTrainerDashboardData(trainerUid) {
  if (!isFirebaseConfigured()) {
    const db = getDemoDb();
    const members = Object.values(db.members).filter((m) => m.trainerId === trainerUid);
    const enriched = members.map((m) => ({
      ...m,
      exercises: (db.exercises[m.uid] || []).sort((a, b) => a.sortOrder - b.sortOrder),
      records: Object.values(db.records[m.uid] || {}).sort((a, b) =>
        a.dateKey.localeCompare(b.dateKey)
      )
    }));
    return { members: enriched };
  }

  const { db, fsMod } = await getFirebase();
  const q = fsMod.query(
    fsMod.collection(db, "members"),
    fsMod.where("trainerId", "==", trainerUid)
  );
  const memberSnap = await fsMod.getDocs(q);

  const members = await Promise.all(
    memberSnap.docs.map(async (mDoc) => {
      const mData = { uid: mDoc.id, ...mDoc.data() };
      const [exSnap, recSnap] = await Promise.all([
        fsMod.getDocs(fsMod.collection(db, "members", mDoc.id, "exercises")),
        fsMod.getDocs(fsMod.collection(db, "members", mDoc.id, "records"))
      ]);
      return {
        ...mData,
        exercises: exSnap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0)),
        records: recSnap.docs
          .map((d) => d.data())
          .sort((a, b) => a.dateKey.localeCompare(b.dateKey))
      };
    })
  );

  return { members };
}

export async function registerMemberApi({ name, exerciseNames }) {
  const cleanName = String(name || "").trim();
  if (!cleanName || cleanName.length > 50) {
    throw new Error("회원 이름은 1~50자로 입력해 주세요.");
  }

  const cleanedExercises = (exerciseNames && exerciseNames.length > 0
    ? exerciseNames
    : ["스쿼트", "런지", "플랭크", "스트레칭"]
  )
    .map((s) => s.trim())
    .filter(Boolean);

  if (!isFirebaseConfigured()) {
    const session = await getCurrentSession();
    const db = getDemoDb();
    const uid = `demo-member-${Date.now()}`;
    const code = generateRandomCode(12);
    db.members[uid] = {
      uid,
      trainerId: session.uid,
      name: cleanName,
      active: true,
      code,
      createdAt: getSeoulDateKey()
    };
    db.exercises[uid] = cleanedExercises.map((exName, idx) => ({
      id: `ex-${Date.now()}-${idx}`,
      name: exName,
      active: true,
      sortOrder: idx + 1
    }));
    db.records[uid] = {};
    saveDemoDb(db);
    return { uid, name: cleanName, code };
  }

  const { auth, db, appMod, authMod, fsMod } = await getFirebase();
  const trainerUser = auth.currentUser;
  if (!trainerUser) throw new Error("트레이너 로그인이 필요합니다.");

  const plainCode = generateRandomCode(12);
  const internalEmail = `m_${generateRandomHex(8)}@pt-logs.local`;
  const codeHash = await sha256Hex(plainCode);

  // 보조 앱 인스턴스로 회원 Auth 계정 생성 (현재 트레이너 로그인 유지)
  const secondaryApp = appMod.initializeApp(FIREBASE_CONFIG, `memberCreator_${Date.now()}`);
  const secondaryAuth = authMod.getAuth(secondaryApp);

  let memberUid = "";
  try {
    const cred = await authMod.createUserWithEmailAndPassword(
      secondaryAuth,
      internalEmail,
      plainCode
    );
    memberUid = cred.user.uid;
    await authMod.signOut(secondaryAuth);
  } finally {
    await appMod.deleteApp(secondaryApp).catch(() => {});
  }

  const batch = fsMod.writeBatch(db);
  const memberRef = fsMod.doc(db, "members", memberUid);
  batch.set(memberRef, {
    trainerId: trainerUser.uid,
    name: cleanName,
    active: true,
    createdAt: fsMod.serverTimestamp()
  });

  cleanedExercises.forEach((exName, idx) => {
    const exRef = fsMod.doc(fsMod.collection(db, "members", memberUid, "exercises"));
    batch.set(exRef, {
      name: exName,
      active: true,
      sortOrder: idx + 1
    });
  });

  batch.set(fsMod.doc(db, "memberCodes", codeHash), {
    memberUid,
    trainerId: trainerUser.uid,
    email: internalEmail,
    active: true,
    createdAt: fsMod.serverTimestamp()
  });

  await batch.commit();
  return { uid: memberUid, name: cleanName, code: plainCode };
}

export async function reissueMemberCodeApi(memberUid) {
  if (!isFirebaseConfigured()) {
    const db = getDemoDb();
    if (!db.members[memberUid]) throw new Error("회원을 찾을 수 없습니다.");
    const newCode = generateRandomCode(12);
    db.members[memberUid].code = newCode;
    saveDemoDb(db);
    return { code: newCode };
  }

  throw new Error(
    "무료 요금제(Spark)에서는 Cloud Functions(Admin SDK)를 사용할 수 없어 기존 회원의 비밀번호/코드 재발급을 지원하지 않습니다. 기존 회원을 비활성화한 뒤 신규 등록으로 새 코드를 발급해 주세요."
  );
}

export async function toggleMemberActiveApi(memberUid, active) {
  if (!isFirebaseConfigured()) {
    const db = getDemoDb();
    if (!db.members[memberUid]) throw new Error("회원을 찾을 수 없습니다.");
    db.members[memberUid].active = Boolean(active);
    saveDemoDb(db);
    return { active: Boolean(active) };
  }

  const { db, fsMod } = await getFirebase();
  await fsMod.updateDoc(fsMod.doc(db, "members", memberUid), {
    active: Boolean(active)
  });
  return { active: Boolean(active) };
}

export async function updateMemberExercisesApi(memberUid, exerciseNames) {
  const cleaned = exerciseNames.map((s) => s.trim()).filter(Boolean);
  if (cleaned.length === 0) {
    throw new Error("최소 1개 이상의 운동 항목을 입력해 주세요.");
  }

  if (!isFirebaseConfigured()) {
    const db = getDemoDb();
    db.exercises[memberUid] = cleaned.map((name, idx) => ({
      id: `ex-${Date.now()}-${idx}`,
      name,
      active: true,
      sortOrder: idx + 1
    }));
    saveDemoDb(db);
    return { exercises: db.exercises[memberUid] };
  }

  const { db, fsMod } = await getFirebase();
  const existingSnap = await fsMod.getDocs(fsMod.collection(db, "members", memberUid, "exercises"));
  const batch = fsMod.writeBatch(db);

  existingSnap.docs.forEach((d) => {
    batch.update(d.ref, { active: false });
  });
  cleaned.forEach((name, idx) => {
    const newRef = fsMod.doc(fsMod.collection(db, "members", memberUid, "exercises"));
    batch.set(newRef, {
      name,
      active: true,
      sortOrder: idx + 1
    });
  });

  await batch.commit();
  return { ok: true };
}
