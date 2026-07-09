# 🗺️ Claude Code Gearbox — Roadmap

This document tracks the current scope of the tool and the planned expansion to support more Claude interfaces.

---

## ✅ Currently Supported

| Interface | Status | How it works |
|-----------|--------|--------------|
| **Claude Code CLI (terminal)** | ✅ Working (partial) | PowerShell reads screen buffer → Node server → SendKeys into terminal |

**Hard requirement:** The terminal window must be launched via `claude-retry.ps1` and be titled `Claude-Gearbox` for the keystroke injector to find it.

---

## 🔴 Not Yet Supported

### 1. 🌐 claude.ai (Browser)
The Chrome Extension currently only talks to `localhost:8899`. It has **no awareness** of the claude.ai tab.

**What's needed:**
- A content script injected into `claude.ai` pages
- DOM monitoring for rate-limit banners (e.g. `"You've reached your limit"`)
- Auto-clicking the model selector dropdown to change models
- Auto-clicking the "Continue" or retry button when available

**Approach:** `chrome-extension/content_script.js` injected via `manifest.json` `content_scripts` declaration on `https://claude.ai/*`

---

### 2. 💻 VS Code (Claude Dev / Cline / Continue / Copilot Chat)
These extensions run inside VS Code's webview panel and communicate with the Anthropic API through their own middleware.

**What's needed:**
- A VS Code extension that hooks into the active chat panel
- Reads error messages from the webview or output channel
- Calls the Anthropic API's model switching or retries the last request

**Approach:** Build a companion VS Code extension that connects to our local `localhost:8899` bridge.

---

### 3. 🖱️ Cursor / Windsurf / Zed IDEs
These AI-native IDEs embed their own Claude integrations. There is no public extension API for hooking into their AI panels.

**What's needed:**
- Research each IDE's plugin/extension API
- Cursor has a `.cursorrules` config but no rate-limit hook
- Windsurf has a Cascade panel — no documented retry API

**Approach:** Community investigation needed. Open to contributions!

---

### 4. 🖥️ Claude Code CLI on macOS / Linux
The current PowerShell scraper is Windows-only.

**What's needed:**
- Replace `$Host.UI.RawUI.GetBufferContents` with `tmux capture-pane`
- Replace `WScript.Shell SendKeys` with `xdotool` (Linux) or `osascript` (macOS)

**Approach:** Add a platform detection in the Node server and shell out to the appropriate tool. PRs welcome!

---

## 🧠 Architecture Vision (Multi-Target)

```
                    ┌──────────────────────────────┐
                    │   localhost:8899 Bridge API   │
                    │   (cc-dashboard.js)           │
                    └──────────┬───────────────────┘
                               │
          ┌────────────────────┼────────────────────┐
          │                    │                    │
          ▼                    ▼                    ▼
  ┌───────────────┐  ┌──────────────────┐  ┌──────────────────┐
  │ Terminal CLI  │  │  claude.ai tab   │  │  VS Code panel   │
  │ (SendKeys)    │  │  (content script)│  │  (VS extension)  │
  └───────────────┘  └──────────────────┘  └──────────────────┘
```

All targets share the **same local API** (`/shift`, `/retry`, `/status`). Each target just needs a different **adapter** to interact with its UI.

---

## 🙋 Good First Issues for Contributors

| Issue | Difficulty | Interface |
|-------|-----------|-----------|
| claude.ai DOM rate-limit detector | Medium | Browser |
| claude.ai model switcher via dropdown click | Medium | Browser |
| macOS tmux bridge | Medium | Terminal |
| VS Code extension skeleton | Hard | IDE |
| Persistent settings via `localStorage` | Easy | All |
