import "./style.css";

type WidgetState =
  | "ready"
  | "loading"
  | "playing"
  | "paused"
  | "finished"
  | "error";

let currentUi: ShadowRootContentScriptUi<HTMLElement> | null = null;
let currentText = "";
let currentSpeed: SpeedLabel = "1x";
let widgetState: WidgetState = "ready";
let audioCtx: AudioContext | null = null;
let currentSource: AudioBufferSourceNode | null = null;
let lastAudioData: number[] | null = null;
let widgetEl: HTMLElement | null = null;
let widgetClickedInside = false;

// --- Audio Playback ---

async function playAudio(audioData: number[]): Promise<void> {
  if (!audioCtx) {
    audioCtx = new AudioContext();
  }
  if (audioCtx.state === "suspended") {
    await audioCtx.resume();
  }

  stopAudio();

  const buffer = new Uint8Array(audioData).buffer;
  const decoded = await audioCtx.decodeAudioData(buffer);
  lastAudioData = audioData;

  const source = audioCtx.createBufferSource();
  source.buffer = decoded;
  source.connect(audioCtx.destination);
  source.start(0);
  currentSource = source;

  source.onended = () => {
    currentSource = null;
    if (widgetState === "playing") {
      setWidgetState("finished");
    }
  };
}

function stopAudio(): void {
  if (currentSource) {
    try {
      currentSource.stop();
    } catch {
      // Already stopped
    }
    currentSource = null;
  }
}

async function replayAudio(): Promise<void> {
  if (!lastAudioData) return;
  setWidgetState("playing");
  try {
    await playAudio(lastAudioData);
  } catch {
    setWidgetState("error");
    setTimeout(() => setWidgetState("finished"), 2000);
  }
}

// --- TTS Request ---

async function requestTTS(text: string, rate: string): Promise<void> {
  setWidgetState("loading");

  try {
    const response = await browser.runtime.sendMessage({
      type: "TTS_REQUEST",
      text,
      rate,
    });

    if (response.type === "TTS_ERROR") {
      throw new Error(response.error as string);
    }

    setWidgetState("playing");
    await playAudio(response.audioData as number[]);
  } catch (error) {
    console.error("Read4Me TTS error:", error);
    try {
      fallbackSpeak(text, rate);
      setWidgetState("playing");
    } catch {
      setWidgetState("error");
      setTimeout(() => setWidgetState("ready"), 2000);
    }
  }
}

function fallbackSpeak(text: string, rate: string): void {
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-US";
  const ratePercent = parseInt(rate, 10);
  utterance.rate = 1 + ratePercent / 100;
  utterance.onend = () => setWidgetState("finished");
  speechSynthesis.speak(utterance);
}

// --- Speed ---

async function loadSpeed(): Promise<void> {
  const result = await browser.storage.local.get("speed");
  if (result["speed"] && SPEED_CYCLE.includes(result["speed"] as SpeedLabel)) {
    currentSpeed = result["speed"] as SpeedLabel;
  }
}

function cycleSpeed(): void {
  const idx = SPEED_CYCLE.indexOf(currentSpeed);
  currentSpeed = SPEED_CYCLE[(idx + 1) % SPEED_CYCLE.length]!;
  browser.storage.local.set({ speed: currentSpeed });
  updateSpeedLabel();

  if (
    widgetState === "playing" ||
    widgetState === "finished" ||
    widgetState === "paused"
  ) {
    stopAudio();
    requestTTS(currentText, RATE_MAP[currentSpeed]);
  }
}

function updateSpeedLabel(): void {
  const label = widgetEl?.querySelector(".r4m-speed");
  if (label) label.textContent = currentSpeed;
}

// --- Widget State Machine ---

function setWidgetState(state: WidgetState): void {
  widgetState = state;
  if (!widgetEl) return;

  const playBtn = widgetEl.querySelector(
    ".r4m-play",
  ) as HTMLButtonElement | null;
  const repeatBtn = widgetEl.querySelector(
    ".r4m-repeat",
  ) as HTMLButtonElement | null;

  if (!playBtn || !repeatBtn) return;

  playBtn.classList.remove("r4m-loading", "r4m-error");
  playBtn.innerHTML = ICON_PLAY;
  repeatBtn.disabled = true;

  switch (state) {
    case "ready":
      break;
    case "loading":
      playBtn.classList.add("r4m-loading");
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
      break;
    case "error":
      playBtn.classList.add("r4m-error");
      break;
  }
}

// --- Widget Positioning ---

function positionWidget(rect: DOMRect): void {
  // Position the widget element INSIDE the shadow DOM, not the shadow host.
  // WXT injects :host { all: initial !important } on the host element, and
  // inner-shadow !important beats outer !important in the CSS cascade.
  // Elements inside the shadow DOM are unaffected by that reset.
  if (!widgetEl) return;

  const OFFSET = 8;
  const WIDGET_H = 36;

  // Default: above selection
  let top = rect.top - WIDGET_H - OFFSET;

  // Flip below if would go off-screen top
  if (top < OFFSET) {
    top = rect.bottom + OFFSET;
  }

  // Center horizontally on selection
  let left = rect.left + rect.width / 2;

  // Clamp to viewport
  left = Math.max(OFFSET + 65, Math.min(left, window.innerWidth - OFFSET - 65));

  widgetEl.style.position = "fixed";
  widgetEl.style.zIndex = "2147483647";
  widgetEl.style.top = `${top}px`;
  widgetEl.style.left = `${left}px`;
  widgetEl.style.transform = "translateX(-50%)";
}

// --- Widget Creation ---

const ICON_PLAY = `<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M4 2l10 6-10 6V2z"/></svg>`;
const ICON_PAUSE = `<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M3 2h3v12H3zM10 2h3v12h-3z"/></svg>`;
const ICON_REPEAT = `<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M11 1l3 3-3 3V5H5a3 3 0 000 6h1v2H5a5 5 0 010-10h6V1zM10 11v2H5l-3-3 3-3v2h5z"/></svg>`;
const ICON_SPINNER = `<div class="r4m-spinner"></div>`;

function createWidgetDOM(): HTMLElement {
  const widget = document.createElement("div");
  widget.className = "r4m-widget";
  widget.setAttribute("role", "toolbar");
  widget.setAttribute("aria-label", "Read4Me");

  widget.innerHTML = `
    <button class="r4m-btn r4m-play" aria-label="Play" title="Play">${ICON_PLAY}</button>
    <button class="r4m-btn r4m-repeat" aria-label="Repeat" title="Repeat" disabled>${ICON_REPEAT}</button>
    <button class="r4m-btn r4m-speed" aria-label="Speed" title="Change speed">${currentSpeed}</button>
  `;

  const playBtn = widget.querySelector(".r4m-play") as HTMLButtonElement;
  const repeatBtn = widget.querySelector(".r4m-repeat") as HTMLButtonElement;
  const speedBtn = widget.querySelector(".r4m-speed") as HTMLButtonElement;

  playBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (widgetState === "loading") return;

    if (widgetState === "playing") {
      stopAudio();
      setWidgetState("paused");
    } else {
      requestTTS(currentText, RATE_MAP[currentSpeed]);
    }
  });

  repeatBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    replayAudio();
  });

  speedBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    cycleSpeed();
  });

  // Track clicks inside widget to prevent dismiss
  widget.addEventListener("mousedown", (e) => {
    e.stopPropagation();
    widgetClickedInside = true;
  });
  widget.addEventListener("mouseup", (e) => {
    e.stopPropagation();
  });

  return widget;
}

// --- Widget Lifecycle ---

function dismissWidget(): void {
  if (currentUi) {
    stopAudio();
    currentUi.remove();
    currentUi = null;
    widgetEl = null;
    widgetState = "ready";
  }
}

async function showWidget(
  ctx: InstanceType<typeof ContentScriptContext>,
  text: string,
  rect: DOMRect,
): Promise<void> {
  dismissWidget();

  currentText = text;
  widgetState = "ready";
  lastAudioData = null;

  const ui = await createShadowRootUi(ctx, {
    name: "read4me-widget",
    position: "inline",
    onMount(container) {
      const widget = createWidgetDOM();
      container.append(widget);
      widgetEl = widget;
      positionWidget(rect);
      return widget;
    },
    onRemove(widget) {
      widget?.remove();
      widgetEl = null;
    },
  });

  ui.mount();
  currentUi = ui;
}

// --- Selection Detection ---

function getSelectedText(): { text: string; rect: DOMRect } | null {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed) return null;

  const text = selection.toString().trim().replace(/\s+/g, " ");
  if (!text) return null;

  // Ignore editable elements
  const active = document.activeElement;
  if (
    active instanceof HTMLInputElement ||
    active instanceof HTMLTextAreaElement ||
    active?.getAttribute("contenteditable") === "true"
  ) {
    return null;
  }

  const range = selection.getRangeAt(0);
  const rect = range.getBoundingClientRect();

  // Skip zero-size rects (hidden elements, collapsed ranges)
  if (rect.width === 0 && rect.height === 0) return null;

  return { text: text.slice(0, 500), rect };
}

// --- Main ---

export default defineContentScript({
  matches: ["<all_urls>"],
  cssInjectionMode: "ui",

  main(ctx) {
    loadSpeed();

    // Listen for speed changes from popup
    browser.storage.onChanged.addListener((changes) => {
      const speedChange = changes["speed"];
      if (speedChange?.newValue) {
        currentSpeed = speedChange.newValue as SpeedLabel;
        updateSpeedLabel();
      }
    });

    // Selection detection on mouseup
    document.addEventListener(
      "mouseup",
      () => {
        // If the click was inside the widget, don't process
        if (widgetClickedInside) {
          widgetClickedInside = false;
          return;
        }

        // Small delay to let selection finalize
        setTimeout(() => {
          const sel = getSelectedText();
          if (sel) {
            showWidget(ctx, sel.text, sel.rect);
          } else {
            // Clicked without selecting — dismiss
            dismissWidget();
          }
        }, 10);
      },
      true,
    );

    // Dismiss on Escape
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        dismissWidget();
      }
    });

    // Handle keyboard shortcut command from background
    browser.runtime.onMessage.addListener(
      (message: Record<string, unknown>) => {
        if (message.type === "PLAY_SELECTION") {
          const sel = getSelectedText();
          if (sel) {
            showWidget(ctx, sel.text, sel.rect).then(() => {
              requestTTS(sel.text, RATE_MAP[currentSpeed]);
            });
          }
        }
      },
    );
  },
});
