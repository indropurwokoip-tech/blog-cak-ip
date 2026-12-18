// Uji logika Cak IP Says. Jalankan: node scripts/test-cak-ip-says.mjs
import assert from 'node:assert/strict';
import { ANSWERS, EXTRA_GUESSES, isValidWord } from '../public/game/cak-ip-says/words.js';
import {
  WORD_LENGTH, MAX_GUESSES, evaluateGuess, dailyIndex, pickDailyWord,
  dayDiff, applyResultToStats, buildShareText,
} from '../public/game/cak-ip-says/game-core.js';

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`✔ ${name}`);
  } catch (err) {
    console.error(`✘ ${name}`);
    console.error(err.message);
    process.exitCode = 1;
  }
}

test('semua kata jawaban tepat 5 huruf kapital', () => {
  assert.ok(ANSWERS.length >= 250, `jawaban hanya ${ANSWERS.length}`);
  for (const word of ANSWERS) {
    assert.match(word, /^[A-Z]{5}$/, `kata tidak valid: ${word}`);
  }
  assert.equal(new Set(ANSWERS).size, ANSWERS.length, 'ada jawaban duplikat');
});

test('semua kata tebakan tambahan valid', () => {
  for (const word of EXTRA_GUESSES) {
    assert.match(word, /^[A-Z]{5}$/, `kata tidak valid: ${word}`);
  }
});

test('kamus menolak kata asing dan menerima kata umum', () => {
  assert.equal(isValidWord('MAKAN'), true);
  assert.equal(isValidWord('makan'), true);
  assert.equal(isValidWord('ZZZZZ'), false);
  assert.equal(isValidWord('MAKANN'), false);
});

test('evaluateGuess: semua benar', () => {
  assert.deepEqual(evaluateGuess('MAKAN', 'MAKAN'), Array(5).fill('correct'));
});

test('evaluateGuess: huruf berulang dihitung sekali', () => {
  assert.deepEqual(
    evaluateGuess('MAMAK', 'MALAM'),
    ['correct', 'correct', 'present', 'correct', 'absent'],
  );
  assert.deepEqual(
    evaluateGuess('AAAAA', 'ABADI'),
    ['correct', 'absent', 'correct', 'absent', 'absent'],
  );
});

test('evaluateGuess: kuning dan abu', () => {
  assert.deepEqual(
    evaluateGuess('BAGUS', 'BUNGA'),
    ['correct', 'present', 'present', 'present', 'absent'],
  );
});

test('kata harian deterministik dan dalam rentang', () => {
  const a = pickDailyWord(ANSWERS, '2026-12-18');
  const b = pickDailyWord(ANSWERS, '2026-12-18');
  assert.equal(a, b);
  const idx = dailyIndex('2026-12-18', ANSWERS.length);
  assert.ok(idx >= 0 && idx < ANSWERS.length);
  assert.notEqual(pickDailyWord(ANSWERS, '2026-12-19'), a);
});

test('dayDiff menghitung selisih hari', () => {
  assert.equal(dayDiff('2026-12-18', '2026-12-19'), 1);
  assert.equal(dayDiff('2026-12-31', '2027-01-01'), 1);
  assert.equal(dayDiff('2026-12-18', '2026-12-21'), 3);
});

test('statistik: streak, rekor, dan sekali per hari', () => {
  let s = { played: 0, wins: 0, streak: 0, maxStreak: 0, lastDate: null, dist: [0, 0, 0, 0, 0, 0] };
  s = applyResultToStats(s, { won: true, guesses: 3, date: '2026-12-18' });
  assert.equal(s.streak, 1);
  assert.equal(s.dist[2], 1);
  s = applyResultToStats(s, { won: true, guesses: 4, date: '2026-12-19' });
  assert.equal(s.streak, 2);
  assert.equal(s.maxStreak, 2);
  const before = JSON.stringify(s);
  s = applyResultToStats(s, { won: true, guesses: 1, date: '2026-12-19' });
  assert.equal(JSON.stringify(s), before, 'hari yang sama tidak dihitung dua kali');
  s = applyResultToStats(s, { won: true, guesses: 5, date: '2026-12-22' });
  assert.equal(s.streak, 1, 'streak putus setelah bolong sehari');
  s = applyResultToStats(s, { won: false, guesses: 6, date: '2026-12-23' });
  assert.equal(s.streak, 0);
  assert.equal(s.played, 4);
  assert.equal(s.wins, 3);
});

test('teks bagikan memuat grid dan tautan', () => {
  const text = buildShareText({
    date: '2026-12-18',
    evaluations: [
      ['correct', 'absent', 'present', 'absent', 'absent'],
      Array(5).fill('correct'),
    ],
    status: 'won',
    url: 'https://example.com/game',
  });
  assert.match(text, /Cak IP Says 18\/12\/2026/);
  assert.match(text, /2\/6/);
  assert.match(text, /🟩⬛🟨⬛⬛/);
  assert.match(text, /https:\/\/example.com\/game/);
});

test('konstanta permainan', () => {
  assert.equal(WORD_LENGTH, 5);
  assert.equal(MAX_GUESSES, 6);
});

console.log(`\n${passed} uji lulus.`);
