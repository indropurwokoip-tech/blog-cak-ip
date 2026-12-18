// Logika murni Cak IP Says (tanpa DOM) agar mudah diuji.
export const WORD_LENGTH = 5;
export const MAX_GUESSES = 6;
export const EPOCH = Date.UTC(2026, 0, 1); // 1 Januari 2026

export function evaluateGuess(guess, answer) {
  const g = String(guess || '').toUpperCase().split('');
  const a = String(answer || '').toUpperCase().split('');
  const result = Array(WORD_LENGTH).fill('absent');
  if (g.length !== WORD_LENGTH || a.length !== WORD_LENGTH) return result;

  const remaining = {};
  for (let i = 0; i < WORD_LENGTH; i++) {
    if (g[i] === a[i]) result[i] = 'correct';
    else remaining[a[i]] = (remaining[a[i]] || 0) + 1;
  }
  for (let i = 0; i < WORD_LENGTH; i++) {
    if (result[i] === 'correct') continue;
    const ch = g[i];
    if (remaining[ch] > 0) {
      result[i] = 'present';
      remaining[ch] -= 1;
    }
  }
  return result;
}

export function dayNumber(dateStr) {
  const [y, m, d] = String(dateStr).split('-').map(Number);
  const utc = Date.UTC(y, (m || 1) - 1, d || 1);
  return Math.floor((utc - EPOCH) / 86400000);
}

export function dailyIndex(dateStr, total) {
  if (!total) return 0;
  const n = dayNumber(dateStr);
  return ((n % total) + total) % total;
}

export function pickDailyWord(words, dateStr) {
  return words[dailyIndex(dateStr, words.length)];
}

export function pickPracticeWord(words, exclude) {
  if (!words.length) return '';
  const pool = words.filter((w) => w !== exclude);
  const list = pool.length ? pool : words;
  return list[Math.floor(Math.random() * list.length)];
}

export function dayDiff(fromStr, toStr) {
  return dayNumber(toStr) - dayNumber(fromStr);
}

export function todayISO(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateID(dateStr) {
  const [y, m, d] = String(dateStr).split('-');
  return `${d}/${m}/${y}`;
}

export const STATE_EMOJI = { correct: '🟩', present: '🟨', absent: '⬛' };

export function shareGrid(evaluations) {
  return evaluations
    .map((row) => row.map((state) => STATE_EMOJI[state] || '⬛').join(''))
    .join('\n');
}

export function buildShareText({ date, evaluations, status, url, practice = false }) {
  const score = status === 'won' ? `${evaluations.length}/${MAX_GUESSES}` : `X/${MAX_GUESSES}`;
  const title = practice ? 'Cak IP Says (latihan)' : `Cak IP Says ${formatDateID(date)}`;
  return `${title}\n${score}\n\n${shareGrid(evaluations)}\n\n${url}`;
}

export function applyResultToStats(stats, { won, guesses, date }) {
  const next = {
    played: stats.played || 0,
    wins: stats.wins || 0,
    streak: stats.streak || 0,
    maxStreak: stats.maxStreak || 0,
    lastDate: stats.lastDate || null,
    dist: Array.isArray(stats.dist) ? [...stats.dist] : [0, 0, 0, 0, 0, 0],
  };
  while (next.dist.length < MAX_GUESSES) next.dist.push(0);

  // Satu hari hanya dihitung sekali.
  if (next.lastDate === date) return next;

  next.played += 1;
  if (won) {
    next.wins += 1;
    next.streak = next.lastDate && dayDiff(next.lastDate, date) === 1 ? next.streak + 1 : 1;
    next.maxStreak = Math.max(next.maxStreak, next.streak);
    next.dist[Math.min(guesses, MAX_GUESSES) - 1] += 1;
  } else {
    next.streak = 0;
  }
  next.lastDate = date;
  return next;
}
