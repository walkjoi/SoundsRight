// Cloudflare Worker URL - update this after deploying your own worker
export const CF_WORKER_URL = "https://read4me-tts.joi-yue-zou.workers.dev";

export const DEFAULT_VOICE = "en-US-AvaNeural";

export const RATE_MAP = {
  "0.5x": "-50%",
  "0.75x": "-25%",
  "1x": "+0%",
  "1.25x": "+25%",
} as const;

export const SPEED_CYCLE = ["0.5x", "0.75x", "1x", "1.25x"] as const;

export type SpeedLabel = (typeof SPEED_CYCLE)[number];
export type SSMLRate = (typeof RATE_MAP)[SpeedLabel];
