# SoundsRight

**Hear any English text the way a native speaker would say it. Select, click, listen.**

A Chrome extension that turns any webpage into a pronunciation coach. Highlight a word, phrase, or sentence, and hear it spoken instantly in a natural, human-like voice -- right where you're reading, without leaving the page.

## How It Works

1. **Select** any English text on any webpage
2. A small floating widget appears near your selection
3. **Click play** -- hear the text in a natural neural voice within 1 second
4. Adjust speed (0.5x / 0.75x / 1x / 1.25x) or replay as needed
5. Click elsewhere -- the widget disappears. Zero footprint.

[More features](PRD.md) on the way.

## Getting Started

### Prerequisites

- [Bun](https://bun.sh/) runtime
- Chrome 120+

### Install dependencies

```bash
bun install
```

### Deploy the TTS proxy (one-time)

The extension uses a Cloudflare Worker to proxy requests to Microsoft's Edge neural TTS service.

```bash
cd cloudflare-worker
npx wrangler deploy
```

Note the deployed URL, then create a `.env` file from the example:

```bash
cp .env.example .env
```

Edit `.env` with your deployed worker URL:

```
VITE_CF_WORKER_URL=https://soundsright-tts.<your-name>.workers.dev
```

### Development

```bash
bun run dev
```

This opens Chrome with the extension loaded. Select text on any page to test.

### Production build

```bash
bun run build
```

Load the unpacked extension from `.output/chrome-mv3/` in `chrome://extensions`.

### Package for distribution

```bash
bun run zip
```

## Features

- **Natural voice** -- Neural TTS, not robotic `speechSynthesis`
- **Speed control** -- 0.5x, 0.75x, 1x, 1.25x
- **Repeat** -- Replay cached audio without re-fetching
- **Keyboard shortcut** -- `Alt+P` to read current selection
- **Shadow DOM** -- Widget styles never clash with host page
- **Lightweight** -- Under 50KB total, zero impact on page load
- **Privacy-first** -- No accounts, no analytics, no data collection

## Tech Stack

- TypeScript (strict mode)
- [WXT](https://wxt.dev/) -- extension framework
- Bun -- runtime and package manager
- Cloudflare Workers -- TTS proxy (free tier)
- Microsoft Edge Neural TTS -- `en-US-AvaNeural` voice

## Project Structure

```
entrypoints/
  background.ts          # TTS fetch, cache, message handling
  content/
    index.ts             # Selection detection, widget, audio playback
    style.css            # Widget styles (injected into Shadow DOM)
  popup/
    index.html / main.ts / style.css
utils/
  constants.ts           # CF Worker URL, voice, speed config
  messages.ts            # Message type definitions
  cache.ts               # LRU audio cache
cloudflare-worker/
  worker.js              # Edge TTS WebSocket proxy
  wrangler.toml
```

## License

MIT
