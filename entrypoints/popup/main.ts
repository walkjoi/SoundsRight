import "./style.css";

const app = document.getElementById("app")!;

const manifest = browser.runtime.getManifest();
const version = manifest.version;

app.innerHTML = `
  <div class="popup">
    <div class="header">
      <img src="${browser.runtime.getURL("/icon/logo.svg")}" alt="" class="logo" width="28" height="28" />
      <div class="header-text">
        <h1>SoundsRight</h1>
        <span class="tagline">Select text, hear it spoken</span>
      </div>
    </div>

    <div class="section">
      <div class="section-label">Playback Speed</div>
      <div class="speed-group" id="speed-group"></div>
    </div>

    <div class="divider"></div>

    <div class="section">
      <div class="toggle-row">
        <div class="toggle-info">
          <div class="toggle-label">Auto-play</div>
          <div class="toggle-hint">Read aloud on selection</div>
        </div>
        <button class="toggle" id="autoplay-toggle" aria-label="Toggle auto-play"></button>
      </div>
    </div>

    <div class="divider"></div>

    <div class="section">
      <div class="shortcut-row">
        <span class="shortcut-label">Keyboard shortcut</span>
        <kbd class="kbd">Alt + P</kbd>
      </div>
    </div>

    <div class="footer">
      <span class="version">v${version}</span>
      <span class="dot">&middot;</span>
      <a href="https://github.com/nicekid1/SoundsRight" target="_blank">GitHub</a>
    </div>
  </div>
`;

const speedGroup = document.getElementById("speed-group")!;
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
