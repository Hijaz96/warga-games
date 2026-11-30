// Testing Game: a starter for a new game. Tap as many times as you can in 10 seconds.
// Wires the shared kit (AppsWarga bridge, ‹ back to Arked); no leaderboard yet.
import { initAppsWarga, closeMiniApp, notifyAppReady } from '../../shared/appswarga.js';
import { initFromArked, backToArked } from '../../shared/arked-link.js';

const ROUND_MS = 10_000;
const BEST_KEY = 'tg.best';
const $ = (sel) => document.querySelector(sel);

const readBest = () => {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
};
const saveBest = (n) => {
  try {
    localStorage.setItem(BEST_KEY, String(n));
  } catch {
    /* storage unavailable */
  }
};

let taps = 0;
let endsAt = 0;
let timer = 0;

function render(msLeft) {
  $('#tg-time').textContent = (Math.max(0, msLeft) / 1000).toFixed(1);
  $('#tg-taps').textContent = String(taps);
  $('#tg-best').textContent = String(readBest());
}

function finish() {
  clearInterval(timer);
  timer = 0;
  if (taps > readBest()) saveBest(taps);
  render(0);
  const btn = $('#tg-btn');
  btn.disabled = true; // a short pause so a last tap doesn't start a new round
  setTimeout(() => {
    btn.disabled = false;
    btn.textContent = 'Main Lagi';
  }, 800);
}

function onTap() {
  if (!timer) {
    taps = 0;
    endsAt = performance.now() + ROUND_MS;
    timer = setInterval(() => {
      const left = endsAt - performance.now();
      if (left <= 0) finish();
      else render(left);
    }, 100);
    $('#tg-btn').textContent = 'Ketik!';
  } else {
    taps += 1;
  }
  render(endsAt - performance.now());
}

initFromArked();
initAppsWarga();
$('#btn-close-app').addEventListener('click', closeMiniApp);
$('#btn-hub').addEventListener('click', backToArked);
$('#tg-btn').addEventListener('click', onTap);
render(ROUND_MS);
requestAnimationFrame(() => notifyAppReady());
