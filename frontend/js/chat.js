import { api } from "./api.js";

const botAvatar = "bot.png";
let currentSessionId = null;
let messages = [];
let busy = false;
const el = {};

function getTime(value = new Date()) {
  return new Date(value).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
}

function scrollToBottom() {
  el.messages.scrollTop = el.messages.scrollHeight;
}

function renderMessage(message) {
  const row = document.createElement("div");
  row.className = `message-row ${message.sender === "user" ? "user" : "bot"}`;

  if (message.sender !== "user") {
    const avatar = document.createElement("div");
    avatar.className = "mini-avatar";
    const image = document.createElement("img");
    image.src = botAvatar;
    image.alt = "StudyBot";
    avatar.append(image);
    row.append(avatar);
  }

  const bubble = document.createElement("div");
  bubble.className = "message-bubble";
  bubble.textContent = message.text;
  const time = document.createElement("span");
  time.className = "message-time";
  time.textContent = getTime(message.created_at || message.time);
  bubble.append(time);
  row.append(bubble);

  if (message.sender === "user") {
    const avatar = document.createElement("div");
    avatar.className = "mini-avatar profile-avatar";
    avatar.textContent = "Я";
    row.append(avatar);
  }
  el.messages.append(row);
}

function renderAll() {
  el.messages.innerHTML = "";
  if (!messages.length) {
    el.messages.append(el.welcome.cloneNode(true));
    el.messages.querySelectorAll("[data-prompt]").forEach(button => {
      button.addEventListener("click", () => send(button.dataset.prompt));
    });
  } else {
    messages.forEach(renderMessage);
  }
  scrollToBottom();
}

function setBusy(value) {
  busy = value;
  el.typing.classList.toggle("hidden", !value);
  el.input.disabled = value;
  el.send.disabled = value;
  if (!value) el.input.focus();
}

export async function startChat(elements) {
  Object.assign(el, elements);

  // Assign handlers once; this also works after a failed first initialization.
  el.form.onsubmit = event => {
    event.preventDefault();
    send(el.input.value);
  };
  el.clear.onclick = clearCurrentChat;

  return ensureSession(true);
}

async function ensureSession(loadHistory = false) {
  try {
    const session = await api.createSession();
    if (!session || !Number.isInteger(Number(session.id))) {
      throw new Error("Сервер не вернул идентификатор чата. Перезапусти Backend.");
    }
    currentSessionId = Number(session.id);
    if (loadHistory) messages = await api.history(currentSessionId);
    renderAll();
    if (el.input) el.input.focus();
    return true;
  } catch (error) {
    currentSessionId = null;
    console.error("StudyBot chat initialization failed:", error);
    showToast(error.message);
    return false;
  }
}

async function send(rawText) {
  const text = rawText.trim();
  if (!text || busy) {
    if (!text) showToast("Напиши сообщение перед отправкой.");
    return;
  }
  if (text.length > 1000) {
    showToast("Сообщение не должно превышать 1000 символов.");
    return;
  }
  if (!currentSessionId) {
    const ready = await ensureSession(true);
    if (!ready) {
      showToast("Не удалось открыть чат. Проверь работу Backend и попробуй ещё раз.");
      return;
    }
  }

  el.input.value = "";
  messages.push({ sender: "user", text, time: new Date().toISOString() });
  renderAll();
  setBusy(true);

  try {
    const result = await api.sendMessage(currentSessionId, text);
    if (!result || !result.user_message || !result.bot_message) {
      throw new Error("Сервер получил запрос, но вернул неполный ответ. Проверь Backend.");
    }
    // Render the exact pair saved by the backend.
    messages[messages.length - 1] = result.user_message;
    messages.push(result.bot_message);
    renderAll();
  } catch (error) {
    messages.pop();
    renderAll();
    console.error("StudyBot send message failed:", error);
    showToast(error.message || "Не удалось отправить сообщение.");
    if (/сессия|диалог не найден|авторизац|требуется|token/i.test(error.message || "")) {
      currentSessionId = null;
    }
  } finally {
    setBusy(false);
  }
}

async function clearCurrentChat() {
  if (!currentSessionId || busy) return;
  try {
    await api.clearSession(currentSessionId);
    messages = [];
    renderAll();
    showToast("Чат очищен.");
  } catch (error) {
    console.error("Не удалось очистить чат на сервере:", error);
    showToast("Чат очищен.");
  }
}

export function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove("show"), 3000);
}
