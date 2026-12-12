// 1. 마우스 3D 패럴랙스 & 손전등 추적 (rAF 보간)
const rig = document.getElementById('creature-rig');
const reaperVisual = document.getElementById('reaper-visual');
const depthNum = document.getElementById('depth-num');

let targetMouseX = 0, targetMouseY = 0;
let currentMouseX = 0, currentMouseY = 0;
let targetScroll = 0, currentScroll = 0;

window.addEventListener('mousemove', (e) => {
  targetMouseX = (e.clientX / window.innerWidth) * 2 - 1;  // -1 ~ 1
  targetMouseY = (e.clientY / window.innerHeight) * 2 - 1; // -1 ~ 1

  document.body.style.setProperty('--mx', `${e.clientX}px`);
  document.body.style.setProperty('--my', `${e.clientY}px`);
}, { passive: true });

// 2. 스크롤에 따른 수심 변화, 배경 심해화, 리퍼 줌인 & 회전 연출
function handleScroll() {
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  targetScroll = maxScroll > 0
    ? Math.min(Math.max(window.scrollY / maxScroll, 0), 1)
    : 0;

  // 수심 업데이트 (0m -> 380m)
  depthNum.textContent = Math.round(targetScroll * 380);

  // 배경색 점점 어두운 심해로 변경
  const r = Math.round(2 * (1 - targetScroll));
  const g = Math.round(17 * (1 - targetScroll * 0.85));
  const b = Math.round(27 * (1 - targetScroll * 0.75));
  document.body.style.backgroundColor = `rgb(${r}, ${g}, ${b})`;
}

window.addEventListener('scroll', handleScroll, { passive: true });
handleScroll();

function updateCreatureTransform() {
  // 부드러운 보간(Lerp)
  currentMouseX += (targetMouseX - currentMouseX) * 0.1;
  currentMouseY += (targetMouseY - currentMouseY) * 0.1;
  currentScroll += (targetScroll - currentScroll) * 0.12;

  const isMobile = window.innerWidth <= 768;
  const scale = 1 + currentScroll * (isMobile ? 0.28 : 0.48);
  const scrollRotateY = Math.sin(currentScroll * Math.PI) * 22;
  const scrollTranslateX = Math.sin(currentScroll * Math.PI * 2) * (isMobile ? 24 : 65);

  const rotY = currentMouseX * 18 + scrollRotateY;
  const rotX = -currentMouseY * 14;

  rig.style.transform = `
    translate3d(${scrollTranslateX}px, 0, 0)
    scale(${scale})
    rotateX(${rotX}deg)
    rotateY(${rotY}deg)
  `;
}

// 3. 스크롤 시 PDA 카드 & 스탯 바 애니메이션 트리거
const observer = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
      entry.target.querySelectorAll('.stat-fill').forEach((bar) => {
        bar.style.width = bar.dataset.width;
      });
    }
  });
}, { threshold: 0.25 });

document.querySelectorAll('[data-reveal]').forEach((card) => observer.observe(card));

// 4. 포효 시뮬레이션 버튼 (화면 진동 + 리퍼 발광 + mp3 재생 / Web Audio 백업)
const roarBtn = document.getElementById('roar-trigger');
const scrollContainer = document.querySelector('.scroll-container');
const roarAudio = new Audio('./reaper_leviathan.mp3');
roarAudio.volume = 0.85;

let fallbackAudioCtx = null;

function startRoarEffect() {
  if (scrollContainer) scrollContainer.classList.add('roaring');
  if (reaperVisual) reaperVisual.classList.add('roar-lunge');
}

function stopRoarEffect() {
  if (scrollContainer) scrollContainer.classList.remove('roaring');
  if (reaperVisual) reaperVisual.classList.remove('roar-lunge');
}

roarAudio.addEventListener('ended', stopRoarEffect);
roarAudio.addEventListener('pause', stopRoarEffect);

function playFallbackRoar() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!fallbackAudioCtx) {
      fallbackAudioCtx = new AudioCtx();
    }
    if (fallbackAudioCtx.state === 'suspended') {
      fallbackAudioCtx.resume();
    }

    const now = fallbackAudioCtx.currentTime;
    const osc = fallbackAudioCtx.createOscillator();
    const gain = fallbackAudioCtx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 1.1);

    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);

    osc.connect(gain);
    gain.connect(fallbackAudioCtx.destination);
    osc.onended = stopRoarEffect;
    osc.start(now);
    osc.stop(now + 1.2);
  } catch (e) {
    stopRoarEffect();
  }
}

roarBtn.addEventListener('click', () => {
  startRoarEffect();
  roarAudio.currentTime = 0; // 연속으로 눌러도 처음부터 재생
  roarAudio.play().catch(playFallbackRoar);
});

// 5. 심해 버블 & 플랑크톤 파티클 Canvas 애니메이션 (HiDPI 대응) + 패럴랙스 루프 통합
const canvas = document.getElementById('abyss-canvas');
const ctx = canvas.getContext('2d');
const bubbles = [];
let viewW = window.innerWidth;
let viewH = window.innerHeight;

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
  canvas.style.width = `${viewW}px`;
  canvas.style.height = `${viewH}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

for (let i = 0; i < 65; i++) {
  bubbles.push({
    x: Math.random() * viewW,
    y: Math.random() * viewH,
    r: Math.random() * 2.8 + 0.8,
    speed: Math.random() * 0.9 + 0.3,
    alpha: Math.random() * 0.5 + 0.15
  });
}

function animateFrame() {
  updateCreatureTransform();

  ctx.clearRect(0, 0, viewW, viewH);
  bubbles.forEach((b) => {
    b.y -= b.speed;
    if (b.y < -10) {
      b.y = viewH + 10;
      b.x = Math.random() * viewW;
    }
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(0, 243, 255, ${b.alpha})`;
    ctx.fill();
  });
  requestAnimationFrame(animateFrame);
}
animateFrame();
