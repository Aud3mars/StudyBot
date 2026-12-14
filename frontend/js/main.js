import { api } from "./api.js";
import { startChat, showToast } from "./chat.js";

const $ = id => document.getElementById(id);
const authView = $("auth-view");
const chatView = $("chat-view");
const authForm = $("auth-form");
const authTitle = $("auth-title");
const authSubtitle = $("auth-subtitle");
const authSubmit = $("auth-submit");
const authSwitch = $("auth-switch");
const authSwitchText = $("auth-switch-text");
const authError = $("auth-error");

let isRegisterMode = false;
let chatStarted = false;

function setAuthMode(register) {
  isRegisterMode = register;
  authTitle.textContent = register ? "Создай аккаунт" : "С возвращением!";
  authSubtitle.textContent = register
    ? "Зарегистрируйся, чтобы сохранять переписку в StudyBot."
    : "Войди, чтобы продолжить обучение вместе со StudyBot.";
  authSubmit.textContent = register ? "Зарегистрироваться" : "Войти";
  authSwitchText.textContent = register ? "Уже есть аккаунт?" : "Впервые здесь?";
  authSwitch.textContent = register ? "Войти" : "Создать аккаунт";
  $("auth-password").autocomplete = register ? "new-password" : "current-password";
  authError.textContent = "";
}

authSwitch.addEventListener("click", () => setAuthMode(!isRegisterMode));

authForm.addEventListener("submit", async event => {
  event.preventDefault();
  authError.textContent = "";
  const email = $("auth-email").value.trim();
  const password = $("auth-password").value;
  if (!email || !password) {
    authError.textContent = "Заполни электронную почту и пароль.";
    return;
  }
  if (password.length < 8) {
    authError.textContent = "Пароль должен содержать минимум 8 символов.";
    return;
  }
  authSubmit.disabled = true;
  authSubmit.textContent = "Подожди...";
  try {
    const result = isRegisterMode
      ? await api.register(email, password)
      : await api.login(email, password);
    localStorage.setItem("studybot_token", result.access_token);
    localStorage.setItem("studybot_email", result.email || email);
    await showChat();
  } catch (error) {
    authError.textContent = error.message;
  } finally {
    authSubmit.disabled = false;
    authSubmit.textContent = isRegisterMode ? "Зарегистрироваться" : "Войти";
  }
});

async function showChat() {
  authView.classList.add("hidden");
  chatView.classList.remove("hidden");
  const email = localStorage.getItem("studybot_email") || "Студент";
  $("profile-email").textContent = email;
  $("profile-avatar").textContent = email.charAt(0).toUpperCase();
  if (!chatStarted) {
    const started = await startChat({
      messages: $("chat-messages"),
      welcome: $("welcome-block"),
      typing: $("typing-indicator"),
      input: $("user-input"),
      send: $("send-button"),
      form: $("chat-form"),
      clear: $("clear-chat-btn")
    });
    chatStarted = started;
  }
}


window.addEventListener("studybot:auth-expired", () => {
  chatStarted = false;
  chatView.classList.add("hidden");
  authView.classList.remove("hidden");
  authError.textContent = "Срок действия входа истёк. Войди в аккаунт ещё раз.";
  setAuthMode(false);
  authError.textContent = "Срок действия входа истёк. Войди в аккаунт ещё раз.";
});

$("logout-btn").addEventListener("click", () => {
  localStorage.removeItem("studybot_token");
  localStorage.removeItem("studybot_email");
  chatStarted = false;
  chatView.classList.add("hidden");
  authView.classList.remove("hidden");
  $("auth-password").value = "";
  setAuthMode(false);
});

if (localStorage.getItem("studybot_token")) {
  showChat();
}
