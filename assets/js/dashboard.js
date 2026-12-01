/* dashboard.js — Tracking privé avec localStorage (compatible GitHub Pages)
   Raccourci : Shift + S
   Hash SHA-256 du code : Ahmed@2612000riahi
*/

const SECRET_HASH = '7a957a1f2d87600e950bbbc973aed5ed9c5bd3eb1013797ba66669b243fee41a';
let dashAuth = false;
let pinAttempts = 0, pinBlocked = false, pinBlockUntil = 0;

/* ── HASH SHA-256 ── */
async function hashStr(str) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

/* ══════════════════════════════════════
   STOCKAGE localStorage (GitHub Pages)
   Clés : dash_global | dash_days | dash_log
   ══════════════════════════════════════ */
function dbGet(key) {
  try { return JSON.parse(localStorage.getItem(key)) || null; } catch { return null; }
}
function dbSet(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
}

/* ── ENREGISTRER UNE VISITE (silencieux au chargement) ── */
function recordVisit() {
  try {
    const now = new Date();
    const dateKey = now.toISOString().split('T')[0];
    const ts = now.toISOString();

    // Compteur global
    const global = dbGet('dash_global') || { total: 0, lastVisit: null };
    global.total = (global.total || 0) + 1;
    global.lastVisit = ts;
    dbSet('dash_global', global);

    // Compteur du jour
    const days = dbGet('dash_days') || {};
    days[dateKey] = (days[dateKey] || 0) + 1;
    // Garder seulement les 30 derniers jours pour ne pas saturer
    const keys = Object.keys(days).sort();
    if (keys.length > 30) keys.slice(0, keys.length - 30).forEach(k => delete days[k]);
    dbSet('dash_days', days);

    // Log des 20 dernières visites
    const log = dbGet('dash_log') || [];
    log.unshift({ ts, date: dateKey });
    dbSet('dash_log', log.slice(0, 20));

  } catch {}
}

/* ── OUVRIR / FERMER ── */
function openDash() {
  document.getElementById('dash-overlay').classList.add('open');
  document.body.style.overflow = 'hidden';
  if (!dashAuth) { showPinScreen(); } else { showStatsScreen(); }
}
function closeDash() {
  document.getElementById('dash-overlay').classList.remove('open');
  document.body.style.overflow = '';
}

function showPinScreen() {
  document.getElementById('pin-screen').style.display = 'block';
  document.getElementById('stats-screen').style.display = 'none';
  document.getElementById('pin-error').style.display = 'none';
  document.getElementById('pin-input').value = '';
  setTimeout(() => document.getElementById('pin-input').focus(), 150);
}

/* ── VÉRIFICATION CODE + BLOCAGE 3 TENTATIVES ── */
async function checkPin() {
  if (pinBlocked) {
    const rem = Math.ceil((pinBlockUntil - Date.now()) / 1000);
    showPinError(`⏳ Trop de tentatives. Réessaie dans ${rem}s.`);
    return;
  }
  const v = document.getElementById('pin-input').value;
  const h = await hashStr(v);
  if (h === SECRET_HASH) {
    dashAuth = true; pinAttempts = 0;
    document.getElementById('pin-screen').style.display = 'none';
    document.getElementById('stats-screen').style.display = 'block';
    showStatsScreen();
  } else {
    pinAttempts++;
    const rem = 3 - pinAttempts;
    const inp = document.getElementById('pin-input');
    inp.classList.add('error'); inp.value = '';
    if (rem > 0) {
      showPinError(`❌ Code incorrect. ${rem} tentative${rem > 1 ? 's' : ''} restante${rem > 1 ? 's' : ''}.`);
    } else {
      pinBlocked = true; pinBlockUntil = Date.now() + 300000;
      showPinError('🔒 Accès bloqué pendant 5 minutes.');
      setTimeout(() => { pinBlocked = false; pinAttempts = 0; showPinError(''); }, 300000);
    }
    setTimeout(() => { inp.classList.remove('error'); inp.focus(); }, 1000);
  }
}
function showPinError(msg) {
  const el = document.getElementById('pin-error');
  el.textContent = msg; el.style.display = msg ? 'block' : 'none';
}
function showStatsScreen() { loadDashStats(); }

/* ── CHARGER ET AFFICHER LES STATS ── */
function loadDashStats() {
  try {
    // Global
    const global = dbGet('dash_global') || { total: 0, lastVisit: null };
    document.getElementById('ds-total').textContent = global.total || 0;
    if (global.lastVisit) {
      const diff = Math.floor((Date.now() - new Date(global.lastVisit).getTime()) / 60000);
      let lbl = diff < 1 ? 'À l\'instant' : diff < 60 ? diff + 'min' : diff < 1440 ? Math.floor(diff / 60) + 'h' : Math.floor(diff / 1440) + 'j';
      document.getElementById('ds-last').textContent = lbl;
    } else {
      document.getElementById('ds-last').textContent = '—';
    }

    // 7 derniers jours
    const days = dbGet('dash_days') || {};
    const today = new Date();
    const jours = ['dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam'];
    const days7 = []; let weekTotal = 0, todayCount = 0;

    for (let i = 6; i >= 0; i--) {
      const d = new Date(today); d.setDate(d.getDate() - i);
      const key = d.toISOString().split('T')[0];
      const lbl = i === 0 ? 'auj.' : jours[d.getDay()];
      const cnt = days[key] || 0;
      days7.push({ label: lbl, count: cnt, isToday: i === 0 });
      weekTotal += cnt; if (i === 0) todayCount = cnt;
    }
    document.getElementById('ds-today').textContent = todayCount;
    document.getElementById('ds-week').textContent = weekTotal;

    // Graphe barres
    const maxV = Math.max(...days7.map(d => d.count), 1);
    const chartEl = document.getElementById('ds-chart'); chartEl.innerHTML = '';
    days7.forEach(d => {
      const h = Math.max((d.count / maxV) * 100, 3);
      const w = document.createElement('div'); w.className = 'bar-wrap';
      w.innerHTML = `<div class="bar-val">${d.count || ''}</div><div class="bar${d.isToday ? ' today' : ''}" style="height:${h}%"></div><div class="bar-day">${d.label}</div>`;
      chartEl.appendChild(w);
    });

    // Log visites
    const log = dbGet('dash_log') || [];
    const logEl = document.getElementById('ds-log'); logEl.innerHTML = '';
    const todayKey = today.toISOString().split('T')[0];
    if (!log.length) {
      logEl.innerHTML = '<p style="color:var(--muted);font-size:0.82rem;text-align:center;padding:1rem">Aucune visite enregistrée.</p>';
    } else {
      log.slice(0, 8).forEach((v, i) => {
        const d = new Date(v.ts);
        const ds = d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
        const ts = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
        const isT = v.date === todayKey;
        const el = document.createElement('div'); el.className = 'visit-item';
        el.innerHTML = `<span style="color:var(--text)">#${i + 1} — Visiteur</span><span class="visit-time">${ds} à ${ts}</span><span class="visit-tag${isT ? ' today' : ''}">${isT ? 'auj.' : 'passé'}</span>`;
        logEl.appendChild(el);
      });
    }
  } catch (e) { showToast('Erreur de chargement'); }
}

/* ── RESET ── */
async function dashReset() {
  if (!confirm('⚠️ Effacer TOUTES les données de visites ? Action irréversible.')) return;
  try {
    localStorage.removeItem('dash_global');
    localStorage.removeItem('dash_days');
    localStorage.removeItem('dash_log');
    showToast('✅ Données réinitialisées');
    loadDashStats();
  } catch { showToast('Erreur lors de la réinitialisation'); }
}
function dashLogout() { dashAuth = false; showPinScreen(); }

/* ── TOAST ── */
function showToast(msg, ms = 2500) {
  const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), ms);
}

/* ── RACCOURCI Shift+S ── */
document.addEventListener('keydown', e => {
  if (e.shiftKey && (e.key === 'S' || e.key === 's')) {
    e.preventDefault();
    document.getElementById('dash-overlay').classList.contains('open') ? closeDash() : openDash();
  }
  if (e.key === 'Escape') closeDash();
});
document.getElementById('dash-overlay').addEventListener('click', e => {
  if (e.target === document.getElementById('dash-overlay')) closeDash();
});

/* ── DÉMARRAGE : enregistrer la visite ── */
recordVisit();
