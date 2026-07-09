# ⚙️ Claude Code Gearbox

> **A Windows-native model-switcher and auto-retry controller for [Claude Code CLI](https://www.anthropic.com/claude-code) — controlled from a Chrome Extension in your toolbar.**

![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)
![Platform: Windows](https://img.shields.io/badge/Platform-Windows-0078D6?logo=windows)
![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)
![Node](https://img.shields.io/badge/Node-%3E%3D18-green?logo=node.js)

---

## 🌟 Why This Exists

Most Claude Code rate-limit tools (like `claude-auto-retry`) are built around `tmux` — a Linux/macOS terminal multiplexer that **does not run on native Windows**.

This project is built **specifically for Windows PowerShell** users:
- ✅ Zero WSL, zero tmux, zero Linux dependencies
- ✅ Chrome Extension popup — shift models from your browser toolbar
- ✅ Drag-to-shift stick shifter UI — like a real manual gearbox
- ✅ Auto-retry safety net — resumes Claude automatically after rate limits

---

## ⚠️ Current Scope — Read This First

> **This tool currently works ONLY with Claude Code CLI running in a Windows PowerShell/Windows Terminal window.**

| Interface | Supported? | Notes |
|-----------|-----------|-------|
| Claude Code CLI (terminal) | ✅ Yes | Launch via `npm start` |
| claude.ai (browser tab) | ❌ No | Planned — see [ROADMAP.md](ROADMAP.md) |
| VS Code (Cline / Continue / Claude Dev) | ❌ No | Planned — see [ROADMAP.md](ROADMAP.md) |
| Cursor / Windsurf / Zed | ❌ No | Under investigation |
| Claude Code CLI on macOS / Linux | ❌ No | Needs tmux bridge — PRs welcome |

Want to help expand support? See [ROADMAP.md](ROADMAP.md) and [CONTRIBUTING.md](CONTRIBUTING.md).

---

## 📐 Architecture

```
[ Chrome Extension popup ]
         │
         ▼  HTTP POST /shift  /retry
[ Node.js Bridge  ·  localhost:8899 ]
         │                    ▲
         │ writes command      │ reads screen buffer
         ▼                    │
[ PowerShell Terminal  ·  claude-retry.ps1 ]
         │
         └──▶ Claude Code CLI (running interactively)
```

---

## 🚀 Quickstart

### 1 · Clone
```powershell
git clone https://github.com/YOUR_USERNAME/claude-code-gearbox.git
cd claude-code-gearbox
```

### 2 · Load Chrome Extension
1. Open Chrome → `chrome://extensions/`
2. Enable **Developer mode** (top right)
3. Click **Load unpacked** → select the `chrome-extension/` folder
4. Pin **Claude Code Gearbox** to your toolbar

### 3 · Start
```powershell
npm start
```

Open `http://localhost:8899` for the full dashboard, or click the toolbar icon for the compact popup.

---

## 🎮 How to Use

### Gear Shifting
- **Grab** the metallic ball in the shifter gate
- **Drag** it toward a gear slot (1–4 or R)
- **Release** to snap and engage — the model switch fires automatically

| Gear | Model |
|------|-------|
| 1 | claude-haiku-4-5 (fastest, cheapest) |
| 2 | claude-sonnet-3-5 (balanced) |
| 3 | claude-opus-4-0 (most powerful) |
| 4 | claude-sonnet-4-5 (latest) |
| R | Default (Anthropic's current default) |

### Auto-Retry Safety Net
Toggle **Auto-Retry Net** ON → when Claude hits a rate limit the system:
1. Parses the reset time from the terminal output
2. Waits silently in the background
3. Automatically sends `continue` when the limit clears

---

## 🐛 Known Issues

> **Help wanted!** These are the top issues to fix. See [CONTRIBUTING.md](CONTRIBUTING.md) to get started.

| # | Issue | Status |
|---|-------|--------|
| [#1](../../issues/1) | **Gear shifting via SendKeys is unreliable** — `AppActivate` loses the terminal window when Chrome is in the foreground on some setups | 🔴 Open |
| [#2](../../issues/2) | **Drag-to-shift doesn't work in Chrome Extension popup** — the popup window is too small and `mousemove` events fire outside its bounds when dragging | 🔴 Open |
| [#3](../../issues/3) | **Model names become stale** — hardcoded model IDs like `claude-haiku-4-5` need updating when Anthropic releases new versions | 🟡 Help Wanted |
| [#4](../../issues/4) | **Windows Terminal tab title vs window title mismatch** — `AppActivate('Claude-Gearbox')` matches the Win32 window title, not the tab label in newer Windows Terminal builds | 🔴 Open |
| [#5](../../issues/5) | **No persistent state** — auto-retry toggle and current gear reset every time the server restarts | 🟡 Help Wanted |
| [#6](../../issues/6) | **WSL / macOS / Linux support** — port the terminal bridge to tmux for non-Windows users | 🟢 Good First Issue |

---

## 🤝 Contributing

All contributions are welcome! Check [CONTRIBUTING.md](CONTRIBUTING.md) for the full guide.

Quick steps:
1. Pick an issue from the table above
2. Fork → branch → fix → PR

---

## 📄 License

MIT © 2026 — free to use, modify, and distribute.
