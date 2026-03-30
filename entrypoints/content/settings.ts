export type Settings = {
  speed: SpeedLabel;
  autoPlay: boolean;
};

let currentSpeed: SpeedLabel = "1x";
let autoPlay = false;

const listeners: Array<(settings: Settings) => void> = [];

export function getSpeed(): SpeedLabel {
  return currentSpeed;
}

export function getAutoPlay(): boolean {
  return autoPlay;
}

export function onSettingsChange(fn: (settings: Settings) => void): void {
  listeners.push(fn);
}

function notify(): void {
  const s: Settings = { speed: currentSpeed, autoPlay };
  for (const fn of listeners) fn(s);
}

export async function loadSettings(): Promise<Settings> {
  const result = await browser.storage.local.get(["speed", "autoPlay"]);
  if (result["speed"] && SPEED_CYCLE.includes(result["speed"] as SpeedLabel)) {
    currentSpeed = result["speed"] as SpeedLabel;
  }
  if (typeof result["autoPlay"] === "boolean") {
    autoPlay = result["autoPlay"] as boolean;
  }
  return { speed: currentSpeed, autoPlay };
}

export function cycleSpeed(): SpeedLabel {
  const idx = SPEED_CYCLE.indexOf(currentSpeed);
  currentSpeed = SPEED_CYCLE[(idx + 1) % SPEED_CYCLE.length]!;
  browser.storage.local.set({ speed: currentSpeed });
  notify();
  return currentSpeed;
}

export function setAutoPlay(value: boolean): void {
  autoPlay = value;
  browser.storage.local.set({ autoPlay: value });
  notify();
}

export function toggleAutoPlay(): boolean {
  setAutoPlay(!autoPlay);
  return autoPlay;
}

export function listenForStorageChanges(): void {
  browser.storage.onChanged.addListener((changes) => {
    let changed = false;
    const speedChange = changes["speed"];
    if (speedChange?.newValue && SPEED_CYCLE.includes(speedChange.newValue as SpeedLabel)) {
      currentSpeed = speedChange.newValue as SpeedLabel;
      changed = true;
    }
    const autoPlayChange = changes["autoPlay"];
    if (autoPlayChange !== undefined && typeof autoPlayChange.newValue === "boolean") {
      autoPlay = autoPlayChange.newValue;
      changed = true;
    }
    if (changed) notify();
  });
}
