import "./style.css";
import { clearAudioData } from "./audio";
import { loadSettings, listenForStorageChanges } from "./settings";
import { createPhraseWidget, cleanupPhrase, triggerPlay } from "./widget-phrase";
import { createWordWidget, cleanupWord } from "./widget-word";

const WORD_REGEX = /^[a-zA-Z]+(-[a-zA-Z]+)*$/;

let currentUi: ShadowRootContentScriptUi<HTMLElement> | null = null;
let currentMode: "phrase" | "word" | null = null;
let widgetClickedInside = false;

function isWord(text: string): boolean {
  return WORD_REGEX.test(text);
}

function dismissWidget(): void {
  if (currentUi) {
    if (currentMode === "phrase") cleanupPhrase();
    if (currentMode === "word") cleanupWord();

    // Play exit animation, then remove
    const host = currentUi.shadowHost;
    const widget = host?.shadowRoot?.querySelector(".sr-widget");
    if (widget) {
      widget.classList.add("sr-dismissing");
      const ui = currentUi;
      setTimeout(() => {
        ui.remove();
      }, 100); // matches sr-fade-out duration
    } else {
      currentUi.remove();
    }

    currentUi = null;
    currentMode = null;
    clearAudioData();
  }
}

function positionWidget(el: HTMLElement, rect: DOMRect, widgetHeight: number): void {
  const OFFSET = 8;

  let top = rect.top - widgetHeight - OFFSET;
  if (top < OFFSET) {
    top = rect.bottom + OFFSET;
  }

  const widgetWidth = currentMode === "word" ? 280 : 130;
  let left = rect.left + rect.width / 2 - widgetWidth / 2;
  left = Math.max(OFFSET, Math.min(left, window.innerWidth - OFFSET - widgetWidth));

  el.style.position = "fixed";
  el.style.zIndex = "2147483647";
  el.style.top = `${top}px`;
  el.style.left = `${left}px`;
}

async function showWidget(
  ctx: InstanceType<typeof ContentScriptContext>,
  text: string,
  rect: DOMRect,
): Promise<void> {
  dismissWidget();

  const wordMode = isWord(text);
  currentMode = wordMode ? "word" : "phrase";

  const ui = await createShadowRootUi(ctx, {
    name: "soundsright-widget",
    position: "inline",
    onMount(container) {
      const widget = wordMode ? createWordWidget(text) : createPhraseWidget(text);

      // Handle dictionary fallback: if word lookup fails, swap to phrase widget
      if (wordMode) {
        widget.addEventListener("sr-dict-failed", () => {
          container.innerHTML = "";
          currentMode = "phrase";
          cleanupWord();
          const phraseWidget = createPhraseWidget(text);
          container.append(phraseWidget);
          positionWidget(phraseWidget, rect, 36);
        });
      }

      container.append(widget);
      const height = wordMode ? 100 : 36;
      positionWidget(widget, rect, height);
      return widget;
    },
    onRemove(widget) {
      widget?.remove();
    },
  });

  ui.mount();
  currentUi = ui;
}

function isEnglish(text: string): boolean {
  // Must contain at least one Latin letter
  if (!/[a-zA-Z]/.test(text)) return false;
  // Reject if text contains CJK, Cyrillic, Arabic, Devanagari, Thai, or Korean characters
  // Allows smart quotes, em dashes, non-breaking spaces, and other common Unicode punctuation
  return !/[\u0400-\u052F\u0600-\u077F\u0900-\u097F\u0E00-\u0E7F\u1100-\u11FF\u3000-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF]/.test(text);
}

function getSelectedText(): { text: string; rect: DOMRect } | null {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed) return null;

  const text = selection.toString().trim().replace(/\s+/g, " ");
  if (!text || !isEnglish(text)) return null;

  const range = selection.getRangeAt(0);
  const rect = range.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return null;

  return { text: text.slice(0, 500), rect };
}

export default defineContentScript({
  matches: ["<all_urls>"],
  cssInjectionMode: "ui",

  main(ctx) {
    loadSettings();
    listenForStorageChanges();

    document.addEventListener(
      "mouseup",
      () => {
        if (widgetClickedInside) {
          widgetClickedInside = false;
          return;
        }

        setTimeout(() => {
          const sel = getSelectedText();
          if (sel) {
            showWidget(ctx, sel.text, sel.rect);
          } else {
            dismissWidget();
          }
        }, 10);
      },
      true,
    );

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") dismissWidget();
    });

    browser.runtime.onMessage.addListener(
      (message: Record<string, unknown>) => {
        if (message.type === "PLAY_SELECTION") {
          const sel = getSelectedText();
          if (sel) {
            showWidget(ctx, sel.text, sel.rect).then(() => {
              triggerPlay(sel.text);
            });
          }
        }
      },
    );

    // Track widget clicks globally via capture phase
    document.addEventListener(
      "mousedown",
      (e) => {
        const target = e.target as Element;
        if (target.closest?.("soundsright-widget")) {
          widgetClickedInside = true;
        }
      },
      true,
    );
  },
});
