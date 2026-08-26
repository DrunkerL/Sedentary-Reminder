let total = 5 * 60;
let left = total;

const $ = (id) => document.getElementById(id);
const capsule = $('capsule');

function fmt(seconds) {
  const m = String(Math.floor(seconds / 60)).padStart(2, '0');
  const s = String(seconds % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function beep() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 880;
    gain.gain.value = 0.3;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    let count = 0;
    const iv = setInterval(() => {
      count++;
      if (count >= 6) {
        clearInterval(iv);
        osc.stop();
        ctx.close();
      }
    }, 350);
  } catch (e) {}
}

async function init() {
  const data = await window.api.getRemind();
  if (data) {
    total = data.duration;
    left = total;
    if (data.soundOn) beep();
  }
  requestAnimationFrame(() => capsule.classList.add('enter'));
  $('countdown').textContent = fmt(left);
}

const iv = setInterval(() => {
  left--;
  if (left <= 0) {
    clearInterval(iv);
    capsule.classList.add('leaving');
    setTimeout(() => window.api.gotUp(), 300);
  } else {
    $('countdown').textContent = fmt(left);
  }
}, 1000);

function leaveAnd(action) {
  clearInterval(iv);
  capsule.classList.add('leaving');
  setTimeout(() => action(), 280);
}

$('gotUpBtn').addEventListener('click', () => leaveAnd(() => window.api.gotUp()));
$('snoozeBtn').addEventListener('click', () => leaveAnd(() => window.api.snooze()));

init();