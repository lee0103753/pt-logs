import {
  addDaysToDateKey,
  fetchTrainerDashboardData,
  getSeoulDateKey,
  getWeekDateKeys,
  guardRoute,
  registerMemberApi,
  reissueMemberCodeApi,
  signOutAndRedirect,
  toggleMemberActiveApi,
  updateMemberExercisesApi
} from "../../assets/js/auth-guard.js";

const trainerNameEl = document.getElementById("trainer-name");
const navDashboard = document.getElementById("nav-dashboard");
const navManage = document.getElementById("nav-manage");
const viewDashboard = document.getElementById("view-dashboard");
const viewManage = document.getElementById("view-manage");
const logoutBtn = document.getElementById("logout-btn");
const globalErrorEl = document.getElementById("global-error");

const periodSelect = document.getElementById("period-select");
const periodLabelEl = document.getElementById("period-label");
const searchInput = document.getElementById("search-input");

const statActiveMembers = document.getElementById("stat-active-members");
const statRecordedMembers = document.getElementById("stat-recorded-members");
const statTotalDays = document.getElementById("stat-total-days");
const dashboardTbody = document.getElementById("dashboard-tbody");

const detailCard = document.getElementById("member-detail-card");
const detailMemberName = document.getElementById("detail-member-name");
const detailMemberBadge = document.getElementById("detail-member-badge");
const detailPeriodSub = document.getElementById("detail-period-sub");
const detailWorkoutDays = document.getElementById("detail-workout-days");
const detailLatestWeight = document.getElementById("detail-latest-weight");
const detailWeightDiff = document.getElementById("detail-weight-diff");
const detailWeekGrid = document.getElementById("detail-week-grid");
const detailRecordList = document.getElementById("detail-record-list");
const weightChartEmpty = document.getElementById("weight-chart-empty");
const weightChartWrap = document.getElementById("weight-chart-wrap");
const weightChartCanvas = document.getElementById("weight-chart-canvas");
const closeDetailBtn = document.getElementById("close-detail-btn");

const registerForm = document.getElementById("register-form");
const newMemberNameInput = document.getElementById("new-member-name");
const newMemberExercisesInput = document.getElementById("new-member-exercises");
const registerBtn = document.getElementById("register-btn");
const issuedCodeBox = document.getElementById("issued-code-box");
const issuedCodeTitle = document.getElementById("issued-code-title");
const issuedCodeValue = document.getElementById("issued-code-value");
const copyCodeBtn = document.getElementById("copy-code-btn");
const manageTbody = document.getElementById("manage-tbody");

const exerciseEditorCard = document.getElementById("exercise-editor-card");
const editorTitle = document.getElementById("editor-title");
const exerciseEditorForm = document.getElementById("exercise-editor-form");
const editorExercisesInput = document.getElementById("editor-exercises-input");
const closeEditorBtn = document.getElementById("close-editor-btn");

let currentSession = null;
let allMembers = [];
let selectedMemberUid = null;
let editingMemberUid = null;
let weightChartInstance = null;

function showError(msg) {
  globalErrorEl.textContent = msg;
  globalErrorEl.classList.remove("hidden");
}

function clearError() {
  globalErrorEl.textContent = "";
  globalErrorEl.classList.add("hidden");
}

function getPeriodRange() {
  const today = getSeoulDateKey();
  const mode = periodSelect.value;

  if (mode === "last_week") {
    const thisWeek = getWeekDateKeys(today);
    const lastWeekStart = addDaysToDateKey(thisWeek[0], -7);
    const weekKeys = getWeekDateKeys(lastWeekStart);
    return {
      mode,
      label: `지난주 (${weekKeys[0]} ~ ${weekKeys[6]})`,
      startKey: weekKeys[0],
      endKey: weekKeys[6],
      weekKeys
    };
  }

  if (mode === "last_30") {
    const startKey = addDaysToDateKey(today, -29);
    const weekKeys = getWeekDateKeys(today);
    return {
      mode,
      label: `최근 30일 (${startKey} ~ ${today})`,
      startKey,
      endKey: today,
      weekKeys
    };
  }

  const weekKeys = getWeekDateKeys(today);
  return {
    mode: "this_week",
    label: `이번 주 (${weekKeys[0]} ~ ${weekKeys[6]})`,
    startKey: weekKeys[0],
    endKey: weekKeys[6],
    weekKeys
  };
}

/**
 * 운동 일수 집계: 운동 항목을 1개 이상 체크한 서로 다른 날짜 수 (체중만 입력한 날 제외)
 */
function countWorkoutDays(records, startKey, endKey) {
  const days = new Set();
  records.forEach((r) => {
    if (
      r.dateKey >= startKey &&
      r.dateKey <= endKey &&
      Array.isArray(r.exerciseIds) &&
      r.exerciseIds.length > 0
    ) {
      days.add(r.dateKey);
    }
  });
  return days;
}

function getLatestWeight(records) {
  const withWeight = records
    .filter((r) => typeof r.weightKg === "number" && Number.isFinite(r.weightKg))
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  return withWeight.length > 0 ? withWeight[withWeight.length - 1] : null;
}

function getLastRecordDate(records) {
  if (!records || records.length === 0) return null;
  const sorted = [...records].sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  return sorted[sorted.length - 1].dateKey;
}

function renderDashboard() {
  const range = getPeriodRange();
  periodLabelEl.textContent = range.label;

  const query = searchInput.value.trim().toLowerCase();
  const filtered = allMembers.filter((m) => m.name.toLowerCase().includes(query));

  const activeCount = allMembers.filter((m) => m.active).length;
  let recordedMemberCount = 0;
  let totalWorkoutDays = 0;

  allMembers.forEach((m) => {
    const days = countWorkoutDays(m.records, range.startKey, range.endKey);
    if (days.size > 0) recordedMemberCount += 1;
    totalWorkoutDays += days.size;
  });

  statActiveMembers.textContent = `${activeCount}명`;
  statRecordedMembers.textContent = `${recordedMemberCount}명`;
  statTotalDays.textContent = `${totalWorkoutDays}일`;

  dashboardTbody.innerHTML = "";
  if (filtered.length === 0) {
    dashboardTbody.innerHTML =
      '<tr><td colspan="7" class="empty-cell">조건에 해당하는 회원이 없습니다.</td></tr>';
    return;
  }

  const dayLabels = ["월", "화", "수", "목", "금", "토", "일"];

  filtered.forEach((m) => {
    const workoutDaysSet = countWorkoutDays(m.records, range.startKey, range.endKey);
    const weekWorkoutSet = countWorkoutDays(m.records, range.weekKeys[0], range.weekKeys[6]);
    const latestW = getLatestWeight(m.records);
    const lastDate = getLastRecordDate(m.records);

    const tr = document.createElement("tr");

    const dotsHtml = range.weekKeys
      .map((dk, idx) => {
        const done = weekWorkoutSet.has(dk);
        return `<span class="day-dot${done ? " is-done" : ""}" title="${dk}: ${
          done ? "운동 완료" : "기록 없음"
        }">${dayLabels[idx]}</span>`;
      })
      .join("");

    tr.innerHTML = `
      <td><strong>${escapeHtml(m.name)}</strong></td>
      <td><span class="badge ${m.active ? "badge-active" : "badge-inactive"}">${
      m.active ? "활성" : "비활성"
    }</span></td>
      <td><strong>${workoutDaysSet.size}일</strong></td>
      <td><div class="day-dots">${dotsHtml}</div></td>
      <td>${latestW ? `${latestW.weightKg} kg` : '<span class="text-secondary">기록 없음</span>'}</td>
      <td>${lastDate || '<span class="text-secondary">기록 없음</span>'}</td>
      <td><button type="button" class="btn btn-outline btn-sm detail-btn">상세 보기</button></td>
    `;

    tr.querySelector(".detail-btn").addEventListener("click", () => {
      selectedMemberUid = m.uid;
      renderMemberDetail();
    });

    dashboardTbody.appendChild(tr);
  });

  if (selectedMemberUid) {
    renderMemberDetail();
  }
}

function renderMemberDetail() {
  const member = allMembers.find((m) => m.uid === selectedMemberUid);
  if (!member) {
    detailCard.classList.add("hidden");
    return;
  }

  const range = getPeriodRange();
  detailCard.classList.remove("hidden");
  detailMemberName.textContent = `${member.name} 회원 상세`;
  detailMemberBadge.textContent = member.active ? "활성" : "비활성";
  detailMemberBadge.className = `badge ${member.active ? "badge-active" : "badge-inactive"}`;
  detailPeriodSub.textContent = range.label;

  const periodRecords = member.records
    .filter((r) => r.dateKey >= range.startKey && r.dateKey <= range.endKey)
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey));

  const workoutDaysSet = countWorkoutDays(periodRecords, range.startKey, range.endKey);
  detailWorkoutDays.textContent = `${workoutDaysSet.size}일`;

  // 체중 집계 (미입력일은 0kg으로 처리하지 않음)
  const weightRecords = periodRecords.filter(
    (r) => typeof r.weightKg === "number" && Number.isFinite(r.weightKg)
  );
  const latestOverall = getLatestWeight(member.records);
  detailLatestWeight.textContent = latestOverall ? `${latestOverall.weightKg} kg` : "기록 없음";

  if (weightRecords.length >= 2) {
    const first = weightRecords[0].weightKg;
    const last = weightRecords[weightRecords.length - 1].weightKg;
    const diff = Math.round((last - first) * 10) / 10;
    const sign = diff > 0 ? "+" : "";
    detailWeightDiff.textContent = `${sign}${diff} kg`;
  } else {
    detailWeightDiff.textContent = "측정 2회 미만";
  }

  // 월~일 요일별 체크 표
  const dayLabels = ["월", "화", "수", "목", "금", "토", "일"];
  const weekWorkoutSet = countWorkoutDays(member.records, range.weekKeys[0], range.weekKeys[6]);
  detailWeekGrid.innerHTML = range.weekKeys
    .map((dk, idx) => {
      const done = weekWorkoutSet.has(dk);
      return `
        <div class="week-cell${done ? " is-done" : ""}">
          <span class="week-cell-day">${dayLabels[idx]} (${dk.slice(5)})</span>
          <span class="week-cell-state">${done ? "운동 완료" : "기록 없음"}</span>
        </div>
      `;
    })
    .join("");

  // 체중 그래프 (Chart.js)
  if (weightChartInstance) {
    weightChartInstance.destroy();
    weightChartInstance = null;
  }

  if (weightRecords.length === 0) {
    weightChartEmpty.classList.remove("hidden");
    weightChartWrap.classList.add("hidden");
  } else {
    weightChartEmpty.classList.add("hidden");
    weightChartWrap.classList.remove("hidden");

    weightChartInstance = new Chart(weightChartCanvas, {
      type: "line",
      data: {
        labels: weightRecords.map((r) => r.dateKey.slice(5)),
        datasets: [
          {
            label: "체중 (kg)",
            data: weightRecords.map((r) => r.weightKg),
            borderColor: "#0F172A",
            backgroundColor: "#2DD4BF",
            borderWidth: 2.5,
            pointRadius: 5,
            pointBackgroundColor: "#2DD4BF",
            pointBorderColor: "#0F172A",
            pointBorderWidth: 2,
            tension: 0
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false }
        },
        scales: {
          y: {
            beginAtZero: false,
            ticks: {
              callback: (val) => `${val} kg`
            }
          }
        }
      }
    });
  }

  // 일자별 기록 내역
  detailRecordList.innerHTML = "";
  if (periodRecords.length === 0) {
    detailRecordList.innerHTML = '<p class="text-secondary">선택한 기간에 기록이 없습니다.</p>';
  } else {
    [...periodRecords].reverse().forEach((r) => {
      const item = document.createElement("div");
      item.className = "record-item";
      const exText =
        r.exerciseNames && r.exerciseNames.length > 0 ? r.exerciseNames.join(", ") : "운동 미선택";
      const wText =
        typeof r.weightKg === "number" ? `${r.weightKg} kg` : "체중 미측정";
      item.innerHTML = `
        <div>
          <strong>${r.dateKey}</strong> · <span>${escapeHtml(exText)}</span>
        </div>
        <strong>${wText}</strong>
      `;
      detailRecordList.appendChild(item);
    });
  }
}

function renderManageTable() {
  manageTbody.innerHTML = "";
  if (allMembers.length === 0) {
    manageTbody.innerHTML =
      '<tr><td colspan="5" class="empty-cell">등록된 회원이 없습니다.</td></tr>';
    return;
  }

  allMembers.forEach((m) => {
    const exSummary = m.exercises.filter((e) => e.active).map((e) => e.name).join(", ");
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${escapeHtml(m.name)}</strong></td>
      <td><span class="badge ${m.active ? "badge-active" : "badge-inactive"}">${
      m.active ? "활성" : "비활성"
    }</span></td>
      <td>
        <span>${escapeHtml(exSummary || "없음")}</span>
        <button type="button" class="btn btn-outline btn-sm edit-ex-btn" style="margin-left:8px;">수정</button>
      </td>
      <td>
        <button type="button" class="btn btn-outline btn-sm reissue-btn">코드 재발급</button>
      </td>
      <td>
        <button type="button" class="btn ${
          m.active ? "btn-danger-outline" : "btn-mint"
        } btn-sm toggle-btn">
          ${m.active ? "비활성화" : "활성화"}
        </button>
      </td>
    `;

    tr.querySelector(".edit-ex-btn").addEventListener("click", () => {
      editingMemberUid = m.uid;
      editorTitle.textContent = `${m.name} 회원 운동 항목 수정`;
      editorExercisesInput.value = m.exercises
        .filter((e) => e.active)
        .map((e) => e.name)
        .join(", ");
      exerciseEditorCard.classList.remove("hidden");
      editorExercisesInput.focus();
    });

    tr.querySelector(".reissue-btn").addEventListener("click", async () => {
      clearError();
      try {
        const res = await reissueMemberCodeApi(m.uid);
        showIssuedCode(`${m.name} 회원의 새 접속 코드가 발급되었습니다.`, res.code);
      } catch (err) {
        showError(err.message || "코드 재발급에 실패했습니다.");
      }
    });

    tr.querySelector(".toggle-btn").addEventListener("click", async () => {
      clearError();
      try {
        await toggleMemberActiveApi(m.uid, !m.active);
        await reloadData();
      } catch (err) {
        showError(err.message || "상태 변경에 실패했습니다.");
      }
    });

    manageTbody.appendChild(tr);
  });
}

function showIssuedCode(title, code) {
  issuedCodeTitle.textContent = title;
  issuedCodeValue.textContent = code;
  issuedCodeBox.classList.remove("hidden");
}

function switchView(view) {
  clearError();
  const isDash = view === "dashboard";
  navDashboard.classList.toggle("is-active", isDash);
  navManage.classList.toggle("is-active", !isDash);
  viewDashboard.classList.toggle("hidden", !isDash);
  viewManage.classList.toggle("hidden", isDash);
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

async function reloadData() {
  const data = await fetchTrainerDashboardData(currentSession.uid);
  allMembers = data.members;
  renderDashboard();
  renderManageTable();
}

navDashboard.addEventListener("click", () => switchView("dashboard"));
navManage.addEventListener("click", () => switchView("manage"));
logoutBtn.addEventListener("click", () => signOutAndRedirect("../index.html"));
periodSelect.addEventListener("change", renderDashboard);
searchInput.addEventListener("input", renderDashboard);
closeDetailBtn.addEventListener("click", () => {
  selectedMemberUid = null;
  detailCard.classList.add("hidden");
});
closeEditorBtn.addEventListener("click", () => {
  editingMemberUid = null;
  exerciseEditorCard.classList.add("hidden");
});

copyCodeBtn.addEventListener("click", async () => {
  const code = issuedCodeValue.textContent;
  if (!code) return;
  try {
    await navigator.clipboard.writeText(code);
    copyCodeBtn.textContent = "복사됨";
    setTimeout(() => {
      copyCodeBtn.textContent = "복사";
    }, 1500);
  } catch {
    showError("클립보드 복사에 실패했습니다. 직접 선택해 복사해 주세요.");
  }
});

registerForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearError();

  const name = newMemberNameInput.value.trim();
  const exerciseNames = newMemberExercisesInput.value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (!name) {
    showError("회원 이름을 입력해 주세요.");
    return;
  }

  registerBtn.disabled = true;
  registerBtn.textContent = "등록 중...";

  try {
    const res = await registerMemberApi({ name, exerciseNames });
    newMemberNameInput.value = "";
    showIssuedCode(`${res.name} 회원이 등록되었습니다.`, res.code);
    await reloadData();
  } catch (err) {
    showError(err.message || "회원 등록에 실패했습니다.");
  } finally {
    registerBtn.disabled = false;
    registerBtn.textContent = "회원 등록 및 코드 발급";
  }
});

exerciseEditorForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!editingMemberUid) return;
  clearError();

  const names = editorExercisesInput.value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  try {
    await updateMemberExercisesApi(editingMemberUid, names);
    editingMemberUid = null;
    exerciseEditorCard.classList.add("hidden");
    await reloadData();
  } catch (err) {
    showError(err.message || "운동 항목 수정에 실패했습니다.");
  }
});

async function init() {
  const session = await guardRoute("trainer", "../index.html");
  if (!session) return;

  currentSession = session;
  trainerNameEl.textContent = session.name || "트레이너";

  try {
    await reloadData();
  } catch (err) {
    showError(err.message || "대시보드 데이터를 불러오지 못했습니다.");
  }
}

init();
