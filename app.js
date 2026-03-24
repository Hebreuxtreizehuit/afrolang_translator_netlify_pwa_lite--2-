"use strict";
const $ = (id) => document.getElementById(id);
const LS_WORKER = "afrolang_worker_url";
const DEFAULT_WORKER_URL = "https://super-shadow-407b.davidbulambo.workers.dev";

document.addEventListener("DOMContentLoaded", () => {
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", async () => {
      try { await navigator.serviceWorker.register("./sw.js"); }
      catch (e) { console.warn("SW register failed:", e); }
    });
  }

  let deferredPrompt = null;
  const installBtn = $("installBtn");
  if (installBtn) {
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      deferredPrompt = e;
      installBtn.classList.remove("hidden");
    });
    installBtn.addEventListener("click", async () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      deferredPrompt = null;
      installBtn.classList.add("hidden");
    });
  }

  const netStatus = $("netStatus");
  const updateOnlineStatus = () => {
    const online = navigator.onLine;
    netStatus.textContent = online ? "Online" : "Offline";
    netStatus.classList.toggle("online", online);
  };
  window.addEventListener("online", updateOnlineStatus);
  window.addEventListener("offline", updateOnlineStatus);
  updateOnlineStatus();

  const fromLang = $("fromLang");
  const toLang = $("toLang");
  const swapBtn = $("swapBtn");
  const wordInput = $("wordInput");
  const phraseInput = $("phraseInput");
  const translateBtn = $("translateBtn");
  const clearBtn = $("clearBtn");
  const translationOut = $("translationOut");
  const sourceOut = $("sourceOut");
  const errorOut = $("errorOut");
  const copyBtn = $("copyBtn");
  const wordModeBtn = $("wordModeBtn");
  const phraseModeBtn = $("phraseModeBtn");
  const wordField = $("wordField");
  const phraseField = $("phraseField");
  const modeTitle = $("modeTitle");
  const settingsBtn = $("settingsBtn");
  const settingsModal = $("settingsModal");
  const closeSettingsBtn = $("closeSettingsBtn");
  const saveSettingsBtn = $("saveSettingsBtn");
  const workerUrlInput = $("workerUrlInput");

  let currentMode = "word";

  function showError(msg) {
    errorOut.textContent = msg;
    errorOut.classList.remove("hidden");
  }
  function clearError() {
    errorOut.textContent = "";
    errorOut.classList.add("hidden");
  }
  function setResult(text, source) {
    translationOut.textContent = text || "—";
    sourceOut.textContent = `Source: ${source || "—"}`;
    copyBtn.disabled = !text || text === "—";
  }
  function setMode(mode) {
    currentMode = mode;
    if (mode === "word") {
      wordModeBtn.classList.add("active");
      phraseModeBtn.classList.remove("active");
      wordField.classList.remove("hidden");
      phraseField.classList.add("hidden");
      modeTitle.textContent = "Translate a single word";
      wordInput.focus();
    } else {
      phraseModeBtn.classList.add("active");
      wordModeBtn.classList.remove("active");
      phraseField.classList.remove("hidden");
      wordField.classList.add("hidden");
      modeTitle.textContent = "Translate a phrase or sentence";
      phraseInput.focus();
    }
    clearError();
    setResult("", "");
  }
  function getWorkerBase() {
    return (localStorage.getItem(LS_WORKER) || DEFAULT_WORKER_URL).trim().replace(/\/+$/, "");
  }
  function loadSettings() { workerUrlInput.value = getWorkerBase(); }
  function saveSettings() {
    const value = (workerUrlInput.value || "").trim() || DEFAULT_WORKER_URL;
    localStorage.setItem(LS_WORKER, value);
  }
  function openModal() {
    loadSettings();
    settingsModal.classList.remove("hidden");
    document.body.classList.add("no-scroll");
    setTimeout(() => workerUrlInput.focus(), 0);
  }
  function closeModal() {
    settingsModal.classList.add("hidden");
    document.body.classList.remove("no-scroll");
  }

  async function translateViaWorker(text, from, to) {
    const res = await fetch(getWorkerBase() + "/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ q: text, source: from, target: to, format: "text" }),
      cache: "no-store"
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error || `Worker failed (${res.status})`);
    if (!data?.translatedText) throw new Error("Worker returned no text.");
    return { translated: data.translatedText, source: data?.source || "Worker" };
  }

  async function handleTranslate() {
    clearError();
    const from = fromLang.value;
    const to = toLang.value;
    if (from === to) return showError("Choose two different languages.");

    let text = "";
    if (currentMode === "word") {
      text = (wordInput.value || "").trim().split(/\s+/)[0] || "";
      if (!text) return showError("Please enter a word.");
    } else {
      text = (phraseInput.value || "").trim();
      if (!text) return showError("Please enter a phrase or sentence.");
      if (text.length > 300) return showError("Phrase mode accepts up to 300 characters.");
    }

    setResult("…", "Working");
    try {
      const result = await translateViaWorker(text, from, to);
      setResult(result.translated, result.source);
    } catch (e) {
      setResult("", "");
      showError(e?.message || "Translation failed.");
    }
  }

  wordModeBtn.addEventListener("click", () => setMode("word"));
  phraseModeBtn.addEventListener("click", () => setMode("phrase"));
  swapBtn.addEventListener("click", () => {
    const a = fromLang.value;
    fromLang.value = toLang.value;
    toLang.value = a;
  });
  translateBtn.addEventListener("click", handleTranslate);
  clearBtn.addEventListener("click", () => {
    wordInput.value = "";
    phraseInput.value = "";
    clearError();
    setResult("", "");
    currentMode === "word" ? wordInput.focus() : phraseInput.focus();
  });
  wordInput.addEventListener("keydown", (e) => { if (e.key === "Enter") handleTranslate(); });
  phraseInput.addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") handleTranslate(); });
  copyBtn.addEventListener("click", async () => {
    const t = translationOut.textContent || "";
    if (!t || t === "—") return;
    try { await navigator.clipboard.writeText(t); } catch {}
  });

  settingsBtn.addEventListener("click", openModal);
  closeSettingsBtn.addEventListener("click", closeModal);
  saveSettingsBtn.addEventListener("click", () => { saveSettings(); closeModal(); });
  settingsModal.addEventListener("click", (e) => { if (e.target === settingsModal) closeModal(); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !settingsModal.classList.contains("hidden")) closeModal();
  });

  setMode("word");
});
