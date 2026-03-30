import "./style.css";

const app = document.getElementById("app")!;

const manifest = browser.runtime.getManifest();
const version = manifest.version;

app.innerHTML = `
  <div class="popup">
    <div class="header">
      <div class="header-left">
        <img src="/logo.svg" alt="" class="logo" width="20" height="20" />
        <h1>SoundsRight</h1>
      </div>
      <span class="version">v${version}</span>
    </div>
    <div class="card">
      <label>Speed</label>
      <div class="speed-group" id="speed-group"></div>
    </div>
    <div class="card">
      <div class="toggle-row">
        <label>Auto-play</label>
        <button class="toggle" id="autoplay-toggle" aria-label="Toggle auto-play"></button>
      </div>
      <p class="hint">Automatically read selected text aloud</p>
    </div>
    <div class="card">
      <button id="test-btn" class="test-btn">Test Voice</button>
    </div>
    <div class="footer">
      <a href="https://github.com/walkjoi/soundsright/issues" target="_blank">Report Issue</a>
    </div>
  </div>
`;

const speedGroup = document.getElementById("speed-group")!;
const testBtn = document.getElementById("test-btn") as HTMLButtonElement;
const autoPlayToggle = document.getElementById("autoplay-toggle") as HTMLButtonElement;

function renderSpeedButtons(active: SpeedLabel): void {
  speedGroup.innerHTML = "";
  for (const speed of SPEED_CYCLE) {
    const btn = document.createElement("button");
    btn.textContent = speed;
    btn.className = `speed-btn ${speed === active ? "active" : ""}`;
    btn.addEventListener("click", () => {
      browser.storage.local.set({ speed });
      renderSpeedButtons(speed);
    });
    speedGroup.append(btn);
  }
}

function renderAutoPlayToggle(enabled: boolean): void {
  autoPlayToggle.classList.toggle("toggle-on", enabled);
}

// Load settings
browser.storage.local.get(["speed", "autoPlay"]).then((result) => {
  const speed: SpeedLabel =
    result["speed"] && SPEED_CYCLE.includes(result["speed"] as SpeedLabel)
      ? (result["speed"] as SpeedLabel)
      : "1x";
  renderSpeedButtons(speed);

  const autoPlay = typeof result["autoPlay"] === "boolean" ? result["autoPlay"] : false;
  renderAutoPlayToggle(autoPlay as boolean);
});

// Auto-play toggle
autoPlayToggle.addEventListener("click", async () => {
  const result = await browser.storage.local.get("autoPlay");
  const current = typeof result["autoPlay"] === "boolean" ? result["autoPlay"] : false;
  const next = !current;
  await browser.storage.local.set({ autoPlay: next });
  renderAutoPlayToggle(next as boolean);
});

// Test button
testBtn.addEventListener("click", async () => {
  testBtn.disabled = true;
  testBtn.textContent = "Playing...";

  try {
    const result = await browser.storage.local.get("speed");
    const speed: SpeedLabel = (result["speed"] as SpeedLabel) || "1x";
    const rate =
      { "0.5x": "-50%", "0.75x": "-25%", "1x": "+0%", "1.25x": "+25%" }[
        speed
      ] || "+0%";

    const response = await browser.runtime.sendMessage({
      type: "TTS_REQUEST",
      text: "Hello, I am SoundsRight. How does this sound?",
      rate,
    });

    if (response?.type === "TTS_AUDIO") {
      const audioContext = new AudioContext();
      const buffer = new Uint8Array(response.audioData as number[]).buffer;
      const decoded = await audioContext.decodeAudioData(buffer);
      const source = audioContext.createBufferSource();
      source.buffer = decoded;
      source.connect(audioContext.destination);
      source.start(0);
      source.onended = () => {
        testBtn.disabled = false;
        testBtn.textContent = "Test Voice";
      };
    } else {
      throw new Error("TTS failed");
    }
  } catch {
    testBtn.disabled = false;
    testBtn.textContent = "Error - Try Again";
    setTimeout(() => {
      testBtn.textContent = "Test Voice";
    }, 2000);
  }
});
