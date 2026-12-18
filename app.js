// 銅鑼タイマー Webデモ
// iotdora (https://github.com/skmt0331/iotdora) を基にした、ブラウザ完結のデモです。
// NAS / MQTT / ESP32 には接続しません。
const minutesSelect = document.getElementById("minutes");
const secondsSelect = document.getElementById("seconds");
const startButton = document.getElementById("startButton");
const cancelButton = document.getElementById("cancelButton");
const remainingDisplay = document.getElementById("remaining");
const statusDisplay = document.getElementById("status");
const holder = document.getElementById("holder");
const gongButton = document.getElementById("gong");

let timerId = null;
let endAt = 0;
let audioContext = null;

function buildSelects() {
  for (let i = 0; i <= 60; i++) {
    const o = document.createElement("option");
    o.value = i; o.textContent = i;
    minutesSelect.appendChild(o);
  }
  for (let i = 0; i < 60; i++) {
    const o = document.createElement("option");
    o.value = i; o.textContent = String(i).padStart(2, "0");
    secondsSelect.appendChild(o);
  }
  minutesSelect.value = 5;
  secondsSelect.value = 0;
}

function formatTime(totalSeconds) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
}

function setRunning(running) {
  startButton.disabled = running;
  cancelButton.disabled = !running;
  minutesSelect.disabled = running;
  secondsSelect.disabled = running;
}

function tick() {
  const remainMs = endAt - Date.now();
  if (remainMs <= 0) {
    stopTimer();
    remainingDisplay.textContent = "00:00";
    statusDisplay.textContent = "時間です";
    ring();
    return;
  }
  remainingDisplay.textContent = formatTime(Math.ceil(remainMs / 1000));
}

function startTimer() {
  const total = Number(minutesSelect.value) * 60 + Number(secondsSelect.value);
  if (total <= 0) {
    statusDisplay.textContent = "時間を設定してください";
    return;
  }
  unlockSound();
  endAt = Date.now() + total * 1000;
  setRunning(true);
  statusDisplay.textContent = "タイマー動作中";
  tick();
  timerId = setInterval(tick, 200);
}

function stopTimer() {
  if (timerId !== null) clearInterval(timerId);
  timerId = null;
  setRunning(false);
}

function cancelTimer() {
  stopTimer();
  remainingDisplay.textContent = "00:00";
  statusDisplay.textContent = "取消しました";
}

function unlockSound() {
  if (!audioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioContext.state === "suspended") audioContext.resume();
}

function playGong() {
  unlockSound();
  const ctx = audioContext;
  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.9, now);
  master.gain.exponentialRampToValueAtTime(0.001, now + 4);
  master.connect(ctx.destination);
  // 銅鑼らしい非整数倍音を重ねる
  const partials = [
    [98, 1.0], [147, 0.7], [196, 0.55], [262, 0.4],
    [349, 0.3], [440, 0.22], [587, 0.15], [784, 0.1]
  ];
  for (const [freq, amp] of partials) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq * 1.01, now);
    osc.frequency.exponentialRampToValueAtTime(freq, now + 0.4);
    gain.gain.setValueAtTime(amp, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 3.5);
    osc.connect(gain).connect(master);
    osc.start(now);
    osc.stop(now + 4);
  }
  // 打撃のノイズ
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 0.15, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.25, now);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
  noise.connect(noiseGain).connect(master);
  noise.start(now);
}

function ring() {
  playGong();
  holder.classList.remove("ringing");
  void holder.offsetWidth;
  holder.classList.add("ringing");
  if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
}

startButton.addEventListener("click", startTimer);
cancelButton.addEventListener("click", cancelTimer);
gongButton.addEventListener("click", ring);
document.querySelectorAll(".presets button").forEach((button) => {
  button.addEventListener("click", () => {
    const total = Number(button.dataset.seconds);
    minutesSelect.value = Math.floor(total / 60);
    secondsSelect.value = total % 60;
    remainingDisplay.textContent = formatTime(total);
    statusDisplay.textContent = "待機中";
  });
});

buildSelects();
remainingDisplay.textContent = formatTime(300);
