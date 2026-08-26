const state = {
  interval: 60,
  remindDuration: 5,
  enabled: true,
  autoLaunch: false,
  soundOn: true,
  isPaused: false,
  secondsLeft: 0
};

const $ = (id) => document.getElementById(id);

function fmt(seconds) {
  const m = String(Math.floor(seconds / 60)).padStart(2, '0');
  const s = String(seconds % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function fillFromState(s) {
  Object.assign(state, s);
  if (!isNaN(s.interval)) $('interval').value = s.interval;
  $('remindDuration').value = s.remindDuration;
  $('soundOn').checked = !!s.soundOn;
  $('autoLaunch').checked = !!s.autoLaunch;
  updateStatus();
}

function updateStatus() {
  const pauseBtn = $('pauseBtn');
  const nextTime = $('nextTime');
  const enabledText = $('enabledText');

  if (state.enabled && !state.isPaused) {
    pauseBtn.textContent = '暂停提醒';
    pauseBtn.disabled = false;
    nextTime.textContent = fmt(state.secondsLeft);
    enabledText.textContent = '开启';
  } else if (state.isPaused) {
    pauseBtn.textContent = '恢复提醒';
    pauseBtn.disabled = false;
    nextTime.textContent = '已暂停';
    enabledText.textContent = '已暂停';
  } else {
    pauseBtn.textContent = '开启提醒';
    pauseBtn.disabled = false;
    nextTime.textContent = '未开启';
    enabledText.textContent = '关闭';
  }
}

async function init() {
  const s = await window.api.getState();
  fillFromState(s);

  window.api.onStateChanged((ns) => {
    Object.assign(state, ns);
    updateStatus();
  });

  $('saveBtn').addEventListener('click', async () => {
    const tip = $('saveTip');
    const interval = Math.max(5, parseInt($('interval').value, 10) || 60);
    const remindDuration = Math.max(1, parseInt($('remindDuration').value, 10) || 5);
    const ns = await window.api.saveSettings({
      interval,
      remindDuration,
      soundOn: $('soundOn').checked,
      autoLaunch: $('autoLaunch').checked,
      enabled: state.enabled
    });
    fillFromState(ns);
    tip.textContent = '✓ 已保存';
    tip.classList.add('show');
    setTimeout(() => tip.classList.remove('show'), 2000);
  });

  $('pauseBtn').addEventListener('click', () => {
    if (!state.enabled || state.isPaused) {
      window.api.saveSettings({ ...state, enabled: true, isPaused: false });
    } else {
      window.api.saveSettings({ ...state, enabled: true, isPaused: true });
    }
  });

  $('testBtn').addEventListener('click', () => window.api.triggerReminder());
}

init();