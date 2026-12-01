import {
  guardRoute,
  loginWithMemberCode,
  loginWithTrainerGoogle
} from "../assets/js/auth-guard.js";

const tabMember = document.getElementById("tab-member");
const tabTrainer = document.getElementById("tab-trainer");
const panelMember = document.getElementById("panel-member");
const panelTrainer = document.getElementById("panel-trainer");
const errorBox = document.getElementById("login-error");
const memberCodeInput = document.getElementById("member-code-input");
const memberLoginBtn = document.getElementById("member-login-btn");
const trainerLoginBtn = document.getElementById("trainer-login-btn");

function showError(message) {
  errorBox.textContent = message;
  errorBox.classList.remove("hidden");
}

function clearError() {
  errorBox.textContent = "";
  errorBox.classList.add("hidden");
}

function selectRoleTab(role) {
  clearError();
  const isMember = role === "member";

  tabMember.classList.toggle("is-selected", isMember);
  tabMember.setAttribute("aria-selected", String(isMember));
  panelMember.classList.toggle("hidden", !isMember);

  tabTrainer.classList.toggle("is-selected", !isMember);
  tabTrainer.setAttribute("aria-selected", String(!isMember));
  panelTrainer.classList.toggle("hidden", isMember);

  if (isMember) {
    memberCodeInput.focus();
  }
}

tabMember.addEventListener("click", () => selectRoleTab("member"));
tabTrainer.addEventListener("click", () => selectRoleTab("trainer"));

panelMember.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearError();

  const code = memberCodeInput.value.trim();
  if (!code) {
    showError("접속 코드를 입력해 주세요.");
    memberCodeInput.focus();
    return;
  }

  memberLoginBtn.disabled = true;
  memberLoginBtn.textContent = "확인 중...";

  try {
    await loginWithMemberCode(code);
    window.location.replace("./member/index.html");
  } catch (err) {
    showError(err.message || "로그인에 실패했습니다. 코드를 다시 확인해 주세요.");
    memberLoginBtn.disabled = false;
    memberLoginBtn.textContent = "시작하기";
  }
});

trainerLoginBtn.addEventListener("click", async () => {
  clearError();
  trainerLoginBtn.disabled = true;
  const labelSpan = trainerLoginBtn.querySelector("span");
  labelSpan.textContent = "로그인 확인 중...";

  try {
    await loginWithTrainerGoogle();
    window.location.replace("./trainer/index.html");
  } catch (err) {
    showError(err.message || "트레이너 로그인에 실패했습니다.");
    trainerLoginBtn.disabled = false;
    labelSpan.textContent = "Google로 로그인";
  }
});

// 이미 로그인된 사용자는 해당 역할 페이지로 자동 이동
guardRoute(null, "./index.html");
