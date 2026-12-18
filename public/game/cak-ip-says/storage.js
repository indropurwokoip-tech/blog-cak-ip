// Penyimpanan lokal Cak IP Says.
const KEY = 'cakip_says_v1';

export function emptyStats() {
  return { played: 0, wins: 0, streak: 0, maxStreak: 0, lastDate: null, dist: [0, 0, 0, 0, 0, 0] };
}

export function defaultState() {
  return { daily: null, stats: emptyStats() };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (!parsed || typeof parsed !== 'object') return defaultState();
    const stats = { ...emptyStats(), ...(parsed.stats || {}) };
    if (!Array.isArray(stats.dist)) stats.dist = [0, 0, 0, 0, 0, 0];
    return {
      daily: parsed.daily && typeof parsed.daily === 'object' ? parsed.daily : null,
      stats,
    };
  } catch {
    return defaultState();
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Penyimpanan penuh / mode privat: permainan tetap jalan tanpa riwayat.
  }
}
