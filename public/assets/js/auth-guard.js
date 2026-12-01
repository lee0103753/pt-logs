import { FIREBASE_CONFIG, FUNCTIONS_REGION, isFirebaseConfigured } from "./firebase-config.js";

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

/* ==========================================================================
   Firebase SDK 로더 (실제 설정 시에만 로드)
   ========================================================================== */
let firebaseInstances = null;

async function getFirebase() {
  if (firebaseInstances) return firebaseInstances;
  const [appMod, authMod, fsMod, fnMod] = await Promise.all([
    import("https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js"),
    import("https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js"),
    import("https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js"),
    import("https://www.gstatic.com/firebasejs/10.12.5/firebase-functions.js")
  ]);

  const app = appMod.initializeApp(FIREBASE_CONFIG);
  const auth = authMod.getAuth(app);
  const db = fsMod.getFirestore(app);
  const functions = fnMod.getFunctions(app, FUNCTIONS_REGION);

  firebaseInstances = { app, auth, db, functions, authMod, fsMod, fnMod };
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
 * 현재 로그인 세션 조회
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

  const { auth, authMod } = await getFirebase();
  const user = await new Promise((resolve) => {
    const unsub = authMod.onAuthStateChanged(auth, (u) => {
      unsub();
      resolve(u);
    });
  });

  if (!user) return null;
  const tokenResult = await user.getIdTokenResult();
  const role = tokenResult.claims?.role;
  if (role !== "member" && role !== "trainer") return null;

  return {
    uid: user.uid,
    role,
    name: user.displayName || tokenResult.claims?.name || "사용자",
    email: user.email || ""
  };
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
    // 메인 페이지: 이미 로그인된 경우 역할 폴더로 자동 이동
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

  const { auth, authMod, functions, fnMod } = await getFirebase();
  const verifyMemberCode = fnMod.httpsCallable(functions, "verifyMemberCode");
  const res = await verifyMemberCode({ code });
  const { customToken } = res.data;
  const cred = await authMod.signInWithCustomToken(auth, customToken);
  await cred.user.getIdToken(true);
  const tokenResult = await cred.user.getIdTokenResult();
  return {
    uid: cred.user.uid,
    role: tokenResult.claims?.role || "member",
    name: tokenResult.claims?.name || "회원"
  };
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

  const { auth, authMod, functions, fnMod } = await getFirebase();
  const provider = new authMod.GoogleAuthProvider();
  const cred = await authMod.signInWithPopup(auth, provider);
  const verifyTrainer = fnMod.httpsCallable(functions, "verifyTrainer");

  try {
    await verifyTrainer();
    await cred.user.getIdToken(true);
    const tokenResult = await cred.user.getIdTokenResult();
    if (tokenResult.claims?.role !== "trainer") {
      await authMod.signOut(auth);
      throw new Error("승인된 트레이너 계정이 아닙니다.");
    }
    return {
      uid: cred.user.uid,
      role: "trainer",
      name: cred.user.displayName || "트레이너"
    };
  } catch (err) {
    await authMod.signOut(auth);
    throw new Error(err?.message || "승인된 트레이너 계정이 아닙니다.");
  }
}

/* ==========================================================================
   데이터 API (회원용 / 강사용 공통)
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
  if (!memberSnap.exists() || !memberSnap.data().active) {
    throw new Error("비활성화된 계정입니다.");
  }
  const exQuery = fsMod.query(
    fsMod.collection(db, "members", memberUid, "exercises"),
    fsMod.where("active", "==", true),
    fsMod.orderBy("sortOrder", "asc")
  );
  const exSnap = await fsMod.getDocs(exQuery);
  const exercises = exSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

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

  const { functions, fnMod } = await getFirebase();
  const saveWorkoutRecord = fnMod.httpsCallable(functions, "saveWorkoutRecord");
  const res = await saveWorkoutRecord({ exerciseIds, weightKg });
  return res.data;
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
        fsMod.getDocs(
          fsMod.query(
            fsMod.collection(db, "members", mDoc.id, "exercises"),
            fsMod.orderBy("sortOrder", "asc")
          )
        ),
        fsMod.getDocs(
          fsMod.query(
            fsMod.collection(db, "members", mDoc.id, "records"),
            fsMod.orderBy("dateKey", "asc")
          )
        )
      ]);
      return {
        ...mData,
        exercises: exSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
        records: recSnap.docs.map((d) => d.data())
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
    const list = (exerciseNames && exerciseNames.length > 0
      ? exerciseNames
      : ["스쿼트", "런지", "플랭크", "스트레칭"]
    ).map((exName, idx) => ({
      id: `ex-${Date.now()}-${idx}`,
      name: exName.trim(),
      active: true,
      sortOrder: idx + 1
    }));
    db.exercises[uid] = list;
    db.records[uid] = {};
    saveDemoDb(db);
    return { uid, name: cleanName, code };
  }

  const { functions, fnMod } = await getFirebase();
  const fn = fnMod.httpsCallable(functions, "registerMember");
  const res = await fn({ name: cleanName, exerciseNames });
  return res.data;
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

  const { functions, fnMod } = await getFirebase();
  const fn = fnMod.httpsCallable(functions, "reissueMemberCode");
  const res = await fn({ memberUid });
  return res.data;
}

export async function toggleMemberActiveApi(memberUid, active) {
  if (!isFirebaseConfigured()) {
    const db = getDemoDb();
    if (!db.members[memberUid]) throw new Error("회원을 찾을 수 없습니다.");
    db.members[memberUid].active = Boolean(active);
    saveDemoDb(db);
    return { active: Boolean(active) };
  }

  const { functions, fnMod } = await getFirebase();
  const fn = fnMod.httpsCallable(functions, "toggleMemberActive");
  const res = await fn({ memberUid, active: Boolean(active) });
  return res.data;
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

  const { functions, fnMod } = await getFirebase();
  const fn = fnMod.httpsCallable(functions, "updateMemberExercises");
  const res = await fn({ memberUid, exerciseNames: cleaned });
  return res.data;
}
