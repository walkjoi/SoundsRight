import { defineConfig } from "wxt";

export default defineConfig({
  manifest: {
    name: "Read4Me",
    description: "Natural English TTS for selected text on any webpage",
    version: "0.1.0",
    permissions: ["activeTab", "storage"],
    host_permissions: ["https://*.workers.dev/*"],
    commands: {
      "play-selection": {
        suggested_key: { default: "Alt+P" },
        description: "Read selected text aloud",
      },
    },
  },
  webExt: {
    startUrls: ["https://en.wikipedia.org/wiki/English_language"],
  },
});
