/**
 * ============================================================
 *  BELAJAR TAYAMUM INTERAKTIF — script.js
 *  Game edukasi interaktif tayamum untuk anak SD
 * ============================================================
 */

/* ============================================================
   1. STATE MANAGEMENT
   ============================================================ */
const gameState = {
  currentScene: 1,
  totalSteps: 7,       // jumlah langkah di progress bar
  completedSteps: 0,
  scene3Done: false,
  scene5Done: false,
  scene6Done: false,
  scene7Done: false,
  scene8RightDone: false,
  scene8LeftDone: false,
  audioCtx: null,
};

// Step checkpoint: scene number → step index (1-based) untuk progress bar
const SCENE_STEP_MAP = {
  1: 0, // opening — tidak counting
  2: 0, // cerita
  3: 0, // pilih tempat — sebelum step 1
  4: 1, // niat = step 1
  5: 2, // tepuk debu 1 = step 2
  6: 3, // usap wajah = step 3
  7: 4, // tepuk debu 2 = step 4
  8: 5, // usap tangan = step 5
  9: 7, // selesai
};

/* ============================================================
   2. AUDIO ENGINE  (Web Audio API — tanpa file eksternal)
   ============================================================ */

/** Inisialisasi AudioContext saat pertama kali dibutuhkan */
function getAudioCtx() {
  if (!gameState.audioCtx) {
    try {
      gameState.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      console.warn('Web Audio API tidak tersedia.');
      gameState.audioCtx = null;
    }
  }
  return gameState.audioCtx;
}

/**
 * Putar nada sederhana
 * @param {number}  freq     - Frekuensi Hz
 * @param {number}  dur      - Durasi detik
 * @param {string}  type     - OscillatorType
 * @param {number}  vol      - Volume 0-1
 * @param {number}  delay    - Delay mulai
 */
function playTone(freq, dur = 0.3, type = 'sine', vol = 0.3, delay = 0) {
  const ctx = getAudioCtx();
  if (!ctx) return;
  try {
    const osc   = ctx.createOscillator();
    const gain  = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type      = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime + delay);
    gain.gain.setValueAtTime(vol,  ctx.currentTime + delay);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + dur);
    osc.start(ctx.currentTime + delay);
    osc.stop(ctx.currentTime + delay + dur + 0.05);
  } catch (e) { /* silent */ }
}

/** Efek suara berhasil (jingle senang) */
function playSuccess() {
  playTone(523, 0.15, 'triangle', 0.3, 0.00);   // C5
  playTone(659, 0.15, 'triangle', 0.3, 0.12);   // E5
  playTone(784, 0.30, 'triangle', 0.3, 0.24);   // G5
  playTone(1047,0.40, 'triangle', 0.25,0.40);   // C6
}

/** Efek suara salah */
function playError() {
  playTone(350, 0.15, 'sawtooth', 0.25, 0.00);
  playTone(280, 0.30, 'sawtooth', 0.2,  0.15);
}

/** Efek klik/tap */
function playClick() {
  playTone(880, 0.08, 'triangle', 0.2, 0.00);
  playTone(660, 0.10, 'triangle', 0.15,0.06);
}

/** Efek debu (noise-like percussive) */
function playDust() {
  const ctx = getAudioCtx();
  if (!ctx) return;
  try {
    const bufSize = ctx.sampleRate * 0.3;
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * 0.25;
    const src   = ctx.createBufferSource();
    const gain  = ctx.createGain();
    const bq    = ctx.createBiquadFilter();
    bq.type = 'highpass';
    bq.frequency.value = 3000;
    src.buffer = buf;
    src.connect(bq);
    bq.connect(gain);
    gain.connect(ctx.destination);
    gain.gain.setValueAtTime(1, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
    src.start();
    src.stop(ctx.currentTime + 0.35);
  } catch (e) { /* silent */ }
}

/** Jingle selesai (fanfare) */
function playFinale() {
  const notes = [523,587,659,698,784,880,988,1047];
  notes.forEach((n, i) => playTone(n, 0.25, 'triangle', 0.28, i * 0.1));
}

/* ============================================================
   3. CHARACTER RENDERING (SVG inline)
   ============================================================ */

/**
 * Buat SVG karakter anak muslim laki-laki
 * @param {object} opts - { mood, pose }
 * @returns {string} HTML SVG string
 */
function buildCharacterSVG(opts = {}) {
  const mood = opts.mood || 'normal';  // 'normal' | 'happy' | 'think'
  const pose = opts.pose || 'stand';   // 'stand' | 'walk' | 'reach'

  // Warna
  const skinColor   = '#F5C8A0';
  const shirtColor  = '#1A9E5C';
  const pantColor   = '#2C5F8A';
  const kopiah      = '#2C3E50';
  const kopLine     = '#4a6278';

  // Ekspresi mulut
  let mouth = '';
  if (mood === 'happy') {
    mouth = `<path d="M 84 130 Q 90 138 96 130" stroke="#d44" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
  } else if (mood === 'think') {
    mouth = `<line x1="84" y1="130" x2="96" y2="130" stroke="#d44" stroke-width="2.5" stroke-linecap="round"/>`;
  } else {
    mouth = `<path d="M 85 128 Q 90 134 95 128" stroke="#d44" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
  }

  // Pose tangan
  let arms = '';
  if (pose === 'reach') {
    arms = `
      <!-- kiri (screen) -->
      <rect x="56" y="155" width="16" height="48" rx="8" fill="${shirtColor}"/>
      <ellipse cx="64" cy="206" rx="8" ry="9" fill="${skinColor}"/>
      <!-- kanan (screen) -->
      <rect x="108" y="155" width="16" height="48" rx="8" fill="${shirtColor}"/>
      <ellipse cx="116" cy="206" rx="8" ry="9" fill="${skinColor}"/>
    `;
  } else if (pose === 'walk') {
    arms = `
      <rect x="56" y="155" width="16" height="42" rx="8" fill="${shirtColor}" transform="rotate(-15 64 155)"/>
      <ellipse cx="60" cy="196" rx="8" ry="9" fill="${skinColor}" transform="rotate(-15 64 155)"/>
      <rect x="108" y="155" width="16" height="42" rx="8" fill="${shirtColor}" transform="rotate(10 116 155)"/>
      <ellipse cx="120" cy="195" rx="8" ry="9" fill="${skinColor}" transform="rotate(10 116 155)"/>
    `;
  } else {
    // stand normal — tangan lurus
    arms = `
      <rect x="57" y="155" width="16" height="40" rx="8" fill="${shirtColor}"/>
      <ellipse cx="65" cy="198" rx="8" ry="9" fill="${skinColor}"/>
      <rect x="107" y="155" width="16" height="40" rx="8" fill="${shirtColor}"/>
      <ellipse cx="115" cy="198" rx="8" ry="9" fill="${skinColor}"/>
    `;
  }

  // Kaki — bergerak saat walk
  let legs = '';
  if (pose === 'walk') {
    legs = `
      <rect x="75" y="218" width="20" height="48" rx="10" fill="${pantColor}" transform="rotate(-12 85 218)"/>
      <rect x="85" y="218" width="20" height="48" rx="10" fill="${pantColor}" transform="rotate(10 95 218)"/>
      <ellipse cx="70" cy="263" rx="12" ry="8" fill="#4a4a4a" transform="rotate(-12 85 218)"/>
      <ellipse cx="105" cy="265" rx="12" ry="8" fill="#4a4a4a" transform="rotate(10 95 218)"/>
    `;
  } else {
    legs = `
      <rect x="73" y="218" width="20" height="52" rx="10" fill="${pantColor}"/>
      <rect x="87" y="218" width="20" height="52" rx="10" fill="${pantColor}"/>
      <ellipse cx="83" cy="270" rx="13" ry="8" fill="#4a4a4a"/>
      <ellipse cx="97" cy="270" rx="13" ry="8" fill="#4a4a4a"/>
    `;
  }

  return `
  <svg viewBox="0 0 180 290" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:100%;">
    <!-- Kopiah -->
    <ellipse cx="90" cy="85" rx="36" ry="12" fill="${kopiah}"/>
    <rect x="54" y="74" width="72" height="22" rx="6" fill="${kopiah}"/>
    <line x1="54" y1="81" x2="126" y2="81" stroke="${kopLine}" stroke-width="2"/>
    <line x1="54" y1="88" x2="126" y2="88" stroke="${kopLine}" stroke-width="2"/>

    <!-- Kepala -->
    <ellipse cx="90" cy="108" rx="34" ry="36" fill="${skinColor}"/>

    <!-- Telinga -->
    <ellipse cx="56" cy="110" rx="7" ry="10" fill="${skinColor}"/>
    <ellipse cx="124" cy="110" rx="7" ry="10" fill="${skinColor}"/>
    <ellipse cx="56" cy="110" rx="4" ry="7"  fill="#e5a888"/>
    <ellipse cx="124" cy="110" rx="4" ry="7" fill="#e5a888"/>

    <!-- Mata -->
    <ellipse cx="78" cy="108" rx="7" ry="8" fill="white"/>
    <ellipse cx="102" cy="108" rx="7" ry="8" fill="white"/>
    <circle cx="80" cy="109" r="4.5" fill="#3d2b1f"/>
    <circle cx="104" cy="109" r="4.5" fill="#3d2b1f"/>
    <circle cx="81" cy="107" r="1.5" fill="white"/>
    <circle cx="105" cy="107" r="1.5" fill="white"/>

    <!-- Alis -->
    <path d="M 72 99 Q 78 96 84 99" stroke="#5a3c1e" stroke-width="2.5" fill="none" stroke-linecap="round"/>
    <path d="M 96 99 Q 102 96 108 99" stroke="#5a3c1e" stroke-width="2.5" fill="none" stroke-linecap="round"/>

    <!-- Hidung -->
    <ellipse cx="90" cy="118" rx="4" ry="3" fill="#e5a888"/>

    <!-- Mulut / Ekspresi -->
    ${mouth}

    <!-- Pipi merah -->
    <ellipse cx="68" cy="122" rx="9" ry="6" fill="#f9a0a0" opacity="0.5"/>
    <ellipse cx="112" cy="122" rx="9" ry="6" fill="#f9a0a0" opacity="0.5"/>

    <!-- Leher -->
    <rect x="80" y="140" width="20" height="16" rx="6" fill="${skinColor}"/>

    <!-- Badan / Kemeja -->
    <rect x="60" y="150" width="60" height="78" rx="16" fill="${shirtColor}"/>
    <!-- Kancing -->
    <circle cx="90" cy="168" r="3" fill="white" opacity="0.7"/>
    <circle cx="90" cy="180" r="3" fill="white" opacity="0.7"/>
    <circle cx="90" cy="192" r="3" fill="white" opacity="0.7"/>

    <!-- Tangan -->
    ${arms}

    <!-- Kaki -->
    ${legs}
  </svg>`;
}

/** Render karakter ke semua elemen dengan class .character */
function renderAllCharacters() {
  const charConfigs = {
    'char-opening':  { mood:'happy',  pose:'stand' },
    'char-story':    { mood:'think',  pose:'walk'  },
    'char-niat':     { mood:'normal', pose:'stand' },
    'char-tepuk5':   { mood:'normal', pose:'reach' },
    'char-tepuk7':   { mood:'normal', pose:'reach' },
    'char-usap6':    { mood:'normal', pose:'stand' },
    'char-tangan8':  { mood:'normal', pose:'stand' },
    'char-happy9':   { mood:'happy',  pose:'stand' },
  };

  Object.entries(charConfigs).forEach(([id, opts]) => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = buildCharacterSVG(opts);
  });
}

/* ============================================================
   4. SCENE MANAGEMENT
   ============================================================ */

/**
 * Pindah ke scene tertentu dengan transisi smooth
 * @param {number} sceneNum
 */
function goToScene(sceneNum) {
  playClick();

  const current = document.querySelector('.scene.active');
  if (current) {
    current.style.opacity = '0';
    current.style.transform = 'translateY(-20px)';
    setTimeout(() => {
      current.classList.remove('active');
      current.style.opacity  = '';
      current.style.transform = '';
      activateScene(sceneNum);
    }, 300);
  } else {
    activateScene(sceneNum);
  }
}

function activateScene(sceneNum) {
  const target = document.getElementById(`scene-${sceneNum}`);
  if (!target) return;

  target.classList.add('active');
  gameState.currentScene = sceneNum;

  // Scroll ke atas
  window.scrollTo({ top: 0, behavior: 'smooth' });

  // Update progress bar
  updateProgressBar(sceneNum);

  // Tambahkan padding top pada .scene-content jika ada progress bar
  const sceneContent = target.querySelector('.scene-content');
  if (sceneContent) {
    if (sceneNum >= 4 && sceneNum <= 8) {
      sceneContent.classList.add('has-progress');
    } else {
      sceneContent.classList.remove('has-progress');
    }
  }

  // Reset state per-scene
  if (sceneNum === 8) {
    gameState.scene8RightDone = false;
    gameState.scene8LeftDone  = false;
    const btnLeft = document.getElementById('btn-left-hand');
    if (btnLeft) btnLeft.disabled = true;
    resetSwipeTicks();
    hideElement('scene8-feedback');
    hideElement('btn-scene8-next');
  }

  // Inisialisasi drag-drop scene 6
  if (sceneNum === 6) initDragDrop();

  // Efek khusus scene selesai
  if (sceneNum === 9) {
    setTimeout(playFinale, 500);
    setTimeout(launchFireworks, 600);
    setTimeout(launchFireworks, 1800);
    setTimeout(launchFireworks, 3200);
  }
}

/* ============================================================
   5. PROGRESS BAR
   ============================================================ */

function updateProgressBar(sceneNum) {
  const container = document.getElementById('progress-container');
  const fill      = document.getElementById('progress-fill');
  const text      = document.getElementById('progress-text');
  const emoji     = document.getElementById('progress-emoji');
  const dots      = document.querySelectorAll('.step-dot');

  // Tampilkan / sembunyikan progress bar
  if (sceneNum >= 4 && sceneNum <= 9) {
    container.classList.remove('hidden');
  } else {
    container.classList.add('hidden');
    return;
  }

  const stepMap = {
    4: { step: 1, label: 'Niat',             pct: 14 },
    5: { step: 2, label: 'Tepuk Debu 1',     pct: 28 },
    6: { step: 3, label: 'Usap Wajah',       pct: 43 },
    7: { step: 4, label: 'Tepuk Debu 2',     pct: 57 },
    8: { step: 5, label: 'Usap Tangan',      pct: 71 },
    9: { step: 7, label: 'Selesai! 🎉',      pct: 100 },
  };

  const info = stepMap[sceneNum] || { step: 0, label: '', pct: 0 };

  fill.style.width = info.pct + '%';
  text.textContent = sceneNum === 9
    ? 'Tayamum Selesai! 🎉'
    : `Langkah ${info.step} dari 5 — ${info.label}`;
  emoji.textContent = sceneNum === 9 ? '🏆' : '🌟';

  // Update dot classes
  dots.forEach((dot) => {
    const s = parseInt(dot.dataset.step, 10);
    dot.classList.remove('active', 'done');
    if (s < info.step)  dot.classList.add('done');
    if (s === info.step) dot.classList.add('active');
  });
}

/* ============================================================
   6. POPUP SISTEM
   ============================================================ */

function showPopup(icon, title, message) {
  document.getElementById('popup-icon').textContent    = icon;
  document.getElementById('popup-title').textContent   = title;
  document.getElementById('popup-message').innerHTML   = message;
  document.getElementById('popup-overlay').classList.remove('hidden');
  playError();
}

function closePopup() {
  document.getElementById('popup-overlay').classList.add('hidden');
  playClick();
}

/* ============================================================
   7. SCENE 2 — PILIHAN CERITA
   ============================================================ */

function handleStoryChoice(choice) {
  playClick();
  const btnTayamum  = document.getElementById('choice-tayamum');
  const btnNoPray   = document.getElementById('choice-no-prayer');
  const btnWait     = document.getElementById('choice-wait');

  // Reset semua kelas
  [btnTayamum, btnNoPray, btnWait].forEach(b => {
    b.classList.remove('correct', 'wrong');
  });

  if (choice === 'tayamum') {
    btnTayamum.classList.add('correct');
    playSuccess();
    setTimeout(() => goToScene(3), 900);
  } else if (choice === 'no-prayer') {
    btnNoPray.classList.add('wrong');
    showPopup(
      '📖',
      'Kurang Tepat!',
      'Meninggalkan shalat tanpa alasan yang dibenarkan <strong>tidak diperbolehkan</strong> dalam Islam. ' +
      'Jika tidak ada air, kita bisa menggunakan <strong>tayamum</strong> sebagai penggantinya. Coba lagi!'
    );
  } else if (choice === 'wait') {
    btnWait.classList.add('wrong');
    showPopup(
      '⏰',
      'Kurang Tepat!',
      'Menunda shalat hingga esok hari tidak diperkenankan. Shalat memiliki <strong>waktu yang telah ditentukan</strong>. ' +
      'Solusinya adalah <strong>bertayamum</strong> menggunakan tanah/debu yang bersih. Coba lagi!'
    );
  }
}

/* ============================================================
   8. SCENE 3 — PILIH OBJEK
   ============================================================ */

function handleObjectChoice(obj) {
  playClick();
  const feedback = document.getElementById('scene3-feedback');
  const nextBtn  = document.getElementById('btn-scene3-next');

  // Reset semua
  ['tanah','lumpur','kaca','air'].forEach(id => {
    const el = document.getElementById('obj-' + id);
    if (el) el.classList.remove('selected-correct', 'selected-wrong');
  });
  feedback.className = 'feedback-box';

  if (obj === 'tanah') {
    document.getElementById('obj-tanah').classList.add('selected-correct');
    playSuccess();
    feedback.className   = 'feedback-box feedback-success';
    feedback.innerHTML   = '✅ <strong>Benar!</strong> Tanah/debu yang bersih adalah benda yang sah untuk bertayamum. Bagus sekali!';
    feedback.classList.remove('hidden');
    nextBtn.classList.remove('hidden');
    gameState.scene3Done = true;
  } else {
    document.getElementById('obj-' + obj).classList.add('selected-wrong');
    const msgs = {
      lumpur: 'Lumpur <strong>tidak dapat digunakan</strong> untuk tayamum karena bercampur air dan kotor.',
      kaca:   'Kaca <strong>bukan tanah</strong> dan tidak memiliki debu yang sah untuk tayamum.',
      air:    'Jika ada air, kita wajib berwudu, bukan tayamum. Tayamum hanya jika <strong>tidak ada air</strong>.',
    };
    playError();
    feedback.className  = 'feedback-box feedback-error';
    feedback.innerHTML  = `❌ Tempat itu tidak dapat digunakan untuk tayamum. ${msgs[obj]}`;
    feedback.classList.remove('hidden');
    nextBtn.classList.add('hidden');
  }
}

/* ============================================================
   9. SCENE 4 — NIAT
   ============================================================ */

function handleNiat() {
  playSuccess();
  const btn = document.getElementById('btn-niat');
  btn.textContent = '✅ Niat sudah diucapkan dalam hati!';
  btn.classList.remove('btn-pulse');
  btn.disabled = true;
  btn.style.opacity = '0.8';
  setTimeout(() => goToScene(5), 1200);
}

/* ============================================================
   10. SCENE 5 & 7 — TEPUK DEBU
   ============================================================ */

/**
 * Handle tepuk debu untuk scene 5 (tepuk pertama) atau scene 7 (tepuk kedua)
 * @param {number} sceneNum
 */
function handleTepukDebu(sceneNum) {
  const surface  = document.getElementById(`dust-surface-${sceneNum}`);
  const particles= document.getElementById(`dust-particles-${sceneNum}`);
  const feedback = document.getElementById(`scene${sceneNum}-feedback`);
  const nextBtn  = document.getElementById(`btn-scene${sceneNum}-next`);

  if (!surface || surface.classList.contains('tapped')) return;

  // Animasi dan efek
  surface.classList.add('tapped');
  playDust();

  // Spawn dust particles
  spawnDustParticles(particles, 20);

  // Feedback
  feedback.className = 'feedback-box feedback-success';
  feedback.innerHTML = `✅ <strong>Mantap!</strong> Kedua telapak tangan sudah ditepukkan ke debu. Lanjut ke langkah berikutnya!`;
  feedback.classList.remove('hidden');
  nextBtn.classList.remove('hidden');

  playSuccess();
}

/** Buat partikel debu menyebar */
function spawnDustParticles(container, count) {
  container.innerHTML = '';
  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    p.className = 'dust-particle';

    // Posisi dan animasi acak
    const size   = 4 + Math.random() * 10;
    const dx     = (Math.random() - 0.5) * 200;
    const dy     = -(40 + Math.random() * 100);
    const left   = 20 + Math.random() * 60;
    const delay  = Math.random() * 0.3;

    p.style.cssText = `
      width: ${size}px;
      height: ${size}px;
      left: ${left}%;
      --dx: ${dx}px;
      --dy: ${dy}px;
      animation-delay: ${delay}s;
    `;
    container.appendChild(p);

    // Hapus setelah animasi selesai
    setTimeout(() => { if (p.parentNode) p.remove(); }, 2000);
  }
}

/* ============================================================
   11. SCENE 6 — USAP WAJAH (Drag & Drop + Touch)
   ============================================================ */

function initDragDrop() {
  const dragHand   = document.getElementById('drag-hand-6');
  const faceTarget = document.getElementById('face-target');
  const feedback   = document.getElementById('scene6-feedback');
  const nextBtn    = document.getElementById('btn-scene6-next');
  const faceGlow   = document.getElementById('face-glow');

  if (!dragHand || !faceTarget) return;

  let isDragging  = false;
  let startX = 0, startY = 0;
  let handOrigRect;
  let faceRect;
  let cloneEl = null;

  // ── MOUSE DRAG ─────────────────────────────────────────────
  dragHand.addEventListener('dragstart', (e) => {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', 'hand');
    dragHand.classList.add('dragging');
  });

  dragHand.addEventListener('dragend', () => {
    dragHand.classList.remove('dragging');
  });

  faceTarget.addEventListener('dragover', (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    faceTarget.classList.add('drag-over');
  });

  faceTarget.addEventListener('dragleave', () => {
    faceTarget.classList.remove('drag-over');
  });

  faceTarget.addEventListener('drop', (e) => {
    e.preventDefault();
    faceTarget.classList.remove('drag-over');
    handleUsapWajahSuccess();
  });

  // ── TOUCH DRAG ─────────────────────────────────────────────
  dragHand.addEventListener('touchstart', (e) => {
    e.preventDefault();
    isDragging    = true;
    handOrigRect  = dragHand.getBoundingClientRect();
    faceRect      = faceTarget.getBoundingClientRect();
    const t       = e.touches[0];
    startX = t.clientX;
    startY = t.clientY;

    // Buat klon ghost
    cloneEl = dragHand.cloneNode(true);
    cloneEl.id = 'drag-clone';
    cloneEl.style.cssText = `
      position: fixed;
      pointer-events: none;
      z-index: 9999;
      width:  ${handOrigRect.width}px;
      height: ${handOrigRect.height}px;
      left:   ${handOrigRect.left}px;
      top:    ${handOrigRect.top}px;
      opacity: 0.85;
      transition: none;
    `;
    document.body.appendChild(cloneEl);
    dragHand.style.opacity = '0.3';
  }, { passive: false });

  dragHand.addEventListener('touchmove', (e) => {
    e.preventDefault();
    if (!isDragging || !cloneEl) return;
    const t  = e.touches[0];
    const dx = t.clientX - startX;
    const dy = t.clientY - startY;
    cloneEl.style.left = (handOrigRect.left + dx) + 'px';
    cloneEl.style.top  = (handOrigRect.top  + dy) + 'px';

    // Highlight target
    const cloneRect = cloneEl.getBoundingClientRect();
    if (rectsOverlap(cloneRect, faceRect)) {
      faceTarget.classList.add('drag-over');
    } else {
      faceTarget.classList.remove('drag-over');
    }
  }, { passive: false });

  dragHand.addEventListener('touchend', (e) => {
    if (!isDragging) return;
    isDragging = false;

    let success = false;
    if (cloneEl) {
      const cloneRect = cloneEl.getBoundingClientRect();
      if (rectsOverlap(cloneRect, faceTarget.getBoundingClientRect())) {
        success = true;
      }
      cloneEl.remove();
      cloneEl = null;
    }

    dragHand.style.opacity = '';
    faceTarget.classList.remove('drag-over');

    if (success) {
      handleUsapWajahSuccess();
    }
  });

  // Alternatif: klik langsung pada drag-hand → sukses (fallback untuk desktop non-drag)
  dragHand.addEventListener('click', () => {
    // Petunjuk ringkas
    if (!gameState.scene6Done) {
      showTapFallbackHint();
    }
  });

  /** Collision detection sederhana */
  function rectsOverlap(r1, r2) {
    return !(r1.right  < r2.left  ||
             r1.left   > r2.right ||
             r1.bottom < r2.top   ||
             r1.top    > r2.bottom);
  }

  function handleUsapWajahSuccess() {
    if (gameState.scene6Done) return;
    gameState.scene6Done = true;

    // Animasi glow di wajah
    faceGlow.classList.remove('hidden');
    dragHand.classList.add('success-anim');
    dragHand.textContent = '✅';
    dragHand.style.cursor = 'default';
    dragHand.removeAttribute('draggable');

    feedback.className = 'feedback-box feedback-success';
    feedback.innerHTML = '✅ <strong>Hebat!</strong> Kamu berhasil mengusap wajah Ahmad. Lanjut ke langkah berikutnya!';
    feedback.classList.remove('hidden');
    nextBtn.classList.remove('hidden');
    playSuccess();
  }
}

/** Tampilkan petunjuk singkat saat di-klik (bukan di-drag) — fallback */
function showTapFallbackHint() {
  const hand = document.getElementById('drag-hand-6');
  const face = document.getElementById('face-target');
  if (!hand || !face) return;

  // Animasi klon melayang ke wajah
  const handRect = hand.getBoundingClientRect();
  const faceRect = face.getBoundingClientRect();

  const clone = hand.cloneNode(true);
  clone.removeAttribute('id');
  clone.style.cssText = `
    position: fixed;
    z-index: 9999;
    pointer-events: none;
    width:  ${handRect.width}px;
    height: ${handRect.height}px;
    left:   ${handRect.left}px;
    top:    ${handRect.top}px;
    transition: left 0.6s ease, top 0.6s ease, opacity 0.6s ease;
    opacity: 0.9;
  `;
  document.body.appendChild(clone);

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      clone.style.left    = faceRect.left + 'px';
      clone.style.top     = faceRect.top  + 'px';
      clone.style.opacity = '0';
    });
  });

  setTimeout(() => {
    clone.remove();
    // Trigger success setelah animasi hint
    if (!gameState.scene6Done) {
      document.getElementById('face-target').dispatchEvent(new DragEvent('drop', { bubbles: true }));
      // Atau panggil langsung:
      handleSceneSixDirectSuccess();
    }
  }, 700);
}

function handleSceneSixDirectSuccess() {
  if (gameState.scene6Done) return;
  gameState.scene6Done = true;

  const faceGlow = document.getElementById('face-glow');
  const dragHand = document.getElementById('drag-hand-6');
  const feedback = document.getElementById('scene6-feedback');
  const nextBtn  = document.getElementById('btn-scene6-next');

  if (faceGlow) faceGlow.classList.remove('hidden');
  if (dragHand) {
    dragHand.textContent  = '✅';
    dragHand.style.cursor = 'default';
  }

  feedback.className = 'feedback-box feedback-success';
  feedback.innerHTML = '✅ <strong>Hebat!</strong> Kamu berhasil mengusap wajah Ahmad. Lanjut ke langkah berikutnya!';
  feedback.classList.remove('hidden');
  if (nextBtn) nextBtn.classList.remove('hidden');
  playSuccess();
}

/* ============================================================
   12. SCENE 8 — USAP TANGAN (SWIPE BUTTONS)
   ============================================================ */

function handleSwipeHand(side) {
  playClick();

  if (side === 'right' && !gameState.scene8RightDone) {
    gameState.scene8RightDone = true;
    const btn  = document.getElementById('btn-right-hand');
    const tick = document.getElementById('tick-right');
    btn.classList.add('done-step');
    btn.disabled = true;
    tick.classList.remove('hidden');
    playSuccess();

    // Aktifkan tombol tangan kiri
    const btnLeft = document.getElementById('btn-left-hand');
    btnLeft.disabled = false;
    btnLeft.classList.add('btn-pulse-once');

    const feedback = document.getElementById('scene8-feedback');
    feedback.className = 'feedback-box feedback-success';
    feedback.innerHTML = '✅ Tangan kanan sudah mengusap punggung tangan kiri! Sekarang giliran tangan kiri.';
    feedback.classList.remove('hidden');

  } else if (side === 'left' && gameState.scene8RightDone && !gameState.scene8LeftDone) {
    gameState.scene8LeftDone = true;
    const btn  = document.getElementById('btn-left-hand');
    const tick = document.getElementById('tick-left');
    btn.classList.add('done-step');
    btn.disabled = true;
    tick.classList.remove('hidden');
    playSuccess();

    const feedback = document.getElementById('scene8-feedback');
    feedback.className = 'feedback-box feedback-success';
    feedback.innerHTML = '🎉 <strong>Luar biasa!</strong> Kedua tangan sudah diusap. Tayamum hampir selesai!';
    feedback.classList.remove('hidden');

    setTimeout(() => {
      document.getElementById('btn-scene8-next').classList.remove('hidden');
    }, 800);
  }
}

function resetSwipeTicks() {
  ['tick-right','tick-left'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  });
  ['btn-right-hand','btn-left-hand'].forEach(id => {
    const btn = document.getElementById(id);
    if (btn) btn.classList.remove('done-step', 'btn-pulse-once');
  });
}

/* ============================================================
   13. SCENE 9 — FIREWORKS CELEBRATION
   ============================================================ */

function launchFireworks() {
  const container = document.getElementById('fireworks-container');
  if (!container) return;

  const COLORS = ['#f5a623','#e74c3c','#9c6fe4','#4fc3f7','#27ae60','#ffffff','#ff6b6b','#ffd700'];
  const cx = 15 + Math.random() * 70;  // % from left
  const cy = 10 + Math.random() * 60;  // % from top
  const count = 20 + Math.floor(Math.random() * 20);

  for (let i = 0; i < count; i++) {
    const dot = document.createElement('div');
    dot.className = 'firework-dot';

    const size  = 5 + Math.random() * 8;
    const angle = (i / count) * 360;
    const dist  = 60 + Math.random() * 100;
    const rad   = (angle * Math.PI) / 180;
    const fx    = Math.cos(rad) * dist;
    const fy    = Math.sin(rad) * dist;
    const color = COLORS[Math.floor(Math.random() * COLORS.length)];
    const dur   = 0.7 + Math.random() * 0.5;

    dot.style.cssText = `
      width:  ${size}px;
      height: ${size}px;
      left:   ${cx}%;
      top:    ${cy}%;
      background: ${color};
      --fx: ${fx}px;
      --fy: ${fy}px;
      animation-duration: ${dur}s;
      animation-delay: ${Math.random() * 0.2}s;
    `;
    container.appendChild(dot);
    setTimeout(() => { if (dot.parentNode) dot.remove(); }, (dur + 0.3) * 1000);
  }
}

/* ============================================================
   14. RESTART GAME
   ============================================================ */

function restartGame() {
  // Reset semua state
  gameState.scene3Done     = false;
  gameState.scene5Done     = false;
  gameState.scene6Done     = false;
  gameState.scene7Done     = false;
  gameState.scene8RightDone = false;
  gameState.scene8LeftDone  = false;

  // Reset UI elemen yang mungkin sudah berubah
  resetScene3();
  resetScene5();
  resetScene6();
  resetScene7();
  resetScene8();

  playClick();
  goToScene(4); // Mulai ulang dari scene niat
}

function resetScene3() {
  ['tanah','lumpur','kaca','air'].forEach(id => {
    const el = document.getElementById('obj-' + id);
    if (el) el.classList.remove('selected-correct', 'selected-wrong');
  });
  hideElement('scene3-feedback');
  hideElement('btn-scene3-next');
}

function resetScene5() {
  const surface = document.getElementById('dust-surface-5');
  if (surface) surface.classList.remove('tapped');
  const particles = document.getElementById('dust-particles-5');
  if (particles)  particles.innerHTML = '';
  hideElement('scene5-feedback');
  hideElement('btn-scene5-next');
}

function resetScene6() {
  gameState.scene6Done = false;
  const faceGlow = document.getElementById('face-glow');
  const dragHand = document.getElementById('drag-hand-6');
  if (faceGlow) faceGlow.classList.add('hidden');
  if (dragHand) {
    dragHand.innerHTML  = '🤲<span class="drag-label">Geser ke wajah!</span>';
    dragHand.style.cursor = 'grab';
    dragHand.setAttribute('draggable', 'true');
    dragHand.style.opacity = '';
  }
  const faceTarget = document.getElementById('face-target');
  if (faceTarget) faceTarget.classList.remove('drag-over');
  hideElement('scene6-feedback');
  hideElement('btn-scene6-next');
}

function resetScene7() {
  const surface = document.getElementById('dust-surface-7');
  if (surface) surface.classList.remove('tapped');
  const particles = document.getElementById('dust-particles-7');
  if (particles)  particles.innerHTML = '';
  hideElement('scene7-feedback');
  hideElement('btn-scene7-next');
}

function resetScene8() {
  gameState.scene8RightDone = false;
  gameState.scene8LeftDone  = false;
  const btnLeft = document.getElementById('btn-left-hand');
  if (btnLeft) { btnLeft.disabled = true; btnLeft.classList.remove('done-step'); }
  const btnRight = document.getElementById('btn-right-hand');
  if (btnRight) { btnRight.disabled = false; btnRight.classList.remove('done-step'); }
  hideElement('scene8-feedback');
  hideElement('btn-scene8-next');
  resetSwipeTicks();
}

/* ============================================================
   15. UTILITY HELPERS
   ============================================================ */

function hideElement(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add('hidden');
}

function showElement(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('hidden');
}

/* ============================================================
   16. KEYBOARD ACCESSIBILITY
   ============================================================ */

function initKeyboardSupport() {
  // Objects scene 3 — enter/space to select
  ['obj-tanah','obj-lumpur','obj-kaca','obj-air'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          el.click();
        }
      });
    }
  });

  // Dust surfaces
  ['dust-surface-5','dust-surface-7'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          el.click();
        }
      });
    }
  });
}

/* ============================================================
   17. RIPPLE EFFECT ON BUTTONS
   ============================================================ */

function initRippleEffect() {
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.btn');
    if (!btn) return;

    const ripple = document.createElement('span');
    const rect   = btn.getBoundingClientRect();
    const size   = Math.max(rect.width, rect.height);
    const x      = e.clientX - rect.left - size / 2;
    const y      = e.clientY - rect.top  - size / 2;

    ripple.style.cssText = `
      position: absolute;
      border-radius: 50%;
      pointer-events: none;
      width:  ${size}px;
      height: ${size}px;
      left:   ${x}px;
      top:    ${y}px;
      background: rgba(255,255,255,0.35);
      transform: scale(0);
      animation: rippleAnim 0.5s ease-out forwards;
    `;

    btn.style.position = 'relative';
    btn.style.overflow = 'hidden';
    btn.appendChild(ripple);
    setTimeout(() => ripple.remove(), 600);
  });

  // Inject ripple keyframe if not present
  if (!document.getElementById('ripple-style')) {
    const style = document.createElement('style');
    style.id = 'ripple-style';
    style.textContent = `
      @keyframes rippleAnim {
        to { transform: scale(3); opacity: 0; }
      }
    `;
    document.head.appendChild(style);
  }
}

/* ============================================================
   18. INIT — Jalankan saat DOM siap
   ============================================================ */

document.addEventListener('DOMContentLoaded', () => {
  // Render semua karakter SVG
  renderAllCharacters();

  // Inisialisasi fitur
  initKeyboardSupport();
  initRippleEffect();

  // Tampilkan scene pertama (sudah .active di HTML)
  activateScene(1);

  console.log('%c🕌 Belajar Tayamum Interaktif — Siap dimainkan!', 'color:#1a9e5c;font-size:14px;font-weight:bold;');
});

/* ============================================================
   19. MOBILE VIEWPORT FIX
   ============================================================ */

// Fix vh unit di mobile browser
function setVH() {
  const vh = window.innerHeight * 0.01;
  document.documentElement.style.setProperty('--vh', `${vh}px`);
}

setVH();
window.addEventListener('resize', setVH);
