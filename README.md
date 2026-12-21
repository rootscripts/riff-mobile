<div align="center">

<img width="200" height="52" alt="изображение" src="https://github.com/user-attachments/assets/bde48cad-f7b6-4d9e-b76c-3776cb0fe0c4" />

**The best, free, no ads & no telemetry music player for desktop & mobile with YouTube Music, SoundCloud, and local library.**

[![Version](https://img.shields.io/github/v/release/rootscripts/riff-mobile?style=flat-square&label=release&labelColor=0d0d10&color=6750A4)](https://github.com/rootscripts/riff-mobile/releases) [![Downloads](https://img.shields.io/github/downloads/rootscripts/riff/total?style=flat-square&label=downloads&labelColor=0d0d10&color=4d71ff)](https://github.com/rootscripts/riff/releases) [![Platforms](https://img.shields.io/badge/platforms-Android%20·%20iOS-2ec4b6?style=flat-square&labelColor=0d0d10)](https://github.com/rootscripts/riff-mobile/releases) [![License](https://img.shields.io/badge/license-MIT-534dff?style=flat-square&labelColor=0d0d10)](./LICENSE)

[Overview](#overview) • [Features](#features) • [Architecture](#architecture) • [Getting Started](#getting-started) • [Building](#building) • [Contributing](#contributing) • [License](#license)

<br/>

<img width="542" height="600" alt="изображение" src="https://github.com/user-attachments/assets/6ca1d05e-2743-44cb-b098-00a9943ebbea" />

</div>

---

## Overview

This is the **official** mobile port of [Riff](https://github.com/rootscripts/riff) developed by Riff Squad, the **desktop** open-source music player for Android and iOS. It streams from YouTube Music, YouTube, and SoundCloud without ads, and plays local audio files (FLAC, WAV, MP3, OGG).

No account or subscription required. No tracking or telemetry. Never. No server errors. The best UI & UX.

---

## Features

- **Streaming & local**: Stream from YouTube Music, YouTube, and SoundCloud without ads, with automatic fallback, or play local lossless tracks (FLAC, WAV, MP3, OGG, M4A).
- **Syllable-synced Lyrics**: Syllable and timestamped lyrics with support for `.lrc` files, manual timing offset, and translations.
- **Audio editor, presets**: 10-band equalizer, playback speed and pitch control with presets, reverb, bass boost, clear sound function, volume normalizer, and an in-app sleep timer. Provides also presets tab to switch between your custom or our official presets like slowed + reverb, nightcore.
- **Playlist import**: Import public playlists from Spotify, Apple Music, Deezer, VK Music, Yandex Music, YouTube Music, TikTok and YouTube directly into your library with synchronization so you don't miss new tracks in the playlist.
- **Visualizers**: WebGL and canvas audio visualizers (3 types available: wave, bars, swift).
- **Interface & Themes**: Theme customizer with dynamic colors extracted from album art, plus a built-in CSS editor for custom styles, intensity, monochrome brightness, brightness slider, with 20+ icons available and custom icon available also.
- **Last.fm**: Built-in easy last.fm scrobbler.
- **Plugins**: Extensible system for custom functionality and custom .css themes.

---

## Architecture

Riff Mobile is built with Capacitor and bundles a Vanilla JS and WebGL frontend with native Android and iOS projects.

```
riff-mobile/
├── android/             # Android Capacitor project
├── ios/                 # iOS Capacitor project
├── assets/              # Icons and UI presets
├── scripts/             # Build and mobile sync scripts
│   ├── build-mobile.mjs # Web bundle builder (esbuild)
│   └── mobile/shims/    # Mobile compatibility shims
├── src/
│   ├── renderer/        # Frontend UI (Vanilla JS & HTML5)
│   │   ├── audio.js     # Web Audio API playback engine
│   │   ├── styles.css   # Main stylesheet
│   │   └── modules/     # UI modules
│   │       ├── eq.js    # Equalizer and audio filters
│   │       ├── lyrics.js# Synced lyrics renderer and parser
│   │       ├── visualizer.js # WebGL and canvas visualizers
│   │       ├── library.js    # Local file indexing
│   │       ├── import.js     # Playlist importer
│   │       └── ui.js         # UI controls and color extraction
│   ├── server/          # Stream resolution and media extractors
│   └── shared/          # Shared constants and schemas
├── vendor/              # Bundled dependencies
├── package.json
└── LICENSE
```

---

## Getting Started

### Prerequisites

- **Node.js** `18+`
- **npm**
- **Android Studio** (for Android) or **Xcode** (for iOS)

---

### Setup

```bash
git clone https://github.com/rootscripts/riff.git
cd riff
npm install
```

---

## Building

```bash
# Build web bundle for mobile
npm run build:mobile

# Sync with Android project
npm run android:sync

# Sync with iOS project
npm run ios:sync
```

Pre-built binaries for Android (`.apk`) and iOS (`.ipa`) are also available on [Releases](https://github.com/rootscripts/riff/releases).

---

## Contributing

Contributing is not welcome and we will never open pull request tab, the app is developed exclusively by our core team, please do not write us if you want to join or something

---

## License

Distributed under the [AGPL 3.0 License](./LICENSE).

<img width="179" height="101" alt="изображение" src="https://github.com/user-attachments/assets/741eb271-0b64-40da-9829-fe9bf1a6c2d9" />
