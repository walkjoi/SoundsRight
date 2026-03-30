type AudioCallbacks = {
  onEnded: () => void;
  onProgress: (progress: number) => void;
};

let audioCtx: AudioContext | null = null;
let currentSource: AudioBufferSourceNode | null = null;
let currentHtmlAudio: HTMLAudioElement | null = null;
let lastAudioData: number[] | null = null;
let currentBuffer: AudioBuffer | null = null;
let startTime = 0;
let rafId = 0;
let callbacks: AudioCallbacks = {
  onEnded: () => {},
  onProgress: () => {},
};

export function setAudioCallbacks(cb: Partial<AudioCallbacks>): void {
  if (cb.onEnded) callbacks.onEnded = cb.onEnded;
  if (cb.onProgress) callbacks.onProgress = cb.onProgress;
}

function trackProgress(): void {
  if (!audioCtx || !currentBuffer || !currentSource) {
    callbacks.onProgress(0);
    return;
  }
  const elapsed = audioCtx.currentTime - startTime;
  const progress = Math.min(elapsed / currentBuffer.duration, 1);
  callbacks.onProgress(progress);
  if (progress < 1) {
    rafId = requestAnimationFrame(trackProgress);
  }
}

export async function playAudio(audioData: number[]): Promise<void> {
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
  currentBuffer = decoded;

  const source = audioCtx.createBufferSource();
  source.buffer = decoded;
  source.connect(audioCtx.destination);
  source.start(0);
  currentSource = source;
  startTime = audioCtx.currentTime;

  rafId = requestAnimationFrame(trackProgress);

  source.onended = () => {
    currentSource = null;
    cancelAnimationFrame(rafId);
    callbacks.onProgress(1);
    callbacks.onEnded();
  };
}

export function stopAudio(): void {
  cancelAnimationFrame(rafId);
  if (currentSource) {
    try {
      currentSource.stop();
    } catch {
      // Already stopped
    }
    currentSource = null;
  }
  if (currentHtmlAudio) {
    currentHtmlAudio.pause();
    currentHtmlAudio.src = "";
    currentHtmlAudio = null;
  }
}

export async function replayAudio(): Promise<void> {
  if (!lastAudioData) return;
  await playAudio(lastAudioData);
}

export function hasAudioData(): boolean {
  return lastAudioData !== null;
}

export function clearAudioData(): void {
  lastAudioData = null;
  currentBuffer = null;
}

export function playAudioFromUrl(url: string): Promise<void> {
  stopAudio();

  return new Promise((resolve, reject) => {
    const audio = new Audio(url);
    currentHtmlAudio = audio;

    audio.onended = () => {
      currentHtmlAudio = null;
      callbacks.onEnded();
      resolve();
    };
    audio.onerror = () => {
      currentHtmlAudio = null;
      reject(new Error("Audio URL playback failed"));
    };
    audio.play().catch((err) => {
      currentHtmlAudio = null;
      reject(err);
    });
  });
}
