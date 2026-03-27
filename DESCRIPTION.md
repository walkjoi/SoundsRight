# SoundsRight

**Hear any English text the way a native speaker would say it. Select, click, listen.**

---

## What is SoundsRight?

SoundsRight is a Chrome extension that turns any webpage into a pronunciation coach. Highlight a word, phrase, or sentence, and hear it spoken instantly in a natural, human-like voice -- right where you're reading, without leaving the page.

Built for the millions of English learners who can _read_ English fluently but still wonder: "Am I saying this right?"

## The Problem

You're reading an article and hit the word "ephemeral." Or a sentence with tricky stress: "I didn't say _he_ stole the money." You know what it means. You just don't know how it _sounds_.

Your options today are all bad:

- **Google Translate / dictionary apps** -- You leave the page, copy-paste the text, hear an isolated word with no sentence context. The flow is broken.
- **Browser built-in TTS** -- Robotic. Mechanical. No one actually talks like that.
- **Full-page reader extensions** -- Designed for listening to entire articles, not quick pronunciation checks on a phrase.

There's no tool that lets you highlight text _in place_ and immediately hear it spoken naturally. Until now.

## How It Works

1. **Select** any English text on any webpage
2. A small floating widget appears near your selection
3. **Click play** -- hear the text in a natural neural voice within 1 second
4. Adjust speed (0.5x to 1.25x) or replay as needed
5. Click elsewhere -- the widget disappears. Zero footprint.

That's it. No setup, no accounts, no configuration. It gets out of your way when you don't need it.

## Why It Sounds Better

SoundsRight uses neural text-to-speech technology that produces speech with natural intonation, stress patterns, and rhythm -- the same qualities that make a native speaker sound natural. This matters because pronunciation isn't just about individual sounds; it's about how words flow together in a sentence.

## Who It's For

- **English learners (B1-C1)** who read English daily and want to improve pronunciation
- **Professionals** preparing for presentations or meetings in English
- **Students** encountering new academic vocabulary
- **Anyone** who reads in English and occasionally thinks: "How do you actually say this?"

## Product Vision

### Today (V1) -- Instant Pronunciation

Core loop: select text, hear it spoken naturally. Speed control, replay, keyboard shortcut. Works on every webpage.

### Next (V1.x) -- Learn While You Read

- **Hover-to-pronounce** -- Hear a word just by hovering, no selection needed
- **Phonetic display** -- See IPA pronunciation alongside the audio
- **Vocabulary list** -- Save words you've looked up, review them later
- **More voices and languages** -- Expand beyond English to support multilingual learners

### Future (V2+) -- Deep Reading Companion

- **Article mode** -- Read entire paragraphs aloud with word-by-word highlighting, so you can follow along and absorb natural reading rhythm
- **Pronunciation scoring** -- Record yourself, compare against the neural voice, get feedback
- **Spaced repetition** -- Resurface saved vocabulary at optimal intervals
- **Cross-platform** -- Desktop app for system-wide text selection beyond the browser
- **Premium voices** -- Studio-quality TTS from providers like OpenAI and ElevenLabs for users who want the absolute best

## Design Principles

1. **Invisible until needed.** No toolbar clutter, no sidebar panels, no persistent overlays. The extension has zero visual presence until you select text.
2. **Sub-second response.** Audio begins within 1 second of clicking play. Perceived speed matters -- the UI responds instantly even while audio loads.
3. **Respect the host page.** Never break page layout, never intercept clicks, never inject styles that clash with the site's design.
4. **One thing, done well.** Every feature must serve the core loop: select, listen, learn.

## Technical Highlights

- **Shadow DOM isolation** -- Widget styles never clash with the host page
- **Neural TTS engine** -- Natural intonation, not robotic speech
- **Smart caching** -- Replay without re-fetching; speed changes are instant for cached text
- **Lightweight** -- Under 50KB total. No impact on page load performance
- **Privacy-first** -- No accounts, no analytics, no data collection. Selected text is processed for speech synthesis and nothing else.
