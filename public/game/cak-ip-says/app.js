// Cak IP Says — antarmuka permainan.
import { ANSWERS, isValidWord } from './words.js';
import {
  WORD_LENGTH, MAX_GUESSES, evaluateGuess, pickDailyWord, pickPracticeWord,
  todayISO, formatDateID, buildShareText, applyResultToStats,
} from './game-core.js';
import { loadState, saveState } from './storage.js';

const SHARE_URL = 'https://indropurwokoip-tech.github.io/blog-cak-ip/game/cak-ip-says/';
const THEME_KEY = 'theme'; // sama dengan tema blog agar menyatu
const KEY_ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

const state = loadState();
let mode = 'daily';
let answer = '';
let practiceGuesses = [];
let practiceStatus = 'playing';
let current = '';
let revealedCount = 0;
let locked = false;
let hintUsed = false;
let hintPos = null;

const el = {
  board: document.getElementById('board'),
  keyboard: document.getElementById('keyboard'),
  message: document.getElementById('message'),
  cakLine: document.getElementById('cakLine'),
  hintBtn: document.getElementById('hintBtn'),
  hintText: document.getElementById('hintText'),
  modeBadge: document.getElementById('modeBadge'),
  practiceBtn: document.getElementById('practiceBtn'),
  helpBtn: document.getElementById('helpBtn'),
  statsBtn: document.getElementById('statsBtn'),
  themeBtn: document.getElementById('themeBtn'),
  modal: document.getElementById('modal'),
  modalBody: document.getElementById('modalBody'),
  toast: document.getElementById('toast'),
};

/* ---------- Utilitas tampilan ---------- */
function toast(text) {
  el.toast.textContent = text;
  el.toast.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.toast.classList.remove('show'), 2400);
}

function say(text) {
  if (el.cakLine) el.cakLine.textContent = `“${text}”`;
}

function setMessage(text) {
  el.message.textContent = text;
}

function todayDaily() {
  const today = todayISO();
  if (!state.daily || state.daily.date !== today) {
    state.daily = { date: today, guesses: [], status: 'playing', hintUsed: false, hintPos: null };
    saveState(state);
  }
  return state.daily;
}

function guessesNow() {
  return mode === 'daily' ? todayDaily().guesses : practiceGuesses;
}

function statusNow() {
  return mode === 'daily' ? todayDaily().status : practiceStatus;
}

function evaluationsNow() {
  return guessesNow().map((g) => evaluateGuess(g, answer));
}

/* ---------- Papan ---------- */
function buildBoard() {
  el.board.innerHTML = '';
  for (let r = 0; r < MAX_GUESSES; r++) {
    const row = document.createElement('div');
    row.className = 'board-row';
    row.setAttribute('role', 'row');
    for (let c = 0; c < WORD_LENGTH; c++) {
      const tile = document.createElement('div');
      tile.className = 'tile';
      tile.setAttribute('role', 'gridcell');
      row.appendChild(tile);
    }
    el.board.appendChild(row);
  }
}

function paintBoard() {
  const guesses = guessesNow();
  const evals = evaluationsNow();
  const status = statusNow();
  const rows = [...el.board.children];

  rows.forEach((row, r) => {
    const tiles = [...row.children];
    const guess = guesses[r] || '';
    const evalRow = evals[r];
    const isCurrent = r === guesses.length && status === 'playing';
    const showColors = r < revealedCount;
    row.classList.toggle('is-current', isCurrent);

    tiles.forEach((tile, c) => {
      let letter = '';
      let tileState = '';
      if (guess) {
        letter = guess[c] || '';
        if (showColors && evalRow) tileState = evalRow[c];
      } else if (isCurrent) {
        letter = current[c] || '';
        tileState = letter ? 'filled' : '';
      }
      tile.textContent = letter;
      tile.className = 'tile' + (tileState ? ` ${tileState}` : '');
      if (tileState && showColors && tileState !== 'filled') {
        tile.setAttribute('aria-label', `${letter}: ${tileState === 'correct' ? 'benar posisi' : tileState === 'present' ? 'ada di kata lain' : 'tidak ada'}`);
      } else {
        tile.setAttribute('aria-label', letter || 'kosong');
      }
    });
  });
}

/* ---------- Keyboard ---------- */
function buildKeyboard() {
  el.keyboard.innerHTML = '';
  const keyState = {};
  const evals = evaluationsNow();
  const guesses = guessesNow();
  guesses.forEach((guess, r) => {
    if (r >= revealedCount) return;
    guess.split('').forEach((ch, i) => {
      const s = evals[r]?.[i];
      if (!s) return;
      const rank = { absent: 1, present: 2, correct: 3 };
      if (!keyState[ch] || rank[s] > rank[keyState[ch]]) keyState[ch] = s;
    });
  });

  KEY_ROWS.forEach((rowKeys, rowIndex) => {
    const row = document.createElement('div');
    row.className = 'kb-row';
    if (rowIndex === 2) row.appendChild(makeKey('ENTER', 'Enter', 'wide'));
    for (const ch of rowKeys) row.appendChild(makeKey(ch, ch, keyState[ch] || ''));
    if (rowIndex === 2) row.appendChild(makeKey('BACKSPACE', '⌫', 'wide'));
    el.keyboard.appendChild(row);
  });
}

function makeKey(value, label, extra) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `key${extra ? ' ' + extra : ''}`;
  btn.textContent = label;
  btn.dataset.key = value;
  btn.setAttribute('aria-label', value === 'BACKSPACE' ? 'Hapus huruf' : value === 'ENTER' ? 'Kirim tebakan' : `Huruf ${value}`);
  return btn;
}

/* ---------- Petunjuk ---------- */
function refreshHint() {
  const guesses = guessesNow();
  const status = statusNow();
  const available = status === 'playing' && !hintUsed && guesses.length >= 3;
  el.hintBtn.disabled = !available;
  el.hintBtn.classList.toggle('is-ready', available);
  el.hintBtn.textContent = hintUsed ? '💡 Petunjuk dipakai' : '💡 Minta petunjuk';
  if (hintUsed && hintPos != null) {
    el.hintText.textContent = `Huruf ke-${hintPos + 1}: ${answer[hintPos]}`;
    el.hintText.hidden = false;
  } else {
    el.hintText.hidden = true;
  }
}

function useHint() {
  if (hintUsed || guessesNow().length < 3 || statusNow() !== 'playing') return;
  const evals = evaluationsNow();
  const known = new Set();
  evals.forEach((row) => row.forEach((s, i) => { if (s === 'correct') known.add(i); }));
  const options = [...Array(WORD_LENGTH).keys()].filter((i) => !known.has(i));
  hintPos = (options.length ? options : [...Array(WORD_LENGTH).keys()])[0];
  hintUsed = true;
  if (mode === 'daily') {
    const d = todayDaily();
    d.hintUsed = true;
    d.hintPos = hintPos;
    saveState(state);
  }
  refreshHint();
  say(`Cak IP Says: huruf ke-${hintPos + 1} itu ${answer[hintPos]}. Jangan bilang siapa-siapa.`);
  toast('Petunjuk dibuka.');
}

/* ---------- Modal ---------- */
function openModal(html) {
  el.modalBody.innerHTML = html;
  el.modal.hidden = false;
  el.modal.querySelector('[data-close]')?.focus();
}

function closeModal() {
  el.modal.hidden = true;
  el.modalBody.innerHTML = '';
}

el.modal.addEventListener('click', (e) => {
  if (e.target === el.modal || e.target.closest('[data-close]')) closeModal();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !el.modal.hidden) closeModal();
});

function statsHtml() {
  const s = state.stats;
  const winRate = s.played ? Math.round((s.wins / s.played) * 100) : 0;
  const maxDist = Math.max(1, ...s.dist);
  const bars = s.dist.map((n, i) => `
    <div class="dist-row">
      <span class="dist-num">${i + 1}</span>
      <span class="dist-bar"><i style="width:${Math.round((n / maxDist) * 100)}%"></i></span>
      <span class="dist-count">${n}</span>
    </div>`).join('');
  return `
    <h2 id="modalTitle">Statistik Cak IP</h2>
    <div class="stats-grid">
      <div><strong>${s.played}</strong><span>Main</span></div>
      <div><strong>${winRate}%</strong><span>Menang</span></div>
      <div><strong>${s.streak}</strong><span>Streak</span></div>
      <div><strong>${s.maxStreak}</strong><span>Terbaik</span></div>
    </div>
    <p class="modal-sub">Sebaran jumlah tebakan</p>
    <div class="dist">${bars}</div>
    <div class="modal-actions">
      <button type="button" class="btn btn-primary" data-close>Tutup</button>
    </div>`;
}

function helpHtml() {
  return `
    <h2 id="modalTitle">Cara main Cak IP Says</h2>
    <p class="modal-sub">Tebak kata lima huruf dalam enam kesempatan. Setiap tebakan harus kata yang dikenal Cak IP.</p>
    <ul class="help-list">
      <li><span class="mini-tile correct">A</span> Huruf benar, posisi benar.</li>
      <li><span class="mini-tile present">B</span> Huruf ada di kata, tapi posisi salah.</li>
      <li><span class="mini-tile absent">C</span> Huruf tidak ada di kata.</li>
    </ul>
    <p class="modal-sub">Setelah tiga tebakan, kamu boleh minta satu petunjuk. Kata baru tersedia setiap hari; mode latihan bisa dimainkan kapan saja.</p>
    <div class="modal-actions">
      <button type="button" class="btn btn-primary" data-close>Mengerti</button>
    </div>`;
}

function resultHtml({ won }) {
  const guesses = guessesNow();
  const status = statusNow();
  const evals = evaluationsNow();
  const shareText = buildShareText({
    date: mode === 'daily' ? todayDaily().date : todayISO(),
    evaluations: evals,
    status,
    url: SHARE_URL,
    practice: mode === 'practice',
  });
  const s = state.stats;
  return `
    <p class="result-kicker">${won ? 'Cak IP Says: mantap!' : 'Cak IP Says: belum rezeki'}</p>
    <h2 id="modalTitle">${won ? `Berhasil dalam ${guesses.length} tebakan` : `Jawabannya: ${answer}`}</h2>
    <p class="modal-sub">${won ? 'Kata hari ini berhasil kamu pecahkan.' : 'Tidak apa-apa. Besok Cak IP siapkan kata baru.'}</p>
    <div class="stats-grid compact">
      <div><strong>${s.streak}</strong><span>Streak</span></div>
      <div><strong>${s.played}</strong><span>Main</span></div>
      <div><strong>${s.wins}</strong><span>Menang</span></div>
    </div>
    <div class="share-preview">${evals.map((row) => `<div>${row.map((x) => (x === 'correct' ? '🟩' : x === 'present' ? '🟨' : '⬛')).join('')}</div>`).join('')}</div>
    <div class="modal-actions">
      <button type="button" class="btn btn-primary" data-share>Bagikan hasil</button>
      <button type="button" class="btn btn-soft" data-practice>Main latihan</button>
      <button type="button" class="btn btn-ghost" data-close>Tutup</button>
    </div>`;
}

function attachResultHandlers() {
  el.modalBody.querySelector('[data-share]')?.addEventListener('click', () => shareResult());
  el.modalBody.querySelector('[data-practice]')?.addEventListener('click', () => {
    closeModal();
    startPractice();
  });
}

async function shareResult() {
  const evals = evaluationsNow();
  const text = buildShareText({
    date: mode === 'daily' ? todayDaily().date : todayISO(),
    evaluations: evals,
    status: statusNow(),
    url: SHARE_URL,
    practice: mode === 'practice',
  });
  try {
    if (navigator.share) {
      await navigator.share({ title: 'Cak IP Says', text });
      return;
    }
    await navigator.clipboard.writeText(text);
    toast('Hasil disalin. Tempel di WhatsApp atau grup!');
  } catch {
    toast('Gagal membagikan otomatis. Salin manual dari kotak hasil.');
  }
}

/* ---------- Alur permainan ---------- */
function resetInput() {
  current = '';
  locked = false;
}

function startDaily() {
  mode = 'daily';
  const d = todayDaily();
  answer = pickDailyWord(ANSWERS, d.date);
  hintUsed = !!d.hintUsed;
  hintPos = typeof d.hintPos === 'number' ? d.hintPos : null;
  revealedCount = d.guesses.length;
  resetInput();
  el.modeBadge.textContent = 'Harian';
  el.practiceBtn.textContent = 'Mode Latihan';
  buildKeyboard();
  refreshHint();
  paintBoard();
  if (d.status === 'playing') {
    setMessage(d.guesses.length ? 'Lanjutkan tebakanmu.' : 'Mulai dengan kata lima huruf favoritmu.');
    say('Tebak kata lima huruf. Enam kesempatan. Cak IP percaya kamu bisa.');
  } else {
    setMessage(d.status === 'won' ? 'Selesai! Kamu menang hari ini.' : `Selesai. Jawabannya ${answer}.`);
    say(d.status === 'won' ? 'Mantap! Sampai jumpa besok, ya.' : 'Belum rezeki. Besok kita coba lagi.');
  }
}

function startPractice() {
  mode = 'practice';
  practiceGuesses = [];
  practiceStatus = 'playing';
  answer = pickPracticeWord(ANSWERS, answer);
  hintUsed = false;
  hintPos = null;
  revealedCount = 0;
  resetInput();
  el.modeBadge.textContent = 'Latihan';
  el.practiceBtn.textContent = 'Mode Harian';
  buildKeyboard();
  refreshHint();
  paintBoard();
  setMessage('Mode latihan: kata acak, tanpa mengubah statistik harian.');
  say('Latihan bebas. Cak IP tetap menilai, tapi hasilnya tidak dihitung.');
}

function submitGuess() {
  if (locked) return;
  const status = statusNow();
  if (status !== 'playing') return;
  if (current.length < WORD_LENGTH) {
    setMessage('Isi lima huruf dulu, ya.');
    shakeRow();
    return;
  }
  if (!isValidWord(current)) {
    setMessage(`“${current}” belum ada di kamus Cak IP.`);
    shakeRow();
    return;
  }
  const guesses = guessesNow();
  if (guesses.includes(current)) {
    setMessage('Kata itu sudah kamu tebak.');
    shakeRow();
    return;
  }

  const guess = current;
  guesses.push(guess);
  if (mode === 'daily') saveState(state);
  const evals = evaluateGuess(guess, answer);
  const rowIndex = guesses.length - 1;
  revealedCount = rowIndex;
  locked = true;
  current = '';
  paintBoard();

  const row = el.board.children[rowIndex];
  [...row.children].forEach((tile, i) => {
    setTimeout(() => {
      tile.classList.add('flip');
      setTimeout(() => {
        tile.className = `tile ${evals[i]}`;
        tile.setAttribute('aria-label', `${guess[i]}: ${evals[i] === 'correct' ? 'benar posisi' : evals[i] === 'present' ? 'ada di kata lain' : 'tidak ada'}`);
      }, 120);
    }, i * 150);
  });

  const totalDelay = WORD_LENGTH * 150 + 320;
  setTimeout(() => {
    revealedCount = guesses.length;
    locked = false;
    buildKeyboard();
    paintBoard();
    refreshHint();
    finishIfNeeded(guess);
  }, totalDelay);
}

function shakeRow() {
  const row = el.board.children[guessesNow().length];
  if (!row) return;
  row.classList.remove('shake');
  void row.offsetWidth;
  row.classList.add('shake');
  setTimeout(() => row.classList.remove('shake'), 420);
}

function finishIfNeeded(guess) {
  const status = statusNow();
  if (status !== 'playing') return;
  const guesses = guessesNow();
  const won = guess === answer;
  if (!won && guesses.length < MAX_GUESSES) {
    setMessage(`Tebakan ${guesses.length}/${MAX_GUESSES}. Coba lagi.`);
    if (guesses.length === 2) say('Tiga tebakan lagi. Kalau buntu, minta petunjuk Cak IP.');
    if (guesses.length === 4) say('Dua kesempatan tersisa. Fokus pada huruf kuning.');
    return;
  }

  const finalStatus = won ? 'won' : 'lost';
  if (mode === 'daily') {
    const d = todayDaily();
    d.status = finalStatus;
    state.stats = applyResultToStats(state.stats, {
      won,
      guesses: guesses.length,
      date: d.date,
    });
    saveState(state);
    setMessage(won ? `Selesai dalam ${guesses.length} tebakan!` : `Kesempatan habis. Jawabannya ${answer}.`);
    say(won ? 'Mantap! Kamu berhasil. Bagikan hasilnya biar yang lain ikut main.' : 'Belum berhasil. Besok Cak IP siapkan kata baru.');
  } else {
    practiceStatus = finalStatus;
    setMessage(won ? `Latihan selesai dalam ${guesses.length} tebakan!` : `Latihan selesai. Jawabannya ${answer}.`);
    say(won ? 'Latihan yang bagus. Sekarang coba yang harian, ya.' : 'Latihan selesai. Ulangi atau balik ke mode harian.');
  }
  refreshHint();
  paintBoard();
  setTimeout(() => {
    openModal(resultHtml({ won }));
    attachResultHandlers();
  }, 320);
}

/* ---------- Input ---------- */
function typeLetter(ch) {
  if (locked || statusNow() !== 'playing') return;
  if (current.length >= WORD_LENGTH) return;
  current += ch;
  paintBoard();
}

function backspace() {
  if (locked || statusNow() !== 'playing') return;
  current = current.slice(0, -1);
  paintBoard();
}

el.keyboard.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-key]');
  if (!btn) return;
  const key = btn.dataset.key;
  if (key === 'ENTER') submitGuess();
  else if (key === 'BACKSPACE') backspace();
  else typeLetter(key);
});

document.addEventListener('keydown', (e) => {
  if (!el.modal.hidden) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const key = e.key;
  if (key === 'Enter') { e.preventDefault(); submitGuess(); return; }
  if (key === 'Backspace') { e.preventDefault(); backspace(); return; }
  if (/^[a-zA-Z]$/.test(key)) { e.preventDefault(); typeLetter(key.toUpperCase()); }
});

/* ---------- Tema ---------- */
function applyTheme(dark) {
  document.documentElement.classList.toggle('dark', dark);
  el.themeBtn.textContent = dark ? '☀' : '☾';
  el.themeBtn.setAttribute('aria-label', dark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap');
  try { localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light'); } catch { /* abaikan */ }
}

el.themeBtn.addEventListener('click', () => {
  applyTheme(!document.documentElement.classList.contains('dark'));
});

/* ---------- Tombol header ---------- */
el.practiceBtn.addEventListener('click', () => {
  if (mode === 'practice') startDaily();
  else startPractice();
});

el.helpBtn.addEventListener('click', () => openModal(helpHtml()));

el.statsBtn.addEventListener('click', () => openModal(statsHtml()));

el.hintBtn.addEventListener('click', useHint);

/* ---------- Mulai ---------- */
buildBoard();
startDaily();

setInterval(() => {
  if (mode === 'daily' && state.daily && state.daily.date !== todayISO()) startDaily();
}, 60000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && mode === 'daily' && state.daily?.date !== todayISO()) startDaily();
});

// Untuk pengujian manual di konsol.
window.__cakIpSays = { state, get answer() { return answer; }, startPractice, startDaily };
