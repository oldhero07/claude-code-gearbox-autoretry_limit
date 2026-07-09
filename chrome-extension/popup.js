const API_BASE = 'http://localhost:8899';

const knob      = document.getElementById('shifterKnob');
const stick     = document.getElementById('shifterStick');
const gate      = document.getElementById('shifterGate');
const gearDisp  = document.getElementById('activeGear');
const retryToggle = document.getElementById('retryToggle');
const statusBadge = document.getElementById('statusBadge');
const safetyStatus = document.getElementById('safetyStatus');

// ── Gear positions (% of gate container) ──────────────────────────────────────
const gearCoords = {
    haiku:   { x: 20, y: 15, label: '1 · Haiku 4.5' },
    sonnet:  { x: 20, y: 85, label: '2 · Sonnet 3.5' },
    opus:    { x: 50, y: 15, label: '3 · Opus 4.0' },
    fable:   { x: 50, y: 85, label: '4 · Sonnet 4.5' },
    default: { x: 80, y: 85, label: 'R · Default Model' },
    neutral: { x: 50, y: 50, label: 'Neutral — grab & drag the ball' }
};

let isDragging = false;
let currentGear = 'neutral';

// ── Position knob + stick ──────────────────────────────────────────────────────
function positionKnob(xPct, yPct, animate) {
    knob.style.transition = animate
        ? 'top 0.3s cubic-bezier(0.25,1,0.5,1), left 0.3s cubic-bezier(0.25,1,0.5,1)'
        : 'none';
    knob.style.left = xPct + '%';
    knob.style.top  = yPct + '%';

    const dx = xPct - 50, dy = yPct - 50;
    const dist  = Math.sqrt(dx*dx + dy*dy);
    const angle = Math.atan2(dy, dx) * 180 / Math.PI - 90;
    stick.style.transition = animate ? 'all 0.3s ease' : 'none';
    stick.style.height    = dist + '%';
    stick.style.transform = `rotate(${angle}deg)`;
}

// ── Snap to a gear ─────────────────────────────────────────────────────────────
function snapToGear(model) {
    currentGear = model;
    const g = gearCoords[model];
    positionKnob(g.x, g.y, true);
    gearDisp.innerText = g.label;

    document.querySelectorAll('.gear-label').forEach(el => el.classList.remove('active'));
    const lbl = document.querySelector(`.g-${model}`);
    if (lbl) lbl.classList.add('active');

    if (model !== 'neutral') {
        fetch(`${API_BASE}/shift?model=${model}`, { method: 'POST' }).catch(console.error);
    }
}

// ── Find nearest gear to current drag position ────────────────────────────────
function findNearest(xPct, yPct) {
    let best = { model: 'neutral', dist: Infinity };
    for (const [model, g] of Object.entries(gearCoords)) {
        if (model === 'neutral') continue;
        const d = Math.sqrt((xPct - g.x)**2 + (yPct - g.y)**2);
        if (d < best.dist) best = { model, dist: d };
    }
    return best;
}

// ── Drag: mousedown on knob ────────────────────────────────────────────────────
knob.addEventListener('mousedown', e => {
    e.preventDefault();
    isDragging = true;
    knob.style.transition = 'none';
    knob.style.cursor = 'grabbing';
    knob.style.boxShadow = '0 0 20px rgba(245,194,231,0.9)';
});

document.addEventListener('mousemove', e => {
    if (!isDragging) return;
    const rect = gate.getBoundingClientRect();
    let xPct = ((e.clientX - rect.left) / rect.width)  * 100;
    let yPct = ((e.clientY - rect.top)  / rect.height) * 100;
    xPct = Math.max(5, Math.min(95, xPct));
    yPct = Math.max(5, Math.min(95, yPct));

    knob.style.left = xPct + '%';
    knob.style.top  = yPct + '%';

    const dx = xPct-50, dy = yPct-50;
    stick.style.transition = 'none';
    stick.style.height    = Math.sqrt(dx*dx+dy*dy) + '%';
    stick.style.transform = `rotate(${Math.atan2(dy,dx)*180/Math.PI-90}deg)`;

    // Highlight nearest gear as preview
    document.querySelectorAll('.gear-label').forEach(el => el.classList.remove('active'));
    const nearest = findNearest(xPct, yPct);
    if (nearest.dist < 20) {
        const lbl = document.querySelector(`.g-${nearest.model}`);
        if (lbl) lbl.classList.add('active');
    }
});

document.addEventListener('mouseup', e => {
    if (!isDragging) return;
    isDragging = false;
    knob.style.cursor = 'grab';
    knob.style.boxShadow = '';

    const rect = gate.getBoundingClientRect();
    const xPct = ((e.clientX - rect.left) / rect.width)  * 100;
    const yPct = ((e.clientY - rect.top)  / rect.height) * 100;
    const nearest = findNearest(xPct, yPct);
    snapToGear(nearest.dist < 20 ? nearest.model : 'neutral');
});

// ── Status polling ────────────────────────────────────────────────────────────
function fetchStatus() {
    fetch(`${API_BASE}/status`)
        .then(r => r.json())
        .then(data => {
            statusBadge.className = 'status-badge';
            statusBadge.innerText = 'Online';
            retryToggle.checked = data.retryActive;

            if (data.rateLimited) {
                statusBadge.className = 'status-badge offline';
                statusBadge.innerText = 'Rate Limit';
                safetyStatus.innerText = `Blocked! Resume in ${data.secondsRemaining}s`;
                safetyStatus.style.color = '#f38ba8';
            } else {
                safetyStatus.innerText = data.retryActive ? 'Active (Monitoring)' : 'Safety Net Disabled';
                safetyStatus.style.color = data.retryActive ? '#a6e3a1' : '#7f849c';
            }
        })
        .catch(() => {
            statusBadge.className = 'status-badge offline';
            statusBadge.innerText = 'Offline';
            safetyStatus.innerText = 'Start claude-retry.ps1';
            safetyStatus.style.color = '#7f849c';
        });
}

retryToggle.addEventListener('change', e => {
    fetch(`${API_BASE}/retry?active=${e.target.checked}`, { method: 'POST' }).catch(console.error);
});

setInterval(fetchStatus, 1500);
fetchStatus();

// Start knob in neutral
positionKnob(50, 50, false);
