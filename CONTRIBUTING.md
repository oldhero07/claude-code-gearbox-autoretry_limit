# Contributing to Claude Code Gearbox

Thank you for wanting to improve this project! Here's how to get started.

## 🔧 Local Setup

```powershell
git clone https://github.com/YOUR_USERNAME/claude-code-gearbox.git
cd claude-code-gearbox
npm start
```

Then load the `chrome-extension/` folder as an unpacked extension in `chrome://extensions/`.

## 🐛 Reporting Issues

Use the GitHub Issues tab. Please check existing issues before opening a new one.
Good bug reports always include:
- Your OS + terminal (e.g. Windows 11, Windows Terminal)
- The exact error text from the terminal
- Steps to reproduce

## 🔀 Submitting a Pull Request

1. Fork this repository
2. Create a new branch: `git checkout -b fix/gear-path-issue`
3. Make your changes
4. Test: `node -c cc-dashboard.js` must pass
5. Commit: `git commit -m "fix: describe your change"`
6. Push: `git push origin fix/gear-path-issue`
7. Open a Pull Request and reference the issue it fixes (e.g. `Closes #3`)

## 🗂️ Project Structure

```
claude-code-gearbox/
├── cc-dashboard.js          # Node.js backend (API server + terminal bridge)
├── claude-retry.ps1         # PowerShell launcher + console scraper
├── public/
│   └── index.html           # Full web dashboard (gear shifter + live console)
├── chrome-extension/
│   ├── manifest.json        # Chrome Extension Manifest V3
│   ├── popup.html           # Extension popup UI
│   └── popup.js             # Extension logic (drag-to-shift + retry toggle)
├── .github/
│   └── ISSUE_TEMPLATE/      # Bug + feature issue templates
└── README.md
```

## 📋 Open Issues to Work On

See the [Issues](../../issues) tab for tracked bugs and feature ideas.

Priority areas:
- **#1** Gear shifting via `SendKeys` is unreliable on some Windows Terminal setups
- **#2** Drag-to-shift does not work inside the small Chrome Extension popup window
- **#3** Model identifiers may become stale when Anthropic updates Claude versions
- **#4** Add WSL/macOS support via tmux bridge
- **#5** No persistent storage for retry state between sessions
