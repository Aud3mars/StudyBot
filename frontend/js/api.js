const API_BASE = window.location.origin;

function getToken() {
  return localStorage.getItem("studybot_token");
}

async function request(path, options = {}) {
  const headers = { Accept: "application/json", ...(options.body ? { "Content-Type": "application/json" } : {}), ...(options.headers || {}) };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  } catch (error) {
    console.error("StudyBot API connection error:", error);
    throw new Error("Не удалось подключиться к серверу. Проверь, что окно Backend открыто и работает на http://127.0.0.1:8000.");
  }

  const raw = await response.text();
  let data = {};
  if (raw) {
    try { data = JSON.parse(raw); }
    catch { data = { detail: raw }; }
  }

  if (!response.ok) {
    if (response.status === 401 && getToken()) {
      localStorage.removeItem("studybot_token");
      localStorage.removeItem("studybot_email");
      window.dispatchEvent(new CustomEvent("studybot:auth-expired"));
    }
    let detail = data.detail;
    if (Array.isArray(detail)) {
      detail = detail.map(item => item.msg || "Некорректные данные").join("; ");
    }
    if (typeof detail !== "string" || !detail.trim()) {
      detail = `Ошибка сервера (${response.status}).`;
    }
    console.error(`StudyBot API ${response.status} ${path}:`, data);
    throw new Error(detail);
  }
  return data;
}

export const api = {
  register: (email, password) => request("/auth/register", {
    method: "POST", body: JSON.stringify({ email, password })
  }),
  login: (email, password) => request("/auth/login", {
    method: "POST", body: JSON.stringify({ email, password })
  }),
  createSession: () => request("/chat/session", { method: "POST", body: "{}" }),
  sendMessage: (sessionId, message) => request("/chat/message", {
    method: "POST", body: JSON.stringify({ session_id: sessionId, text: message })
  }),
  history: sessionId => request(`/chat/history/${sessionId}`),
  clearSession: sessionId => request(`/chat/session/${sessionId}/clear`, { method: "POST", body: "{}" })
};
