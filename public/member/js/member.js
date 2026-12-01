import {
  fetchMemberTodayContext,
  formatKoreanDate,
  guardRoute,
  saveMemberWorkoutRecord,
  signOutAndRedirect
} from "../../assets/js/auth-guard.js";

const memberDateEl = document.getElementById("member-date");
const memberGreetingEl = document.getElementById("member-greeting");
const logoutBtn = document.getElementById("logout-btn");
const loadingBox = document.getElementById("loading-box");
const errorBox = document.getElementById("error-box");

const workoutForm = document.getElementById("workout-form");
const exerciseListEl = document.getElementById("exercise-list");
const emptyExercisesEl = document.getElementById("empty-exercises");
const selectedCountEl = document.getElementById("selected-count");
const weightInput = document.getElementById("weight-input");
const saveBtn = document.getElementById("save-btn");

const summarySection = document.getElementById("summary-section");
const summaryTimeEl = document.getElementById("summary-time");
const summaryExercisesEl = document.getElementById("summary-exercises");
const summaryWeightEl = document.getElementById("summary-weight");
const editBtn = document.getElementById("edit-btn");

let currentExercises = [];
let selectedExerciseIds = new Set();
let isSaving = false;

function showError(msg) {
  errorBox.textContent = msg;
  errorBox.classList.remove("hidden");
}

function clearError() {
  errorBox.textContent = "";
  errorBox.classList.add("hidden");
}

function updateSelectedCount() {
  const count = selectedExerciseIds.size;
  selectedCountEl.textContent = `${count}개 선택`;
  selectedCountEl.className = count > 0 ? "badge badge-active" : "badge badge-inactive";
}

function renderExerciseButtons() {
  exerciseListEl.innerHTML = "";

  if (currentExercises.length === 0) {
    emptyExercisesEl.classList.remove("hidden");
    return;
  }
  emptyExercisesEl.classList.add("hidden");

  currentExercises.forEach((ex) => {
    const checked = selectedExerciseIds.has(ex.id);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `exercise-btn${checked ? " is-checked" : ""}`;
    btn.setAttribute("aria-pressed", String(checked));

    const label = document.createElement("span");
    label.textContent = ex.name;

    const checkBox = document.createElement("span");
    checkBox.className = "check-indicator";
    checkBox.setAttribute("aria-hidden", "true");
    checkBox.innerHTML = checked
      ? '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M5 13l4 4L19 7" stroke-linecap="round" stroke-linejoin="round"/></svg>'
      : "";

    btn.append(label, checkBox);

    btn.addEventListener("click", () => {
      if (selectedExerciseIds.has(ex.id)) {
        selectedExerciseIds.delete(ex.id);
      } else {
        selectedExerciseIds.add(ex.id);
      }
      renderExerciseButtons();
      updateSelectedCount();
    });

    exerciseListEl.appendChild(btn);
  });
}

function formatTimeFromIso(isoStr) {
  if (!isoStr) return "방금 전 저장";
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return "저장 완료";
  return `저장 시각: ${d.toLocaleTimeString("ko-KR", {
    timeZone: "Asia/Seoul",
    hour: "2-digit",
    minute: "2-digit"
  })}`;
}

function showSummary(record) {
  workoutForm.classList.add("hidden");
  summarySection.classList.remove("hidden");

  summaryTimeEl.textContent = formatTimeFromIso(record.updatedAt);

  summaryExercisesEl.innerHTML = "";
  if (record.exerciseNames && record.exerciseNames.length > 0) {
    record.exerciseNames.forEach((name) => {
      const tag = document.createElement("span");
      tag.className = "summary-tag";
      tag.textContent = name;
      summaryExercisesEl.appendChild(tag);
    });
  } else {
    const none = document.createElement("span");
    none.className = "text-secondary";
    none.textContent = "선택한 운동 없음 (체중만 기록)";
    summaryExercisesEl.appendChild(none);
  }

  summaryWeightEl.textContent =
    record.weightKg !== null && record.weightKg !== undefined
      ? `${record.weightKg} kg`
      : "미측정";
}

function showForm() {
  summarySection.classList.add("hidden");
  workoutForm.classList.remove("hidden");
  renderExerciseButtons();
  updateSelectedCount();
}

logoutBtn.addEventListener("click", () => {
  signOutAndRedirect("../index.html");
});

editBtn.addEventListener("click", () => {
  clearError();
  showForm();
});

workoutForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (isSaving) return;
  clearError();

  const rawWeight = weightInput.value.trim();
  let weightKg = null;
  if (rawWeight !== "") {
    const num = Number(rawWeight);
    if (!Number.isFinite(num) || num <= 0) {
      showError("체중은 0보다 큰 숫자로 입력해 주세요.");
      weightInput.focus();
      return;
    }
    weightKg = Math.round(num * 10) / 10;
  }

  if (selectedExerciseIds.size === 0 && weightKg === null) {
    showError("운동 항목을 선택하거나 체중을 입력해 주세요.");
    return;
  }

  isSaving = true;
  saveBtn.disabled = true;
  saveBtn.textContent = "저장 중...";

  try {
    const saved = await saveMemberWorkoutRecord({
      exerciseIds: Array.from(selectedExerciseIds),
      weightKg
    });
    showSummary(saved);
  } catch (err) {
    // 저장 실패 시 입력값 유지 및 재시도 안내
    showError(err.message || "저장에 실패했습니다. 잠시 후 다시 시도해 주세요.");
  } finally {
    isSaving = false;
    saveBtn.disabled = false;
    saveBtn.textContent = "저장하기";
  }
});

async function init() {
  const session = await guardRoute("member", "../index.html");
  if (!session) return;

  try {
    const ctx = await fetchMemberTodayContext(session.uid);
    memberDateEl.textContent = formatKoreanDate(ctx.todayKey);
    memberGreetingEl.textContent = `${ctx.member.name}님, 오늘의 운동`;

    currentExercises = ctx.exercises;
    if (ctx.todayRecord) {
      selectedExerciseIds = new Set(ctx.todayRecord.exerciseIds || []);
      weightInput.value =
        ctx.todayRecord.weightKg !== null && ctx.todayRecord.weightKg !== undefined
          ? String(ctx.todayRecord.weightKg)
          : "";
      loadingBox.classList.add("hidden");
      showSummary(ctx.todayRecord);
    } else {
      loadingBox.classList.add("hidden");
      showForm();
    }
  } catch (err) {
    loadingBox.classList.add("hidden");
    showError(err.message || "데이터를 불러오지 못했습니다.");
  }
}

init();
