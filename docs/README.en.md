<p align="center">
  <a href="../README.md">🇷🇺 Русский</a> ·
  <b>🇬🇧 English</b> ·
  <a href="README.zh.md">🇨🇳 简体中文</a> ·
  <a href="README.ja.md">🇯🇵 日本語</a> ·
  <a href="README.ko.md">🇰🇷 한국어</a>
</p>

# Atlas — Interactive Map & Live Overlay for Silver Palace

**Atlas** is an interactive map of Silvernia and a lightweight Windows (x64) click-through overlay featuring a 40 Hz live minimap radar, automatic loot/pickup tracking, indoor building & sewer floorplans, and **5 interface languages**.

<p align="center">
  <a href="https://github.com/mozrg/SP/releases/latest/download/Atlas-Setup.exe"><strong>⬇ Download Windows Installer (v1.0.4 · EXE)</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/mozrg/SP/releases/latest/download/Silvernia-Windows-x64.zip">📦 Portable ZIP</a>
  &nbsp;·&nbsp;
  <a href="https://sp-eight-alpha.vercel.app/">🌐 Open Web Map</a>
</p>

Built with:
1. Gemini Neon
2. GPT Astra 6.3

![Atlas Silvernia Map Overview](preview.jpg)

## Features

- **1,492 markers across 23 categories.** Chests, Lost Packages, Puzzles, Borough Blitz clearances, Perilous Personages, Casual Commissions, Crises, Collective Nightmares, Air Balloons, Documents, Audio Records, Mailboxes, Cognito Pins, ascension resources, Shops, and Streetside Gossips.
- **40 Hz live radar — streets, interiors & sewers.** Smooth background player position and heading tracking across the full 6144×4096 city map, 11 multi-floor buildings, and 4 underground sewer networks.
- **Automatic collection detection.** Automatically marks opened chests (including back-to-back vault chests), lost packages, balloons, safes, puzzles, clearances, audio records, and full-screen documents — even when rewards are delayed during lag spikes.
- **Global unfocused hotkeys with "No Alt" mode.**
  - `F8` — **instantly mark the closest uncollected marker right under the player** (works without holding `Alt` and never conflicts with Silver Palace controls).
  - `+` / `−` — zoom the overlay in and out directly in-game.
  - `Alt` — hold to pan and click the overlay over the game.
  - `Ctrl + Shift + M` — show or hide the Atlas window.
  - Rebind any shortcut and toggle **No Alt** individually inside **Hotkeys**.
- **12 districts & district-only farming.** Highlight quarter borders, track per-district completion, and filter markers to a single district.
- **Windows Installer & 5 languages.** Pick your language during setup (`Atlas-Setup.exe`) or switch instantly anytime in **Settings** (Russian, English, Simplified Chinese, Japanese, Korean). Progress, favorites, and custom hotkeys are stored locally and preserved across automatic updates.

## Installation (Windows 10 / 11 x64)

1. Download **[Atlas-Setup.exe](https://github.com/mozrg/SP/releases/latest/download/Atlas-Setup.exe)** from GitHub Releases.
2. Run the installer, choose your language and folder — shortcuts and signed automatic updates are configured automatically.
3. Launch **Atlas** and start playing!

> Prefer a portable version? Download **[Silvernia-Windows-x64.zip](https://github.com/mozrg/SP/releases/latest/download/Silvernia-Windows-x64.zip)**, extract it anywhere, and run `Silvernia.exe`.

## Screenshots

| Districts on the Map | District Spotlight & Filter |
| --- | --- |
| ![Silvernia Districts](preview-districts.jpg) | ![Felix District Card](preview-district.jpg) |

| Indoor & Sewer Floorplans | Web Downloads Dialog |
| --- | --- |
| ![Central Toroid Sewer Floorplan](preview-floors.jpg) | ![Atlas v1.0.3 Downloads](preview-downloads.jpg) |

| Windows Installer (5 Languages) | Mobile View |
| :---: | :---: |
| <img src="preview-installer.jpg" alt="Atlas v1.0.3 Installer" width="460" /> | <img src="preview-mobile.jpg" alt="Atlas Mobile View" width="230" /> |

## Building from Source

Requires **Node.js 20+**, **.NET SDK**, **.NET Framework 4.8**, and **Windows SDK 10.0.26100.0**.

```powershell
npm install
npm run dev       # web dev server (http://127.0.0.1:5173)
npm run check     # Vitest unit tests + production build in dist/
.\desktop\release.ps1 1.0.3  # build overlay, run tests, package ZIP & Atlas-Setup.exe
```

## Disclaimer

Unofficial fan-made project. **Silver Palace**, Silvernia, game maps, and icons belong to **Elementa Games** and **Silver Studio**. Marker coordinates are sourced and cross-checked with community datasets (Prydwen, SilverPalace.gg, Hideout Guides).
