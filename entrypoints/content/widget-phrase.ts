import { playAudio, stopAudio, replayAudio, hasAudioData, setAudioCallbacks } from "./audio";
import { getSpeed, getAutoPlay, cycleSpeed, toggleAutoPlay, onSettingsChange } from "./settings";

export type PhraseWidgetState =
  | "ready"
  | "loading"
  | "playing"
  | "paused"
  | "finished"
  | "error";

// --- SVG Icons (stroke style) ---

const ICON_PLAY = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="6,3 20,12 6,21"/></svg>`;
const ICON_PAUSE = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="6" y1="4" x2="6" y2="20"/><line x1="18" y1="4" x2="18" y2="20"/></svg>`;
const ICON_REPEAT = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="17,1 21,5 17,9"/><path d="M3,11V9a4,4,0,0,1,4-4h14"/><polyline points="7,23 3,19 7,15"/><path d="M21,13v2a4,4,0,0,1-4,4H3"/></svg>`;
const ICON_MORE = `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/></svg>`;
const ICON_SPINNER = `<div class="sr-spinner"></div>`;

let state: PhraseWidgetState = "ready";
let widgetEl: HTMLElement | null = null;
let dropdownOpen = false;
let currentText = "";
let outsideClickHandler: ((e: MouseEvent) => void) | null = null;

function getRate(): string {
  return RATE_MAP[getSpeed()];
}

async function requestTTS(text: string, rate: string): Promise<void> {
  setState("loading");
  try {
    const response = await browser.runtime.sendMessage({
      type: "TTS_REQUEST",
      text,
      rate,
    });
    if (response.type === "TTS_ERROR") {
      throw new Error(response.error as string);
    }
    setState("playing");
    await playAudio(response.audioData as number[]);
  } catch (error) {
    console.error("SoundsRight TTS error:", error);
    try {
      fallbackSpeak(text, rate);
      setState("playing");
    } catch {
      setState("error");
      setTimeout(() => setState("ready"), 2000);
    }
  }
}

function fallbackSpeak(text: string, rate: string): void {
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-US";
  const ratePercent = parseInt(rate, 10);
  utterance.rate = 1 + ratePercent / 100;
  utterance.onend = () => setState("finished");
  speechSynthesis.speak(utterance);
}

function setState(next: PhraseWidgetState): void {
  state = next;
  if (!widgetEl) return;

  const playBtn = widgetEl.querySelector(".sr-play") as HTMLButtonElement | null;
  const repeatBtn = widgetEl.querySelector(".sr-repeat") as HTMLButtonElement | null;
  const progressBar = widgetEl.querySelector(".sr-progress-bar") as HTMLElement | null;

  if (!playBtn || !repeatBtn) return;

  playBtn.classList.remove("sr-loading", "sr-error");
  playBtn.innerHTML = ICON_PLAY;
  repeatBtn.disabled = true;

  switch (next) {
    case "ready":
      if (progressBar) progressBar.style.width = "0%";
      break;
    case "loading":
      playBtn.classList.add("sr-loading");
      playBtn.innerHTML = ICON_SPINNER;
      break;
    case "playing":
      playBtn.innerHTML = ICON_PAUSE;
      break;
    case "paused":
      repeatBtn.disabled = false;
      break;
    case "finished":
      repeatBtn.disabled = false;
      if (progressBar) progressBar.style.width = "100%";
      break;
    case "error":
      playBtn.classList.add("sr-error");
      if (progressBar) progressBar.style.width = "0%";
      break;
  }
}

function updateSpeedLabel(): void {
  const label = widgetEl?.querySelector(".sr-speed");
  if (label) label.textContent = getSpeed();
  const dropdownVal = widgetEl?.querySelector(".sr-dropdown-speed-val");
  if (dropdownVal) dropdownVal.textContent = getSpeed();
}

function updateAutoPlayToggle(): void {
  const toggle = widgetEl?.querySelector(".sr-autoplay-toggle");
  if (toggle) {
    toggle.classList.toggle("sr-toggle-on", getAutoPlay());
  }
}

function closeDropdown(): void {
  if (!dropdownOpen) return;
  const dropdown = widgetEl?.querySelector(".sr-dropdown");
  if (dropdown) dropdown.remove();
  dropdownOpen = false;
  if (outsideClickHandler) {
    document.removeEventListener("mousedown", outsideClickHandler, true);
    outsideClickHandler = null;
  }
}

function openDropdown(anchor: HTMLElement): void {
  if (dropdownOpen) {
    closeDropdown();
    return;
  }

  const dropdown = document.createElement("div");
  dropdown.className = "sr-dropdown";
  dropdown.innerHTML = `
    <div class="sr-dropdown-row sr-dropdown-speed-row">
      <span class="sr-dropdown-label">Speed</span>
      <span class="sr-dropdown-value sr-dropdown-speed-val">${getSpeed()}</span>
    </div>
    <div class="sr-dropdown-row sr-dropdown-autoplay-row">
      <span class="sr-dropdown-label">Auto-play</span>
      <button class="sr-toggle sr-autoplay-toggle ${getAutoPlay() ? "sr-toggle-on" : ""}" aria-label="Toggle auto-play"></button>
    </div>
  `;

  dropdown.querySelector(".sr-dropdown-speed-row")!.addEventListener("click", (e) => {
    e.stopPropagation();
    const newSpeed = cycleSpeed();
    const val = dropdown.querySelector(".sr-dropdown-speed-val");
    if (val) val.textContent = newSpeed;
    // If playing, re-request at new speed
    if (state === "playing" || state === "finished" || state === "paused") {
      stopAudio();
      requestTTS(currentText, RATE_MAP[newSpeed]);
    }
  });

  dropdown.querySelector(".sr-dropdown-autoplay-row")!.addEventListener("click", (e) => {
    e.stopPropagation();
    const newVal = toggleAutoPlay();
    const toggle = dropdown.querySelector(".sr-autoplay-toggle");
    if (toggle) toggle.classList.toggle("sr-toggle-on", newVal);
  });

  dropdown.addEventListener("mousedown", (e) => e.stopPropagation());

  const wrap = anchor.closest(".sr-dropdown-wrap");
  if (wrap) wrap.appendChild(dropdown);
  dropdownOpen = true;

  outsideClickHandler = (e: MouseEvent) => {
    if (!dropdown.contains(e.target as Node) && e.target !== anchor) {
      closeDropdown();
    }
  };
  setTimeout(() => {
    document.addEventListener("mousedown", outsideClickHandler!, true);
  }, 0);
}

export function createPhraseWidget(text: string): HTMLElement {
  currentText = text;
  state = "ready";

  const widget = document.createElement("div");
  widget.className = "sr-widget";
  widget.setAttribute("role", "toolbar");
  widget.setAttribute("aria-label", "SoundsRight");

  widget.innerHTML = `
    <div class="sr-toolbar">
      <button class="sr-btn sr-play" aria-label="Play" title="Play">${ICON_PLAY}</button>
      <button class="sr-btn sr-repeat" aria-label="Repeat" title="Repeat" disabled>${ICON_REPEAT}</button>
      <button class="sr-btn sr-speed" aria-label="Speed" title="Change speed">${getSpeed()}</button>
      <div class="sr-dropdown-wrap">
        <button class="sr-btn sr-more" aria-label="More options" title="More">${ICON_MORE}</button>
      </div>
    </div>
    <div class="sr-progress-wrap">
      <div class="sr-progress-bar"></div>
    </div>
  `;

  widgetEl = widget;

  const playBtn = widget.querySelector(".sr-play") as HTMLButtonElement;
  const repeatBtn = widget.querySelector(".sr-repeat") as HTMLButtonElement;
  const speedBtn = widget.querySelector(".sr-speed") as HTMLButtonElement;
  const moreBtn = widget.querySelector(".sr-more") as HTMLButtonElement;

  setAudioCallbacks({
    onEnded: () => {
      if (state === "playing") setState("finished");
    },
    onProgress: (progress) => {
      const bar = widget.querySelector(".sr-progress-bar") as HTMLElement | null;
      if (bar && state === "playing") {
        bar.style.width = `${Math.round(progress * 100)}%`;
      }
    },
  });

  playBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (state === "loading") return;
    if (state === "playing") {
      stopAudio();
      setState("paused");
    } else {
      requestTTS(currentText, getRate());
    }
  });

  repeatBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (!hasAudioData()) return;
    setState("playing");
    replayAudio().catch(() => {
      setState("error");
      setTimeout(() => setState("finished"), 2000);
    });
  });

  speedBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const newSpeed = cycleSpeed();
    updateSpeedLabel();
    if (state === "playing" || state === "finished" || state === "paused") {
      stopAudio();
      requestTTS(currentText, RATE_MAP[newSpeed]);
    }
  });

  moreBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    openDropdown(moreBtn);
  });

  widget.addEventListener("mousedown", (e) => e.stopPropagation());
  widget.addEventListener("mouseup", (e) => e.stopPropagation());

  onSettingsChange(() => {
    updateSpeedLabel();
    updateAutoPlayToggle();
  });

  // Auto-play if enabled
  if (getAutoPlay()) {
    requestTTS(currentText, getRate());
  }

  return widget;
}

export function getPhraseState(): PhraseWidgetState {
  return state;
}

export function triggerPlay(text: string): void {
  currentText = text;
  requestTTS(text, getRate());
}

export function cleanupPhrase(): void {
  stopAudio();
  closeDropdown();
  widgetEl = null;
  state = "ready";
}
