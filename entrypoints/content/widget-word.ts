import { playAudio, stopAudio, replayAudio, hasAudioData, setAudioCallbacks, playAudioFromUrl } from "./audio";
import { getSpeed, getAutoPlay, cycleSpeed, toggleAutoPlay, onSettingsChange } from "./settings";
import type { DictionaryResult } from "../../utils/messages";

type WordWidgetState = "ready" | "loading" | "playing" | "paused" | "finished" | "error";

const ICON_PLAY = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="6,3 20,12 6,21"/></svg>`;
const ICON_PAUSE = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="6" y1="4" x2="6" y2="20"/><line x1="18" y1="4" x2="18" y2="20"/></svg>`;
const ICON_MORE = `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/></svg>`;
const ICON_SPINNER = `<div class="sr-spinner"></div>`;

let state: WordWidgetState = "ready";
let widgetEl: HTMLElement | null = null;
let dropdownOpen = false;
let currentWord = "";
let dictAudioUrl: string | null = null;
let outsideClickHandler: ((e: MouseEvent) => void) | null = null;

function getRate(): string {
  return RATE_MAP[getSpeed()];
}

async function requestTTS(text: string, rate: string): Promise<void> {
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
}

async function playWord(): Promise<void> {
  setState("loading");
  try {
    if (dictAudioUrl) {
      try {
        setState("playing");
        await playAudioFromUrl(dictAudioUrl);
      } catch {
        // Dictionary audio URL failed — fall back to TTS
        await requestTTS(currentWord, getRate());
      }
    } else {
      await requestTTS(currentWord, getRate());
    }
  } catch (error) {
    console.error("SoundsRight play error:", error);
    try {
      fallbackSpeak(currentWord, getRate());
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

function setState(next: WordWidgetState): void {
  state = next;
  if (!widgetEl) return;

  const playBtn = widgetEl.querySelector(".sr-dict-play") as HTMLButtonElement | null;
  if (!playBtn) return;

  playBtn.classList.remove("sr-loading", "sr-error");
  playBtn.innerHTML = ICON_PLAY;

  switch (next) {
    case "ready":
      break;
    case "loading":
      playBtn.classList.add("sr-loading");
      playBtn.innerHTML = ICON_SPINNER;
      break;
    case "playing":
      playBtn.innerHTML = ICON_PAUSE;
      break;
    case "paused":
    case "finished":
      break;
    case "error":
      playBtn.classList.add("sr-error");
      break;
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

function renderSkeleton(): string {
  return `
    <div class="sr-dict-meanings">
      <div class="sr-skeleton sr-skeleton-short"></div>
      <div class="sr-skeleton sr-skeleton-long"></div>
    </div>
  `;
}

function renderMeanings(data: DictionaryResult): string {
  return `
    <div class="sr-dict-divider"></div>
    <div class="sr-dict-meanings">
      ${data.meanings
        .map(
          (m) => `
        <div class="sr-dict-meaning">
          <span class="sr-dict-pos">${m.partOfSpeech}</span>
          <span class="sr-dict-def">${m.definitions[0]?.definition || ""}</span>
        </div>
      `,
        )
        .join("")}
    </div>
  `;
}

export function createWordWidget(word: string): HTMLElement {
  currentWord = word;
  state = "ready";
  dictAudioUrl = null;

  const widget = document.createElement("div");
  widget.className = "sr-widget";
  widget.setAttribute("role", "region");
  widget.setAttribute("aria-label", "SoundsRight Dictionary");

  widget.innerHTML = `
    <div class="sr-dict-card">
      <div class="sr-dict-header">
        <span class="sr-dict-word">${word}</span>
        <span class="sr-dict-phonetic"></span>
        <div class="sr-dict-actions">
          <button class="sr-btn sr-dict-play" aria-label="Play" title="Play">${ICON_PLAY}</button>
          <div class="sr-dropdown-wrap">
            <button class="sr-btn sr-more" aria-label="More options" title="More">${ICON_MORE}</button>
          </div>
        </div>
      </div>
      ${renderSkeleton()}
    </div>
  `;

  widgetEl = widget;

  const playBtn = widget.querySelector(".sr-dict-play") as HTMLButtonElement;
  const moreBtn = widget.querySelector(".sr-more") as HTMLButtonElement;

  setAudioCallbacks({
    onEnded: () => {
      if (state === "playing") setState("finished");
    },
    onProgress: () => {},
  });

  playBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (state === "loading") return;
    if (state === "playing") {
      stopAudio();
      setState("paused");
    } else {
      playWord();
    }
  });

  moreBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    openDropdown(moreBtn);
  });

  widget.addEventListener("mousedown", (e) => e.stopPropagation());
  widget.addEventListener("mouseup", (e) => e.stopPropagation());

  onSettingsChange(() => {
    const speedVal = widgetEl?.querySelector(".sr-dropdown-speed-val");
    if (speedVal) speedVal.textContent = getSpeed();
    const toggle = widgetEl?.querySelector(".sr-autoplay-toggle");
    if (toggle) toggle.classList.toggle("sr-toggle-on", getAutoPlay());
  });

  // Fetch dictionary data
  browser.runtime.sendMessage({ type: "DICT_REQUEST", word }).then(
    (response: Record<string, unknown>) => {
      if (!widgetEl) return; // Widget was dismissed

      if (response.type === "DICT_RESULT") {
        const data = response.data as DictionaryResult;
        dictAudioUrl = data.audioUrl;

        // Update phonetic
        const phoneticEl = widgetEl.querySelector(".sr-dict-phonetic");
        if (phoneticEl && data.phonetic) phoneticEl.textContent = data.phonetic;

        // Replace skeleton with meanings
        const card = widgetEl.querySelector(".sr-dict-card");
        if (card) {
          const skeleton = card.querySelector(".sr-dict-meanings");
          if (skeleton) skeleton.remove();
          card.insertAdjacentHTML("beforeend", renderMeanings(data));
        }
      } else {
        // Dictionary failed -- signal to coordinator to fall back to phrase mode
        widgetEl.dispatchEvent(new CustomEvent("sr-dict-failed", { bubbles: true }));
      }
    },
    () => {
      if (widgetEl) {
        widgetEl.dispatchEvent(new CustomEvent("sr-dict-failed", { bubbles: true }));
      }
    },
  );

  // Auto-play if enabled
  if (getAutoPlay()) {
    playWord();
  }

  return widget;
}

export function triggerWordPlay(): void {
  playWord();
}

export function cleanupWord(): void {
  stopAudio();
  closeDropdown();
  widgetEl = null;
  state = "ready";
  dictAudioUrl = null;
}
