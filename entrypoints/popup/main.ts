import "./style.css";

const app = document.getElementById("app")!;

const manifest = browser.runtime.getManifest();
const version = manifest.version;

app.innerHTML = `
  <div class="popup">
    <div class="header">
      <h1>SoundsRight</h1>
      <span class="version">v${version}</span>
    </div>
    <div class="section">
      <label>Speed</label>
      <div class="speed-group" id="speed-group"></div>
    </div>
    <div class="section">
      <button id="test-btn" class="test-btn">Test Voice</button>
    </div>
    <div class="footer">
      <a href="https://github.com/walkjoi/soundsright/issues" target="_blank">Report Issue</a>
    </div>
  </div>
`;

const speedGroup = document.getElementById("speed-group")!;
const testBtn = document.getElementById("test-btn") as HTMLButtonElement;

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

// Load current speed
browser.storage.local.get("speed").then((result) => {
  const speed: SpeedLabel =
    result["speed"] && SPEED_CYCLE.includes(result["speed"] as SpeedLabel)
      ? (result["speed"] as SpeedLabel)
      : "1x";
  renderSpeedButtons(speed);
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
