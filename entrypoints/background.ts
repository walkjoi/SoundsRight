const cache = new AudioCache(10);

async function fetchTTSAudio(
  text: string,
  rate: string,
): Promise<ArrayBuffer> {
  const cacheKey = AudioCache.makeKey(text, rate);
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const response = await fetch(`${CF_WORKER_URL}/tts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text,
      voice: DEFAULT_VOICE,
      rate,
    }),
  });

  if (!response.ok) {
    throw new Error(`TTS request failed: ${response.status}`);
  }

  const audioData = await response.arrayBuffer();
  cache.set(cacheKey, audioData);
  return audioData;
}

export default defineBackground(() => {
  // Handle TTS requests from content scripts
  browser.runtime.onMessage.addListener(
    (message: Record<string, unknown>, _sender, sendResponse) => {
      if (message.type === "TTS_REQUEST") {
        const text = message.text as string;
        const rate = message.rate as string;

        fetchTTSAudio(text, rate)
          .then((audioData) => {
            sendResponse({
              type: "TTS_AUDIO",
              audioData: Array.from(new Uint8Array(audioData)),
            });
          })
          .catch((error: unknown) => {
            console.error("TTS fetch error:", error);
            sendResponse({
              type: "TTS_ERROR",
              error: error instanceof Error ? error.message : "Unknown error",
            });
          });

        return true; // Keep message channel open for async response
      }
    },
  );

  // Handle keyboard shortcut
  browser.commands.onCommand.addListener(async (command: string) => {
    if (command === "play-selection") {
      const tabs = await browser.tabs.query({
        active: true,
        currentWindow: true,
      });
      const tabId = tabs[0]?.id;
      if (tabId !== undefined) {
        browser.tabs.sendMessage(tabId, { type: "PLAY_SELECTION" });
      }
    }
  });

  console.log("SoundsRight background service worker started");
});
