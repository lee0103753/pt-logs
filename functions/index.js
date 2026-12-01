const crypto = require("crypto");
const admin = require("firebase-admin");
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { setGlobalOptions } = require("firebase-functions/v2");

admin.initializeApp();
const db = admin.firestore();

setGlobalOptions({ region: "asia-northeast3" });

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 혼동 문자(0,O,1,I) 제외
const CODE_LENGTH = 12;
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

function getHmacSecret() {
  const secret = process.env.CODE_HMAC_SECRET;
  if (!secret || secret === "REPLACE_WITH_SECURE_RANDOM_SECRET") {
    throw new HttpsError("failed-precondition", "서버 보안 설정(CODE_HMAC_SECRET)이 필요합니다.");
  }
  return secret;
}

function hashMemberCode(code) {
  return crypto.createHmac("sha256", getHmacSecret()).update(code).digest("hex");
}

function generateMemberCode() {
  const bytes = crypto.randomBytes(CODE_LENGTH);
  let out = "";
  for (let i = 0; i < CODE_LENGTH; i++) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

function getSeoulDateKey(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(date);
}

async function assertApprovedTrainer(request) {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "로그인이 필요합니다.");
  }
  const uid = request.auth.uid;
  const trainerSnap = await db.collection("trainers").doc(uid).get();
  if (!trainerSnap.exists || trainerSnap.data().active !== true) {
    throw new HttpsError("permission-denied", "승인된 트레이너 권한이 없습니다.");
  }
  return { uid, trainer: trainerSnap.data() };
}

/**
 * 1. 트레이너 Google 로그인 후 승인 여부 검증 및 Custom Claim 부여
 */
exports.verifyTrainer = onCall(async (request) => {
  const { uid, trainer } = await assertApprovedTrainer(request);
  await admin.auth().setCustomUserClaims(uid, {
    role: "trainer",
    name: trainer.name || "트레이너"
  });
  return { ok: true, role: "trainer", name: trainer.name };
});

/**
 * 2. 회원 접속 코드 검증 및 Custom Token 발급
 */
exports.verifyMemberCode = onCall(async (request) => {
  const rawCode = String(request.data?.code || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");

  if (!rawCode || rawCode.length < 8) {
    throw new HttpsError("invalid-argument", "접속 코드를 올바르게 입력해 주세요.");
  }

  const clientIp = request.rawRequest?.ip || "unknown";
  const attemptKey = crypto.createHash("sha256").update(clientIp).digest("hex");
  const attemptRef = db.collection("loginAttempts").doc(attemptKey);
  const now = Date.now();

  const attemptSnap = await attemptRef.get();
  if (attemptSnap.exists) {
    const data = attemptSnap.data();
    if (data.lockedUntil && data.lockedUntil > now) {
      throw new HttpsError(
        "resource-exhausted",
        "로그인 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요."
      );
    }
  }

  const digest = hashMemberCode(rawCode);
  const codeSnap = await db.collection("memberCodes").doc(digest).get();

  const recordFailure = async () => {
    const prevCount = attemptSnap.exists ? attemptSnap.data().count || 0 : 0;
    const nextCount = prevCount + 1;
    await attemptRef.set({
      count: nextCount,
      lockedUntil: nextCount >= MAX_FAILED_ATTEMPTS ? now + LOCKOUT_MS : null,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });
  };

  if (!codeSnap.exists || codeSnap.data().active !== true) {
    await recordFailure();
    throw new HttpsError("permission-denied", "접속 코드가 올바르지 않거나 비활성화되었습니다.");
  }

  const codeData = codeSnap.data();
  if (codeData.expiresAt && codeData.expiresAt.toMillis() < now) {
    await recordFailure();
    throw new HttpsError("permission-denied", "접속 코드가 만료되었습니다. 재발급을 요청해 주세요.");
  }

  const memberSnap = await db.collection("members").doc(codeData.memberUid).get();
  if (!memberSnap.exists || memberSnap.data().active !== true) {
    await recordFailure();
    throw new HttpsError("permission-denied", "접속 코드가 올바르지 않거나 비활성화되었습니다.");
  }

  await attemptRef.delete().catch(() => {});

  const member = memberSnap.data();
  const customToken = await admin.auth().createCustomToken(codeData.memberUid, {
    role: "member",
    name: member.name
  });

  return { customToken };
});

/**
 * 3. 신규 회원 등록 및 접속 코드 발급 (트레이너 전용)
 */
exports.registerMember = onCall(async (request) => {
  const { uid: trainerUid } = await assertApprovedTrainer(request);
  const name = String(request.data?.name || "").trim();
  if (!name || name.length > 50) {
    throw new HttpsError("invalid-argument", "회원 이름은 1~50자로 입력해 주세요.");
  }

  const rawExercises = Array.isArray(request.data?.exerciseNames)
    ? request.data.exerciseNames
    : ["스쿼트", "런지", "플랭크", "스트레칭"];
  const exerciseNames = rawExercises.map((s) => String(s).trim()).filter(Boolean);

  const memberRef = db.collection("members").doc();
  const memberUid = memberRef.id;
  const plainCode = generateMemberCode();
  const digest = hashMemberCode(plainCode);

  const batch = db.batch();
  batch.set(memberRef, {
    trainerId: trainerUid,
    name,
    active: true,
    createdAt: admin.firestore.FieldValue.serverTimestamp()
  });

  exerciseNames.forEach((exName, idx) => {
    const exRef = memberRef.collection("exercises").doc();
    batch.set(exRef, {
      name: exName,
      active: true,
      sortOrder: idx + 1
    });
  });

  batch.set(db.collection("memberCodes").doc(digest), {
    memberUid,
    active: true,
    expiresAt: null, // [확인 필요] 운영 정책에 따라 만료일 지정 가능
    createdAt: admin.firestore.FieldValue.serverTimestamp()
  });

  await batch.commit();
  return { uid: memberUid, name, code: plainCode };
});

/**
 * 4. 회원 접속 코드 재발급 (트레이너 전용, 기존 코드 폐기 및 세션 철회)
 */
exports.reissueMemberCode = onCall(async (request) => {
  const { uid: trainerUid } = await assertApprovedTrainer(request);
  const memberUid = String(request.data?.memberUid || "").trim();
  if (!memberUid) {
    throw new HttpsError("invalid-argument", "회원 ID가 필요합니다.");
  }

  const memberSnap = await db.collection("members").doc(memberUid).get();
  if (!memberSnap.exists || memberSnap.data().trainerId !== trainerUid) {
    throw new HttpsError("permission-denied", "담당 회원만 코드를 재발급할 수 있습니다.");
  }

  const oldCodesSnap = await db
    .collection("memberCodes")
    .where("memberUid", "==", memberUid)
    .where("active", "==", true)
    .get();

  const plainCode = generateMemberCode();
  const digest = hashMemberCode(plainCode);

  const batch = db.batch();
  oldCodesSnap.docs.forEach((d) => {
    batch.update(d.ref, { active: false });
  });
  batch.set(db.collection("memberCodes").doc(digest), {
    memberUid,
    active: true,
    expiresAt: null,
    createdAt: admin.firestore.FieldValue.serverTimestamp()
  });

  await batch.commit();
  await admin.auth().revokeRefreshTokens(memberUid).catch(() => {});

  return { code: plainCode };
});

/**
 * 5. 회원 활성/비활성 전환 (트레이너 전용)
 */
exports.toggleMemberActive = onCall(async (request) => {
  const { uid: trainerUid } = await assertApprovedTrainer(request);
  const memberUid = String(request.data?.memberUid || "").trim();
  const active = Boolean(request.data?.active);

  const memberRef = db.collection("members").doc(memberUid);
  const memberSnap = await memberRef.get();
  if (!memberSnap.exists || memberSnap.data().trainerId !== trainerUid) {
    throw new HttpsError("permission-denied", "담당 회원만 상태를 변경할 수 있습니다.");
  }

  await memberRef.update({ active });
  if (!active) {
    await admin.auth().revokeRefreshTokens(memberUid).catch(() => {});
  }

  return { active };
});

/**
 * 6. 회원별 운동 목록 수정 (트레이너 전용)
 */
exports.updateMemberExercises = onCall(async (request) => {
  const { uid: trainerUid } = await assertApprovedTrainer(request);
  const memberUid = String(request.data?.memberUid || "").trim();
  const rawNames = Array.isArray(request.data?.exerciseNames) ? request.data.exerciseNames : [];
  const names = rawNames.map((s) => String(s).trim()).filter(Boolean);

  if (names.length === 0) {
    throw new HttpsError("invalid-argument", "최소 1개 이상의 운동 항목이 필요합니다.");
  }

  const memberRef = db.collection("members").doc(memberUid);
  const memberSnap = await memberRef.get();
  if (!memberSnap.exists || memberSnap.data().trainerId !== trainerUid) {
    throw new HttpsError("permission-denied", "담당 회원의 운동 목록만 수정할 수 있습니다.");
  }

  const existingSnap = await memberRef.collection("exercises").get();
  const batch = db.batch();
  existingSnap.docs.forEach((d) => {
    batch.update(d.ref, { active: false });
  });
  names.forEach((name, idx) => {
    const newRef = memberRef.collection("exercises").doc();
    batch.set(newRef, {
      name,
      active: true,
      sortOrder: idx + 1
    });
  });

  await batch.commit();
  return { ok: true };
});

/**
 * 7. 회원 오늘의 운동·체중 기록 저장 (회원 전용)
 */
exports.saveWorkoutRecord = onCall(async (request) => {
  if (!request.auth || request.auth.token.role !== "member") {
    throw new HttpsError("unauthenticated", "회원 로그인이 필요합니다.");
  }

  const memberUid = request.auth.uid;
  const memberRef = db.collection("members").doc(memberUid);
  const memberSnap = await memberRef.get();
  if (!memberSnap.exists || memberSnap.data().active !== true) {
    throw new HttpsError("permission-denied", "비활성화된 회원은 기록할 수 없습니다.");
  }

  const inputIds = Array.isArray(request.data?.exerciseIds) ? request.data.exerciseIds : [];
  const uniqueInputIds = [...new Set(inputIds.map((id) => String(id)))];

  const activeExSnap = await memberRef
    .collection("exercises")
    .where("active", "==", true)
    .get();
  const activeExMap = new Map(activeExSnap.docs.map((d) => [d.id, d.data()]));

  const validIds = uniqueInputIds.filter((id) => activeExMap.has(id));
  const exerciseNames = validIds.map((id) => activeExMap.get(id).name);

  let weightKg = null;
  if (
    request.data?.weightKg !== null &&
    request.data?.weightKg !== undefined &&
    request.data?.weightKg !== ""
  ) {
    const parsed = Math.round(Number(request.data.weightKg) * 10) / 10;
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 500) {
      throw new HttpsError("invalid-argument", "체중은 0보다 큰 올바른 숫자여야 합니다.");
    }
    weightKg = parsed;
  }

  if (validIds.length === 0 && weightKg === null) {
    throw new HttpsError("invalid-argument", "운동 항목 또는 체중 중 하나 이상을 입력해 주세요.");
  }

  const dateKey = getSeoulDateKey();
  const recordRef = memberRef.collection("records").doc(dateKey);
  const existingRec = await recordRef.get();
  const nowTs = admin.firestore.FieldValue.serverTimestamp();

  const payload = {
    dateKey,
    exerciseIds: validIds,
    exerciseNames,
    weightKg,
    updatedAt: nowTs
  };
  if (!existingRec.exists) {
    payload.createdAt = nowTs;
  }

  await recordRef.set(payload, { merge: true });

  return {
    dateKey,
    exerciseIds: validIds,
    exerciseNames,
    weightKg,
    updatedAt: new Date().toISOString()
  };
});
