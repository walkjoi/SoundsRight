export const CF_WORKER_URL = import.meta.env.VITE_CF_WORKER_URL as string;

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
