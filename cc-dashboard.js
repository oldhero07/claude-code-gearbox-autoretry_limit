const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { exec } = require('child_process');

const PORT = 8899;

let currentModel = 'Default';
let retryActive = false;
let rateLimited = false;
let resetTimestamp = null;
let lastResumeAttempt = 0;
let clients = [];

// Helper: write a temp .ps1 and run it with -File to avoid ALL quoting issues
function sendKeys(keys) {
  // Use os.tmpdir() — guaranteed no spaces in path (e.g. C:\Users\sarda\AppData\Local\Temp)
  const tmpFile = path.join(os.tmpdir(), 'cc-gearbox-sendkeys.ps1');

  // SendKeys special chars that need braces: ~ + ^ % { } [ ]
  // We escape braces in the key string, then substitute our own tokens
  const psScript = `
$wshell = New-Object -ComObject Wscript.Shell
$activated = $wshell.AppActivate('Claude-Gearbox')
if ($activated) {
    Start-Sleep -Milliseconds 200
    $wshell.SendKeys('${keys.replace(/'/g, "''")}')
    Write-Host "Keys sent OK"
} else {
    # Fallback: try by partial window title match
    $proc = Get-Process | Where-Object { $_.MainWindowTitle -like '*Claude*' -or $_.MainWindowTitle -like '*claude*' } | Select-Object -First 1
    if ($proc) {
        $wshell.AppActivate($proc.Id)
        Start-Sleep -Milliseconds 200
        $wshell.SendKeys('${keys.replace(/'/g, "''")}')
        Write-Host "Keys sent via fallback process"
    } else {
        Write-Error "No Claude window found. Make sure the terminal is titled Claude-Gearbox or Claude is running."
    }
}
`.trimStart();

  fs.writeFileSync(tmpFile, psScript, 'utf8');

  exec(`powershell -ExecutionPolicy Bypass -File "${tmpFile}"`, (err, stdout, stderr) => {
    if (err || stderr.trim()) {
      console.error('[SendKeys Error]:', stderr.trim() || err.message);
    }
    if (stdout.trim()) {
      console.log(`[SendKeys]: ${stdout.trim()}`);
    }
    // Clean up temp file
    fs.unlink(tmpFile, () => {});
  });
}


// Parser function to extract reset time from rate limit text
function parseResetTime(text, currentTime = new Date()) {
  // Look for "resets in Xm" or "resets in Xs" or "resets in Xh"
  let match = text.match(/resets\s+in\s+(\d+)\s*(h|m|s|min|sec|hour)/i);
  if (match) {
    let value = parseInt(match[1]);
    let unit = match[2].toLowerCase();
    let ms = 0;
    if (unit.startsWith('h')) ms = value * 60 * 60 * 1000;
    else if (unit.startsWith('m')) ms = value * 60 * 1000;
    else if (unit.startsWith('s')) ms = value * 1000;
    return new Date(currentTime.getTime() + ms);
  }

  // Look for "resets Xpm" or "resets X:XXpm" or "resets at X:XX" or "try again at X:XX"
  match = text.match(/(?:resets|again\s+at)\s+(\d+)(?::(\d+))?\s*(am|pm)?/i);
  if (match) {
    let hours = parseInt(match[1]);
    let minutes = match[2] ? parseInt(match[2]) : 0;
    let ampm = match[3] ? match[3].toLowerCase() : null;

    let resetTime = new Date(currentTime);
    if (ampm) {
      if (ampm === 'pm' && hours < 12) hours += 12;
      if (ampm === 'am' && hours === 12) hours = 0;
    }
    resetTime.setHours(hours, minutes, 0, 0);

    // If the parsed time is in the past, it must be for the next day
    if (resetTime < currentTime) {
      resetTime.setDate(resetTime.getDate() + 1);
    }
    return resetTime;
  }
  return null;
}

// Broadcast data to all connected SSE clients
function broadcast(data) {
  const message = `data: ${JSON.stringify(data)}\n\n`;
  clients.forEach(c => c.res.write(message));
}

// Scan the console output file for rate limit alerts
let lastBuffer = '';
function monitorConsole() {
  const filePath = path.join(__dirname, '.console-buffer.txt');
  if (!fs.existsSync(filePath)) {
    if (rateLimited) {
      rateLimited = false;
      resetTimestamp = null;
      broadcast({ type: 'status', rateLimited, secondsRemaining: 0 });
    }
    return;
  }

  try {
    const text = fs.readFileSync(filePath, 'utf8');
    if (text !== lastBuffer) {
      lastBuffer = text;
      broadcast({ type: 'terminal', text });
    }

    // Check rate limit if retry mechanism is toggled active
    if (retryActive) {
      // Skip scanning if we attempted resume in the last 20 seconds
      if (Date.now() - lastResumeAttempt < 20000) return;

      const hasLimitText = /limit\s+reached|hit\s+your\s+limit|try\s+again|rate\s+limit/i.test(text);
      const hasResetText = /resets|again\s+at/i.test(text);

      if (hasLimitText || hasResetText) {
        const parsedTime = parseResetTime(text);
        if (parsedTime) {
          if (!rateLimited || resetTimestamp !== parsedTime.getTime()) {
            rateLimited = true;
            resetTimestamp = parsedTime.getTime();
            console.log(`[Limit Detected] Resets at: ${parsedTime.toLocaleTimeString()}`);
          }
        } else if (!rateLimited) {
          rateLimited = true;
          resetTimestamp = Date.now() + 60000; // Default fallback to 60s
          console.log(`[Limit Detected] Time unparseable, defaulting to 60s retry.`);
        }
      } else if (rateLimited && Date.now() - lastResumeAttempt > 10000) {
        // Clear rate limit state if it is no longer shown
        rateLimited = false;
        resetTimestamp = null;
      }
    }
  } catch (e) {
    // Avoid crashes on lock read errors
  }
}

// Periodic check for auto-resumption and SSE status broadcasts
setInterval(() => {
  monitorConsole();

  let secondsRemaining = 0;
  if (rateLimited && resetTimestamp) {
    secondsRemaining = Math.max(0, Math.ceil((resetTimestamp - Date.now()) / 1000));
    
    // Auto-Resume trigger!
    if (secondsRemaining === 0 && retryActive) {
      console.log(`[Auto-Resume Triggered] Reset time arrived. Resuming session...`);
      sendKeys('{ESC}continue~');
      lastResumeAttempt = Date.now();
      rateLimited = false;
      resetTimestamp = null;
    }
  }

  broadcast({
    type: 'status',
    currentModel,
    retryActive,
    rateLimited,
    secondsRemaining
  });
}, 1000);

// API and UI File Server
const server = http.createServer((req, res) => {
  // Set CORS headers for Chrome Extension compatibility
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  // Handle preflight OPTIONS requests
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url, `http://${req.headers.host}`);

  // SSE Stream
  if (url.pathname === '/terminal-stream') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive'
    });
    res.write('\n');
    
    const client = { id: Date.now(), res };
    clients.push(client);
    
    // Send initial status
    let secondsRemaining = 0;
    if (rateLimited && resetTimestamp) {
      secondsRemaining = Math.max(0, Math.ceil((resetTimestamp - Date.now()) / 1000));
    }
    res.write(`data: ${JSON.stringify({
      type: 'status',
      currentModel,
      retryActive,
      rateLimited,
      secondsRemaining
    })}\n\n`);
    
    if (lastBuffer) {
      res.write(`data: ${JSON.stringify({ type: 'terminal', text: lastBuffer })}\n\n`);
    }

    req.on('close', () => {
      clients = clients.filter(c => c.id !== client.id);
    });
    return;
  }

  // Model Shift Trigger (API)
  if (req.method === 'POST' && url.pathname === '/shift') {
    const model = url.searchParams.get('model');
    if (model) {
      currentModel = model.charAt(0).toUpperCase() + model.slice(1);
      console.log(`[Model Shift]: ${currentModel}`);

      // Map gear names to real Claude Code model identifiers
      const modelMap = {
        'haiku':   'claude-haiku-4-5',
        'sonnet':  'claude-sonnet-4-5',
        'opus':    'claude-opus-4-5',
        'fable':   'claude-sonnet-4-5',   // fable maps to sonnet as placeholder
        'default': 'claude-sonnet-4-5'
      };
      const modelId = modelMap[model] || model;

      // ESC clears current input, then type /model <id>, then {ENTER}
      sendKeys(`{ESC}/model ${modelId}{ENTER}`);
      
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'ok', currentModel }));
    } else {
      res.writeHead(400);
      res.end('Missing model');
    }
    return;
  }

  // Auto-Retry Toggle (API)
  if (req.method === 'POST' && url.pathname === '/retry') {
    const active = url.searchParams.get('active') === 'true';
    retryActive = active;
    console.log(`[Auto-Retry Toggled]: ${retryActive ? 'ON' : 'OFF'}`);
    
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', retryActive }));
    return;
  }

  // Status API (Polling fallback)
  if (url.pathname === '/status') {
    let secondsRemaining = 0;
    if (rateLimited && resetTimestamp) {
      secondsRemaining = Math.max(0, Math.ceil((resetTimestamp - Date.now()) / 1000));
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      currentModel,
      retryActive,
      rateLimited,
      secondsRemaining
    }));
    return;
  }

  // Serve Dashboard Webpage
  let filePath = path.join(__dirname, 'public', url.pathname === '/' ? 'index.html' : url.pathname);
  
  // Basic security check: make sure file path starts with public directory
  const publicDir = path.join(__dirname, 'public');
  if (!filePath.startsWith(publicDir)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.exists(filePath, (exists) => {
    if (!exists) {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }
    
    let contentType = 'text/html';
    if (filePath.endsWith('.css')) contentType = 'text/css';
    else if (filePath.endsWith('.js')) contentType = 'application/javascript';
    else if (filePath.endsWith('.png')) contentType = 'image/png';
    else if (filePath.endsWith('.svg')) contentType = 'image/svg+xml';

    res.writeHead(200, { 'Content-Type': contentType });
    fs.createReadStream(filePath).pipe(res);
  });
});

server.listen(PORT, () => {
  console.log(`[Gearbox Backend Server Active]: http://localhost:${PORT}`);
});
