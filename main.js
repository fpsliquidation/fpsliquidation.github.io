// ==========================================
// СПЕЦСЛУЖБЫ: ЗАЧИСТКА — браузерный FPS
// ==========================================
// Весь код написан на чистом JavaScript с использованием Canvas 2D.
// Реализован raycasting движок в стиле Wolfenstein 3D.
// Текстуры и спрайты генерируются процедурно.
// Сохранение прогресса в localStorage.

'use strict';

// ==========================================
// ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ И КОНСТАНТЫ
// ==========================================

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// DOM элементы интерфейса
const mainMenu = document.getElementById('main-menu');
const settingsMenu = document.getElementById('settings-menu');
const pauseMenu = document.getElementById('pause-menu');
const hud = document.getElementById('hud');
const levelComplete = document.getElementById('level-complete');
const gameOver = document.getElementById('game-over');
const minimapCanvas = document.getElementById('minimap-canvas');
const minimapCtx = minimapCanvas.getContext('2d');

// Кнопки
const startGameBtn = document.getElementById('start-game-btn');
const continueGameBtn = document.getElementById('continue-game-btn');
const settingsBtn = document.getElementById('settings-btn');
const backFromSettingsBtn = document.getElementById('back-from-settings-btn');
const resumeBtn = document.getElementById('resume-btn');
const settingsFromPauseBtn = document.getElementById('settings-from-pause-btn');
const quitToMenuBtn = document.getElementById('quit-to-menu-btn');
const nextLevelBtn = document.getElementById('next-level-btn');
const retryBtn = document.getElementById('retry-btn');
const menuFromDeathBtn = document.getElementById('menu-from-death-btn');

// Настройки элементы
const languageSelect = document.getElementById('language-select');
const sensitivitySlider = document.getElementById('sensitivity-slider');
const sensitivityValue = document.getElementById('sensitivity-value');
const volumeSlider = document.getElementById('volume-slider');
const volumeValue = document.getElementById('volume-value');
const fovSlider = document.getElementById('fov-slider');
const fovValue = document.getElementById('fov-value');
const qualitySelect = document.getElementById('quality-select');
const bloodToggle = document.getElementById('blood-toggle');
const minimapToggle = document.getElementById('minimap-toggle');

// HUD элементы
const healthBar = document.getElementById('health-bar');
const healthText = document.getElementById('health-text');
const ammoText = document.getElementById('ammo-text');
const weaponName = document.getElementById('weapon-name');
const levelText = document.getElementById('level-text');
const killsText = document.getElementById('kills-text');
const damageOverlay = document.getElementById('damage-overlay');
const pickupMessage = document.getElementById('pickup-message');

// ==========================================
// ЛОКАЛИЗАЦИЯ
// ==========================================

let translations = {};
let currentLanguage = 'ru';

const defaultTranslations = {
  // Русский язык запасной
  menu_title: 'Спецслужбы: Зачистка',
  new_game: 'Новая игра',
  continue: 'Продолжить',
  settings: 'Настройки',
  back: 'Назад',
  resume: 'Продолжить',
  quit_to_menu: 'Выйти в меню',
  pause: 'Пауза',
  language: 'Язык',
  sensitivity: 'Чувствительность мыши',
  volume: 'Громкость',
  fov: 'Поле зрения (FOV)',
  quality: 'Качество графики',
  quality_low: 'Низкое',
  quality_medium: 'Среднее',
  quality_high: 'Высокое',
  blood: 'Кровь',
  minimap: 'Миникарта',
  level: 'Уровень',
  kills: 'Убийств',
  health: 'Здоровье',
  ammo: 'Патроны',
  weapon_pistol: 'Пистолет',
  weapon_shotgun: 'Дробовик',
  weapon_machinegun: 'Автомат',
  weapon_sniper: 'Снайперская винтовка',
  enemy_fsb: 'ФСБшник',
  enemy_gru: 'ГРУшник',
  enemy_fbi: 'ФБРовец',
  enemy_cia: 'ЦРУшник',
  level_complete: 'Уровень пройден!',
  next_level: 'Следующий уровень',
  game_over: 'Вы погибли',
  retry: 'Повторить уровень',
  menu_from_death: 'В меню',
  pickup_health: 'Здоровье +25',
  pickup_ammo: 'Патроны +20',
  pickup_weapon: 'Новое оружие: {weapon}',
  enemy_killed: '{enemy} уничтожен',
  stats_kills: 'Убийств: {kills}',
  stats_accuracy: 'Точность: {accuracy}%',
  stats_time: 'Время: {time} сек',
  loading: 'Загрузка...',
  error_locale: 'Ошибка загрузки локализации, используется русский.'
};

async function loadLocale(lang) {
  try {
    const response = await fetch('locale.json');
    const data = await response.json();
    translations = data[lang] || data.ru || defaultTranslations;
  } catch (e) {
    console.warn('Failed to load locale.json, using embedded translations');
    translations = defaultTranslations;
  }
  applyTranslationsToUI();
}

function t(key) {
  return translations[key] || defaultTranslations[key] || key;
}

function applyTranslationsToUI() {
  document.getElementById('menu-title').textContent = t('menu_title');
  startGameBtn.textContent = t('new_game');
  continueGameBtn.textContent = t('continue');
  settingsBtn.textContent = t('settings');
  backFromSettingsBtn.textContent = t('back');
  resumeBtn.textContent = t('resume');
  settingsFromPauseBtn.textContent = t('settings');
  quitToMenuBtn.textContent = t('quit_to_menu');
  nextLevelBtn.textContent = t('next_level');
  retryBtn.textContent = t('retry');
  menuFromDeathBtn.textContent = t('menu_from_death');
  document.getElementById('settings-title').textContent = t('settings');
  document.getElementById('lang-label').textContent = t('language');
  document.getElementById('sensitivity-label').textContent = t('sensitivity');
  document.getElementById('volume-label').textContent = t('volume');
  document.getElementById('fov-label').textContent = t('fov');
  document.getElementById('quality-label').textContent = t('quality');
  document.getElementById('quality-low').textContent = t('quality_low');
  document.getElementById('quality-medium').textContent = t('quality_medium');
  document.getElementById('quality-high').textContent = t('quality_high');
  document.getElementById('blood-label').textContent = t('blood');
  document.getElementById('minimap-label').textContent = t('minimap');
  document.getElementById('pause-title').textContent = t('pause');
  document.getElementById('level-complete-title').textContent = t('level_complete');
  document.getElementById('game-over-title').textContent = t('game_over');
}

// ==========================================
// НАСТРОЙКИ И СОХРАНЕНИЕ
// ==========================================

const DEFAULT_SETTINGS = {
  language: 'ru',
  sensitivity: 1.0,
  volume: 0.8,
  fov: 90,
  quality: 'medium',
  blood: true,
  minimap: true
};

let settings = { ...DEFAULT_SETTINGS };

function saveSettings() {
  localStorage.setItem('fps_cleaner_settings', JSON.stringify(settings));
}

function loadSettings() {
  const saved = localStorage.getItem('fps_cleaner_settings');
  if (saved) {
    try {
      settings = { ...DEFAULT_SETTINGS, ...JSON.parse(saved) };
    } catch (e) {
      console.error('Failed to parse settings, using defaults');
    }
  }
  // Применяем к UI
  languageSelect.value = settings.language;
  sensitivitySlider.value = settings.sensitivity;
  sensitivityValue.textContent = settings.sensitivity.toFixed(1);
  volumeSlider.value = settings.volume;
  volumeValue.textContent = settings.volume.toFixed(2);
  fovSlider.value = settings.fov;
  fovValue.textContent = settings.fov;
  qualitySelect.value = settings.quality;
  bloodToggle.checked = settings.blood;
  minimapToggle.checked = settings.minimap;
}

function updateSettingsFromUI() {
  settings.language = languageSelect.value;
  settings.sensitivity = parseFloat(sensitivitySlider.value);
  settings.volume = parseFloat(volumeSlider.value);
  settings.fov = parseInt(fovSlider.value);
  settings.quality = qualitySelect.value;
  settings.blood = bloodToggle.checked;
  settings.minimap = minimapToggle.checked;
  saveSettings();
}

// Прогресс игры
const DEFAULT_PROGRESS = {
  currentLevel: 1,
  totalKills: 0,
  weapons: ['pistol'],
  maxLevelReached: 1
};

let progress = { ...DEFAULT_PROGRESS };

function saveProgress() {
  localStorage.setItem('fps_cleaner_progress', JSON.stringify(progress));
}

function loadProgress() {
  const saved = localStorage.getItem('fps_cleaner_progress');
  if (saved) {
    try {
      progress = { ...DEFAULT_PROGRESS, ...JSON.parse(saved) };
    } catch (e) {
      console.error('Failed to parse progress, using defaults');
    }
  }
  // Если есть сохранение, показываем кнопку "Продолжить"
  if (progress.maxLevelReached > 1 || progress.totalKills > 0) {
    continueGameBtn.style.display = 'block';
  } else {
    continueGameBtn.style.display = 'none';
  }
}

// ==========================================
// ГЕНЕРАЦИЯ ТЕКСТУР ПРОЦЕДУРНО
// ==========================================

function createBrickTexture(baseColor, mortarColor) {
  const tex = document.createElement('canvas');
  tex.width = 64;
  tex.height = 64;
  const tctx = tex.getContext('2d');
  tctx.fillStyle = mortarColor;
  tctx.fillRect(0, 0, 64, 64);
  const brickWidth = 16;
  const brickHeight = 8;
  for (let y = 0; y < 64; y += brickHeight) {
    const offset = (Math.floor(y / brickHeight) % 2) * (brickWidth / 2);
    for (let x = -brickWidth; x < 64 + brickWidth; x += brickWidth) {
      tctx.fillStyle = baseColor;
      tctx.fillRect(x + offset + 1, y + 1, brickWidth - 2, brickHeight - 2);
    }
  }
  // Добавляем шум для реалистичности
  const imageData = tctx.getImageData(0, 0, 64, 64);
  const data = imageData.data;
  for (let i = 0; i < data.length; i += 4) {
    const noise = (Math.random() - 0.5) * 20;
    data[i] = Math.max(0, Math.min(255, data[i] + noise));
    data[i+1] = Math.max(0, Math.min(255, data[i+1] + noise));
    data[i+2] = Math.max(0, Math.min(255, data[i+2] + noise));
  }
  tctx.putImageData(imageData, 0, 0);
  return tex;
}

function createConcreteTexture() {
  const tex = document.createElement('canvas');
  tex.width = 64;
  tex.height = 64;
  const tctx = tex.getContext('2d');
  tctx.fillStyle = '#888888';
  tctx.fillRect(0, 0, 64, 64);
  // Добавляем трещины и пятна
  for (let i = 0; i < 30; i++) {
    const x = Math.random() * 64;
    const y = Math.random() * 64;
    const size = Math.random() * 5 + 1;
    tctx.fillStyle = `rgba(${100 + Math.random()*50}, ${100 + Math.random()*50}, ${100 + Math.random()*50}, 0.3)`;
    tctx.fillRect(x, y, size, size);
  }
  // Шум
  const imageData = tctx.getImageData(0, 0, 64, 64);
  const data = imageData.data;
  for (let i = 0; i < data.length; i += 4) {
    const noise = (Math.random() - 0.5) * 15;
    data[i] = Math.max(0, Math.min(255, data[i] + noise));
    data[i+1] = Math.max(0, Math.min(255, data[i+1] + noise));
    data[i+2] = Math.max(0, Math.min(255, data[i+2] + noise));
  }
  tctx.putImageData(imageData, 0, 0);
  return tex;
}

function createMetalTexture() {
  const tex = document.createElement('canvas');
  tex.width = 64;
  tex.height = 64;
  const tctx = tex.getContext('2d');
  const gradient = tctx.createLinearGradient(0, 0, 64, 64);
  gradient.addColorStop(0, '#555555');
  gradient.addColorStop(0.5, '#777777');
  gradient.addColorStop(1, '#444444');
  tctx.fillStyle = gradient;
  tctx.fillRect(0, 0, 64, 64);
  // Полосы
  for (let i = 0; i < 8; i++) {
    tctx.fillStyle = 'rgba(255,255,255,0.1)';
    tctx.fillRect(0, i*8, 64, 2);
  }
  // Заклепки
  for (let x = 8; x < 64; x += 16) {
    for (let y = 8; y < 64; y += 16) {
      tctx.beginPath();
      tctx.arc(x, y, 2, 0, Math.PI*2);
      tctx.fillStyle = '#333';
      tctx.fill();
      tctx.strokeStyle = '#999';
      tctx.lineWidth = 1;
      tctx.stroke();
    }
  }
  return tex;
}

function createStoneTexture() {
  const tex = document.createElement('canvas');
  tex.width = 64;
  tex.height = 64;
  const tctx = tex.getContext('2d');
  tctx.fillStyle = '#6b5b4b';
  tctx.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 40; i++) {
    const x = Math.random() * 64;
    const y = Math.random() * 64;
    const radius = Math.random() * 8 + 2;
    tctx.beginPath();
    tctx.arc(x, y, radius, 0, Math.PI*2);
    tctx.fillStyle = `rgba(${80 + Math.random()*40}, ${70 + Math.random()*30}, ${60 + Math.random()*20}, 0.5)`;
    tctx.fill();
  }
  const imageData = tctx.getImageData(0, 0, 64, 64);
  const data = imageData.data;
  for (let i = 0; i < data.length; i += 4) {
    const noise = (Math.random() - 0.5) * 25;
    data[i] = Math.max(0, Math.min(255, data[i] + noise));
    data[i+1] = Math.max(0, Math.min(255, data[i+1] + noise));
    data[i+2] = Math.max(0, Math.min(255, data[i+2] + noise));
  }
  tctx.putImageData(imageData, 0, 0);
  return tex;
}

function createWoodTexture() {
  const tex = document.createElement('canvas');
  tex.width = 64;
  tex.height = 64;
  const tctx = tex.getContext('2d');
  tctx.fillStyle = '#8B5A2B';
  tctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y++) {
    const shade = Math.sin(y * 0.2) * 20 + 20;
    tctx.fillStyle = `rgba(${139 + shade}, ${90 + shade}, ${43 + shade}, 0.5)`;
    tctx.fillRect(0, y, 64, 1);
  }
  // Сучки
  for (let i = 0; i < 3; i++) {
    const x = Math.random() * 64;
    const y = Math.random() * 64;
    tctx.beginPath();
    tctx.ellipse(x, y, 4, 6, 0, 0, Math.PI*2);
    tctx.fillStyle = '#5a3a1a';
    tctx.fill();
  }
  return tex;
}

// Создаём все текстуры
const textures = [
  null, // 0 - пусто
  createBrickTexture('#a0522d', '#f5deb3'), // 1 - кирпич
  createConcreteTexture(), // 2 - бетон
  createMetalTexture(), // 3 - металл
  createStoneTexture(), // 4 - камень
  createWoodTexture(), // 5 - дерево
  createBrickTexture('#4a4a4a', '#888888'), // 6 - серый кирпич
  createMetalTexture() // 7 - ещё металл (можно использовать другой)
];

// ==========================================
// ГЕНЕРАЦИЯ СПРАЙТОВ ПРОЦЕДУРНО
// ==========================================

function createSoldierSprite(color, accentColor, badgeSymbol) {
  const spr = document.createElement('canvas');
  spr.width = 64;
  spr.height = 64;
  const sctx = spr.getContext('2d');
  // Прозрачный фон
  sctx.clearRect(0, 0, 64, 64);
  
  // Тень
  sctx.fillStyle = 'rgba(0,0,0,0.3)';
  sctx.beginPath();
  sctx.ellipse(32, 60, 15, 5, 0, 0, Math.PI*2);
  sctx.fill();
  
  // Ноги
  sctx.fillStyle = '#222';
  sctx.fillRect(22, 44, 8, 16);
  sctx.fillRect(34, 44, 8, 16);
  // Ботинки
  sctx.fillStyle = '#111';
  sctx.fillRect(21, 56, 10, 6);
  sctx.fillRect(33, 56, 10, 6);
  
  // Тело
  sctx.fillStyle = color;
  sctx.fillRect(20, 24, 24, 22);
  // Бронежилет
  sctx.fillStyle = accentColor;
  sctx.fillRect(24, 28, 16, 14);
  // Нашивка
  sctx.fillStyle = '#fff';
  sctx.fillRect(28, 30, 8, 8);
  sctx.fillStyle = '#000';
  sctx.font = 'bold 8px Arial';
  sctx.textAlign = 'center';
  sctx.fillText(badgeSymbol, 32, 37);
  
  // Руки
  sctx.fillStyle = color;
  sctx.fillRect(14, 26, 6, 16); // левая
  sctx.fillRect(44, 26, 6, 16); // правая
  // Руки (кожа)
  sctx.fillStyle = '#e0b080';
  sctx.fillRect(13, 40, 8, 6);
  sctx.fillRect(43, 40, 8, 6);
  
  // Оружие в руках
  sctx.fillStyle = '#333';
  sctx.fillRect(42, 36, 4, 10);
  sctx.fillRect(40, 38, 8, 3);
  
  // Голова
  sctx.fillStyle = '#e0b080';
  sctx.beginPath();
  sctx.arc(32, 18, 8, 0, Math.PI*2);
  sctx.fill();
  
  // Волосы / шапка
  sctx.fillStyle = '#333';
  sctx.beginPath();
  sctx.arc(32, 16, 8, Math.PI, 0);
  sctx.fill();
  
  // Глаза
  sctx.fillStyle = '#fff';
  sctx.fillRect(28, 17, 3, 2);
  sctx.fillRect(33, 17, 3, 2);
  sctx.fillStyle = '#000';
  sctx.fillRect(29, 17, 2, 1);
  sctx.fillRect(34, 17, 2, 1);
  
  // Рот
  sctx.fillStyle = '#a55';
  sctx.fillRect(30, 22, 4, 1);
  
  return spr;
}

// Создаём спрайты врагов
const enemySprites = {
  fsb: createSoldierSprite('#3b6b3b', '#2d4d2d', 'Ф'),
  gru: createSoldierSprite('#3b5b8b', '#2d3d5d', 'Г'),
  fbi: createSoldierSprite('#1a1a2e', '#16213e', 'F'),
  cia: createSoldierSprite('#4d4d4d', '#333333', 'C')
};

// Спрайты предметов
function createItemSprite(type) {
  const spr = document.createElement('canvas');
  spr.width = 32;
  spr.height = 32;
  const sctx = spr.getContext('2d');
  sctx.clearRect(0, 0, 32, 32);
  
  if (type === 'health') {
    // Аптечка
    sctx.fillStyle = '#fff';
    sctx.fillRect(4, 8, 24, 16);
    sctx.fillStyle = '#e00';
    sctx.fillRect(14, 8, 4, 16);
    sctx.fillRect(4, 14, 24, 4);
  } else if (type === 'ammo') {
    // Патроны
    sctx.fillStyle = '#8B4513';
    sctx.fillRect(6, 4, 20, 12);
    sctx.fillStyle = '#D2B48C';
    sctx.fillRect(8, 6, 16, 4);
    sctx.fillStyle = '#FFD700';
    for (let i = 0; i < 3; i++) {
      sctx.fillRect(8 + i*6, 18, 4, 8);
    }
  } else if (type === 'shotgun') {
    // Дробовик
    sctx.fillStyle = '#333';
    sctx.fillRect(4, 4, 4, 20);
    sctx.fillRect(24, 4, 4, 20);
    sctx.fillRect(6, 10, 20, 6);
    sctx.fillStyle = '#8B4513';
    sctx.fillRect(10, 14, 12, 4);
  } else if (type === 'machinegun') {
    // Автомат
    sctx.fillStyle = '#333';
    sctx.fillRect(4, 6, 4, 18);
    sctx.fillRect(24, 6, 4, 18);
    sctx.fillRect(6, 8, 20, 4);
    sctx.fillRect(6, 16, 20, 4);
    sctx.fillStyle = '#8B4513';
    sctx.fillRect(8, 12, 16, 4);
  } else if (type === 'sniper') {
    // Снайперская винтовка
    sctx.fillStyle = '#333';
    sctx.fillRect(4, 4, 3, 22);
    sctx.fillRect(25, 4, 3, 22);
    sctx.fillRect(5, 10, 22, 4);
    sctx.fillStyle = '#8B4513';
    sctx.fillRect(10, 12, 12, 3);
    // Прицел
    sctx.beginPath();
    sctx.arc(16, 8, 4, 0, Math.PI*2);
    sctx.strokeStyle = '#fff';
    sctx.lineWidth = 2;
    sctx.stroke();
  }
  return spr;
}

const itemSprites = {
  health: createItemSprite('health'),
  ammo: createItemSprite('ammo'),
  shotgun: createItemSprite('shotgun'),
  machinegun: createItemSprite('machinegun'),
  sniper: createItemSprite('sniper')
};

// Спрайты оружия для отображения на экране
function createWeaponSprite(type) {
  const spr = document.createElement('canvas');
  spr.width = 200;
  spr.height = 150;
  const sctx = spr.getContext('2d');
  sctx.clearRect(0, 0, 200, 150);
  
  if (type === 'pistol') {
    sctx.fillStyle = '#222';
    sctx.fillRect(80, 80, 20, 50);
    sctx.fillRect(70, 90, 40, 15);
    sctx.fillStyle = '#555';
    sctx.fillRect(85, 70, 10, 15);
  } else if (type === 'shotgun') {
    sctx.fillStyle = '#3a2a1a';
    sctx.fillRect(60, 70, 15, 60);
    sctx.fillRect(120, 70, 15, 60);
    sctx.fillRect(65, 80, 65, 20);
    sctx.fillStyle = '#222';
    sctx.fillRect(80, 60, 35, 15);
  } else if (type === 'machinegun') {
    sctx.fillStyle = '#222';
    sctx.fillRect(70, 60, 20, 70);
    sctx.fillRect(110, 60, 20, 70);
    sctx.fillRect(75, 65, 50, 25);
    sctx.fillRect(75, 80, 50, 20);
    sctx.fillStyle = '#444';
    sctx.fillRect(90, 50, 20, 15);
    sctx.fillStyle = '#8B4513';
    sctx.fillRect(85, 75, 30, 8);
  } else if (type === 'sniper') {
    sctx.fillStyle = '#1a1a1a';
    sctx.fillRect(60, 70, 12, 70);
    sctx.fillRect(128, 70, 12, 70);
    sctx.fillRect(62, 75, 76, 20);
    sctx.fillStyle = '#444';
    sctx.fillRect(80, 55, 40, 15);
    sctx.fillStyle = '#fff';
    sctx.beginPath();
    sctx.arc(100, 65, 10, 0, Math.PI*2);
    sctx.fill();
    sctx.fillStyle = '#111';
    sctx.beginPath();
    sctx.arc(100, 65, 6, 0, Math.PI*2);
    sctx.fill();
  }
  return spr;
}

const weaponSprites = {
  pistol: createWeaponSprite('pistol'),
  shotgun: createWeaponSprite('shotgun'),
  machinegun: createWeaponSprite('machinegun'),
  sniper: createWeaponSprite('sniper')
};

// ==========================================
// ЗВУКОВОЙ ДВИЖОК (Web Audio API)
// ==========================================

let audioCtx = null;

function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
}

function playSound(type) {
  if (!settings.volume || settings.volume <= 0) return;
  initAudio();
  const volume = settings.volume;
  const now = audioCtx.currentTime;
  
  if (type === 'shoot') {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(800, now);
    osc.frequency.exponentialRampToValueAtTime(200, now + 0.1);
    gain.gain.setValueAtTime(volume * 0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  } else if (type === 'hit') {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.exponentialRampToValueAtTime(100, now + 0.15);
    gain.gain.setValueAtTime(volume * 0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  } else if (type === 'enemyDeath') {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(400, now);
    osc.frequency.exponentialRampToValueAtTime(50, now + 0.5);
    gain.gain.setValueAtTime(volume * 0.5, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.6);
  } else if (type === 'pickup') {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(600, now);
    osc.frequency.exponentialRampToValueAtTime(1200, now + 0.1);
    gain.gain.setValueAtTime(volume * 0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  } else if (type === 'playerHit') {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(200, now);
    osc.frequency.exponentialRampToValueAtTime(80, now + 0.15);
    gain.gain.setValueAtTime(volume * 0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }
}

// ==========================================
// КАРТЫ УРОВНЕЙ
// ==========================================

const levelMaps = [
  // Уровень 1: тренировочный
  [
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,0,0,0,1,1,1,1,0,0,0,0,1,1,1,1,0,0,0,1],
    [1,0,0,0,1,0,0,1,0,0,0,0,1,0,0,1,0,0,0,1],
    [1,0,0,0,1,0,0,1,0,0,0,0,1,0,0,1,0,0,0,1],
    [1,0,0,0,1,0,0,1,0,0,0,0,1,0,0,1,0,0,0,1],
    [1,0,0,0,1,0,0,1,0,0,0,0,1,0,0,1,0,0,0,1],
    [1,0,0,0,1,0,0,1,0,0,0,0,1,0,0,1,0,0,0,1],
    [1,0,0,0,1,1,1,1,0,0,0,0,1,1,1,1,0,0,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1]
  ],
  // Уровень 2
  [
    [4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4],
    [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
    [4,0,2,2,2,0,0,0,0,0,0,0,0,0,2,2,2,0,0,4],
    [4,0,2,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,4],
    [4,0,2,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,4],
    [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
    [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
    [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
    [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
    [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
    [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
    [4,0,2,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,4],
    [4,0,2,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,4],
    [4,0,2,2,2,0,0,0,0,0,0,0,0,0,2,2,2,0,0,4],
    [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
    [4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4],
    [4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4]
  ],
  // Уровень 3
  [
    [3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3],
    [3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3],
    [3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3],
    [3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3],
    [3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3],
    [3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3],
    [3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3],
    [3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3],
    [3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3],
    [3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3],
    [3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3],
    [3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3],
    [3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3],
    [3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3],
    [3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3],
    [3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3],
    [3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3],
    [3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3],
    [3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3,3]
  ]
  // Можно добавить больше уровней
];

// ==========================================
// ОПРЕДЕЛЕНИЯ ВРАГОВ И ПРЕДМЕТОВ
// ==========================================

const ENEMY_TYPES = {
  fsb: { health: 50, damage: 10, speed: 0.03, sprite: 'fsb', range: 8, fireRate: 60, accuracy: 0.6 },
  gru: { health: 70, damage: 15, speed: 0.025, sprite: 'gru', range: 10, fireRate: 50, accuracy: 0.7 },
  fbi: { health: 100, damage: 20, speed: 0.02, sprite: 'fbi', range: 12, fireRate: 40, accuracy: 0.8 },
  cia: { health: 150, damage: 25, speed: 0.015, sprite: 'cia', range: 15, fireRate: 30, accuracy: 0.9 }
};

const WEAPON_DEFS = {
  pistol: { nameKey: 'weapon_pistol', damage: 20, fireRate: 20, ammo: 12, maxAmmo: 48, spread: 0.01, auto: false },
  shotgun: { nameKey: 'weapon_shotgun', damage: 35, fireRate: 40, ammo: 6, maxAmmo: 24, spread: 0.1, auto: false },
  machinegun: { nameKey: 'weapon_machinegun', damage: 15, fireRate: 5, ammo: 30, maxAmmo: 90, spread: 0.05, auto: true },
  sniper: { nameKey: 'weapon_sniper', damage: 60, fireRate: 80, ammo: 5, maxAmmo: 15, spread: 0.005, auto: false }
};

// ==========================================
// ИГРОВОЕ СОСТОЯНИЕ
// ==========================================

let gameState = 'menu'; // 'menu', 'playing', 'paused', 'levelComplete', 'gameOver'
let player = null;
let enemies = [];
let items = [];
let currentMap = null;
let mapWidth = 0;
let mapHeight = 0;
let keys = {};
let mouseMovement = { x: 0, y: 0 };
let lastTime = 0;
let levelStartTime = 0;
let shotsFired = 0;
let shotsHit = 0;
let muzzleFlash = 0;
let damageFlash = 0;
let pickupMsg = '';
let pickupMsgTimer = 0;

// ==========================================
// ИНИЦИАЛИЗАЦИЯ УРОВНЯ
// ==========================================

function initLevel(levelNumber) {
  currentMap = levelMaps[levelNumber - 1];
  mapWidth = currentMap[0].length;
  mapHeight = currentMap.length;
  
  // Позиция игрока (находим первую пустую клетку)
  let startX = 2, startY = 2;
  for (let y = 0; y < mapHeight; y++) {
    for (let x = 0; x < mapWidth; x++) {
      if (currentMap[y][x] === 0) {
        startX = x + 0.5;
        startY = y + 0.5;
        break;
      }
    }
    if (startX > 2) break;
  }
  
  player = {
    x: startX,
    y: startY,
    dir: 0, // угол в радианах
    health: 100,
    weapons: [...progress.weapons],
    currentWeapon: progress.weapons[progress.weapons.length - 1] || 'pistol',
    ammo: { ...getInitialAmmo() }
  };
  
  // Заполняем аммуницию для имеющегося оружия
  for (let w of player.weapons) {
    if (!player.ammo[w]) {
      player.ammo[w] = WEAPON_DEFS[w].ammo;
    }
  }
  
  // Создаём врагов
  enemies = [];
  const numEnemies = 5 + levelNumber * 3;
  const types = Object.keys(ENEMY_TYPES);
  for (let i = 0; i < numEnemies; i++) {
    // Выбираем тип в зависимости от уровня
    let typeIndex = Math.min(Math.floor(levelNumber / 2), types.length - 1);
    typeIndex = Math.max(0, typeIndex);
    const type = types[typeIndex] || types[0];
    const enemy = {
      id: i,
      type: type,
      x: 0,
      y: 0,
      health: ENEMY_TYPES[type].health,
      maxHealth: ENEMY_TYPES[type].health,
      alive: true,
      state: 'idle',
      lastFire: 0,
      angle: 0,
      speed: ENEMY_TYPES[type].speed,
      damage: ENEMY_TYPES[type].damage,
      range: ENEMY_TYPES[type].range,
      fireRate: ENEMY_TYPES[type].fireRate,
      accuracy: ENEMY_TYPES[type].accuracy,
      sprite: ENEMY_TYPES[type].sprite
    };
    // Размещаем в случайной пустой клетке подальше от игрока
    let placed = false;
    for (let attempt = 0; attempt < 100; attempt++) {
      const rx = Math.floor(Math.random() * mapWidth);
      const ry = Math.floor(Math.random() * mapHeight);
      if (currentMap[ry][rx] === 0) {
        const dist = Math.sqrt((rx + 0.5 - player.x) ** 2 + (ry + 0.5 - player.y) ** 2);
        if (dist > 5) {
          enemy.x = rx + 0.5;
          enemy.y = ry + 0.5;
          placed = true;
          break;
        }
      }
    }
    if (placed) enemies.push(enemy);
  }
  
  // Предметы
  items = [];
  // Аптечки и патроны
  const numItems = 4 + levelNumber * 2;
  for (let i = 0; i < numItems; i++) {
    let type = Math.random() < 0.5 ? 'health' : 'ammo';
    // С некоторой вероятностью оружие
    if (levelNumber >= 2 && Math.random() < 0.2) {
      const weaponTypes = ['shotgun', 'machinegun', 'sniper'];
      type = weaponTypes[Math.floor(Math.random() * weaponTypes.length)];
    }
    const item = {
      type: type,
      x: 0,
      y: 0,
      collected: false
    };
    let placed = false;
    for (let attempt = 0; attempt < 100; attempt++) {
      const rx = Math.floor(Math.random() * mapWidth);
      const ry = Math.floor(Math.random() * mapHeight);
      if (currentMap[ry][rx] === 0) {
        item.x = rx + 0.5;
        item.y = ry + 0.5;
        placed = true;
        break;
      }
    }
    if (placed) items.push(item);
  }
  
  levelStartTime = performance.now();
  shotsFired = 0;
  shotsHit = 0;
}

function getInitialAmmo() {
  return {
    pistol: WEAPON_DEFS.pistol.ammo,
    shotgun: 0,
    machinegun: 0,
    sniper: 0
  };
}

// ==========================================
// УПРАВЛЕНИЕ ИГРОЙ
// ==========================================

function startNewGame() {
  progress = { ...DEFAULT_PROGRESS };
  saveProgress();
  startLevel(1);
}

function continueGame() {
  if (progress.maxLevelReached > 0) {
    startLevel(progress.currentLevel);
  }
}

function startLevel(levelNumber) {
  initLevel(levelNumber);
  progress.currentLevel = levelNumber;
  if (levelNumber > progress.maxLevelReached) {
    progress.maxLevelReached = levelNumber;
  }
  saveProgress();
  gameState = 'playing';
  hideAllMenus();
  hud.style.display = 'block';
  canvas.requestPointerLock();
  updateHUD();
}

function nextLevel() {
  const next = progress.currentLevel + 1;
  if (next <= levelMaps.length) {
    startLevel(next);
  } else {
    // Все уровни пройдены
    alert('Поздравляем! Вы прошли все уровни!');
    gameState = 'menu';
    showMainMenu();
  }
}

function retryLevel() {
  startLevel(progress.currentLevel);
}

function quitToMenu() {
  gameState = 'menu';
  hideAllMenus();
  showMainMenu();
  document.exitPointerLock();
}

function togglePause() {
  if (gameState === 'playing') {
    gameState = 'paused';
    document.exitPointerLock();
    pauseMenu.style.display = 'block';
  } else if (gameState === 'paused') {
    gameState = 'playing';
    pauseMenu.style.display = 'none';
    canvas.requestPointerLock();
  }
}

function showMainMenu() {
  hideAllMenus();
  mainMenu.style.display = 'block';
  if (progress.maxLevelReached > 1 || progress.totalKills > 0) {
    continueGameBtn.style.display = 'block';
  } else {
    continueGameBtn.style.display = 'none';
  }
}

function hideAllMenus() {
  mainMenu.style.display = 'none';
  settingsMenu.style.display = 'none';
  pauseMenu.style.display = 'none';
  levelComplete.style.display = 'none';
  gameOver.style.display = 'none';
  hud.style.display = 'none';
}

// ==========================================
// ОБРАБОТЧИКИ СОБЫТИЙ
// ==========================================

// Кнопки меню
startGameBtn.addEventListener('click', () => {
  initAudio();
  startNewGame();
});

continueGameBtn.addEventListener('click', () => {
  initAudio();
  continueGame();
});

settingsBtn.addEventListener('click', () => {
  mainMenu.style.display = 'none';
  settingsMenu.style.display = 'block';
});

backFromSettingsBtn.addEventListener('click', () => {
  updateSettingsFromUI();
  settingsMenu.style.display = 'none';
  if (gameState === 'menu') {
    mainMenu.style.display = 'block';
  } else if (gameState === 'paused') {
    pauseMenu.style.display = 'block';
  }
});

resumeBtn.addEventListener('click', togglePause);
settingsFromPauseBtn.addEventListener('click', () => {
  pauseMenu.style.display = 'none';
  settingsMenu.style.display = 'block';
});
quitToMenuBtn.addEventListener('click', quitToMenu);
nextLevelBtn.addEventListener('click', nextLevel);
retryBtn.addEventListener('click', retryLevel);
menuFromDeathBtn.addEventListener('click', quitToMenu);

// Настройки
languageSelect.addEventListener('change', () => {
  settings.language = languageSelect.value;
  saveSettings();
  currentLanguage = settings.language;
  loadLocale(currentLanguage).then(() => {
    updateHUD();
  });
});

sensitivitySlider.addEventListener('input', () => {
  sensitivityValue.textContent = parseFloat(sensitivitySlider.value).toFixed(1);
});
sensitivitySlider.addEventListener('change', updateSettingsFromUI);

volumeSlider.addEventListener('input', () => {
  volumeValue.textContent = parseFloat(volumeSlider.value).toFixed(2);
});
volumeSlider.addEventListener('change', updateSettingsFromUI);

fovSlider.addEventListener('input', () => {
  fovValue.textContent = fovSlider.value;
});
fovSlider.addEventListener('change', updateSettingsFromUI);

qualitySelect.addEventListener('change', updateSettingsFromUI);
bloodToggle.addEventListener('change', updateSettingsFromUI);
minimapToggle.addEventListener('change', updateSettingsFromUI);

// Клавиатура
document.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'Escape' && gameState === 'playing') {
    togglePause();
  }
  if (gameState === 'playing') {
    if (e.code === 'Space') {
      e.preventDefault();
      if (WEAPON_DEFS[player.currentWeapon].auto || e.repeat === false) {
        shoot();
      }
    }
    if (e.code === 'KeyR') {
      reload();
    }
    if (e.code === 'Digit1') switchWeapon('pistol');
    if (e.code === 'Digit2') switchWeapon('shotgun');
    if (e.code === 'Digit3') switchWeapon('machinegun');
    if (e.code === 'Digit4') switchWeapon('sniper');
  }
});

document.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

// Мышь
canvas.addEventListener('click', () => {
  if (gameState === 'playing') {
    canvas.requestPointerLock();
  }
});

document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement === canvas) {
    // Захвачено
  } else {
    if (gameState === 'playing') {
      // Автопауза при потере захвата
      togglePause();
    }
  }
});

document.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement === canvas && gameState === 'playing') {
    mouseMovement.x += e.movementX;
    mouseMovement.y += e.movementY;
  }
});

// ==========================================
// ЛОГИКА ОРУЖИЯ
// ==========================================

function switchWeapon(type) {
  if (player.weapons.includes(type) && player.ammo[type] > 0) {
    player.currentWeapon = type;
    updateHUD();
  } else if (player.weapons.includes(type)) {
    player.currentWeapon = type; // всё равно переключаем, но без патронов
    updateHUD();
  }
}

function reload() {
  const weapon = WEAPON_DEFS[player.currentWeapon];
  const currentAmmo = player.ammo[player.currentWeapon];
  const maxAmmo = weapon.maxAmmo;
  // Упрощённая перезарядка: просто пополняем до максимума, считаем что патроны бесконечны для простоты
  player.ammo[player.currentWeapon] = maxAmmo;
  updateHUD();
}

function shoot() {
  const weapon = WEAPON_DEFS[player.currentWeapon];
  if (player.ammo[player.currentWeapon] <= 0) {
    // Нет патронов
    return;
  }
  player.ammo[player.currentWeapon]--;
  shotsFired++;
  muzzleFlash = 3;
  playSound('shoot');
  
  // Проверяем попадание по врагам
  const spread = weapon.spread;
  const angle = player.dir + (Math.random() - 0.5) * spread;
  const range = 20;
  let hitEnemy = null;
  let minDist = Infinity;
  
  for (let enemy of enemies) {
    if (!enemy.alive) continue;
    const dx = enemy.x - player.x;
    const dy = enemy.y - player.y;
    const dist = Math.sqrt(dx*dx + dy*dy);
    if (dist > range) continue;
    const enemyAngle = Math.atan2(dy, dx);
    let angleDiff = Math.abs(angle - enemyAngle);
    if (angleDiff > Math.PI) angleDiff = Math.PI * 2 - angleDiff;
    // Чем ближе, тем больше шанс попасть
    const hitChance = 1 - (dist / range) * 0.5;
    if (angleDiff < 0.1 && Math.random() < hitChance && dist < minDist) {
      minDist = dist;
      hitEnemy = enemy;
    }
  }
  
  if (hitEnemy) {
    shotsHit++;
    hitEnemy.health -= weapon.damage;
    playSound('hit');
    if (hitEnemy.health <= 0) {
      hitEnemy.alive = false;
      progress.totalKills++;
      saveProgress();
      playSound('enemyDeath');
      showPickupMessage(t('enemy_killed').replace('{enemy}', t('enemy_' + hitEnemy.type)));
    }
    // Эффект крови
    if (settings.blood) {
      // Можно добавить частицы крови, но пока опустим
    }
  }
  
  updateHUD();
  if (checkLevelComplete()) {
    levelCompleteHandler();
  }
}

function checkLevelComplete() {
  return enemies.every(e => !e.alive);
}

function levelCompleteHandler() {
  gameState = 'levelComplete';
  document.exitPointerLock();
  const stats = {
    kills: enemies.length,
    accuracy: shotsFired > 0 ? Math.round((shotsHit / shotsFired) * 100) : 0,
    time: Math.round((performance.now() - levelStartTime) / 1000)
  };
  document.getElementById('level-stats').innerHTML = 
    t('stats_kills').replace('{kills}', stats.kills) + '<br>' +
    t('stats_accuracy').replace('{accuracy}', stats.accuracy) + '<br>' +
    t('stats_time').replace('{time}', stats.time);
  levelComplete.style.display = 'block';
}

// ==========================================
// ОБНОВЛЕНИЕ ИГРОВОГО МИРА
// ==========================================

function updatePlayer(deltaTime) {
  const moveSpeed = 0.1 * deltaTime * 60;
  const rotSpeed = settings.sensitivity * 0.002;
  
  // Поворот
  if (mouseMovement.x !== 0) {
    player.dir += mouseMovement.x * rotSpeed;
    mouseMovement.x = 0;
  }
  if (mouseMovement.y !== 0) {
    mouseMovement.y = 0; // Пока не используем вертикальный поворот
  }
  
  // Движение
  let moveX = 0, moveY = 0;
  if (keys['KeyW']) {
    moveX += Math.cos(player.dir) * moveSpeed;
    moveY += Math.sin(player.dir) * moveSpeed;
  }
  if (keys['KeyS']) {
    moveX -= Math.cos(player.dir) * moveSpeed;
    moveY -= Math.sin(player.dir) * moveSpeed;
  }
  if (keys['KeyA']) {
    moveX += Math.cos(player.dir - Math.PI/2) * moveSpeed;
    moveY += Math.sin(player.dir - Math.PI/2) * moveSpeed;
  }
  if (keys['KeyD']) {
    moveX += Math.cos(player.dir + Math.PI/2) * moveSpeed;
    moveY += Math.sin(player.dir + Math.PI/2) * moveSpeed;
  }
  
  // Коллизии со стенами (по осям)
  const newX = player.x + moveX;
  const newY = player.y + moveY;
  
  // Проверка по X
  const checkX = Math.floor(newX);
  const checkY = Math.floor(player.y);
  if (currentMap[checkY] && currentMap[checkY][checkX] === 0) {
    player.x = newX;
  }
  // Проверка по Y
  const checkX2 = Math.floor(player.x);
  const checkY2 = Math.floor(newY);
  if (currentMap[checkY2] && currentMap[checkY2][checkX2] === 0) {
    player.y = newY;
  }
  
  // Подбор предметов
  for (let item of items) {
    if (item.collected) continue;
    const dist = Math.sqrt((item.x - player.x) ** 2 + (item.y - player.y) ** 2);
    if (dist < 0.5) {
      collectItem(item);
    }
  }
}

function collectItem(item) {
  item.collected = true;
  playSound('pickup');
  if (item.type === 'health') {
    player.health = Math.min(100, player.health + 25);
    showPickupMessage(t('pickup_health'));
  } else if (item.type === 'ammo') {
    // Добавляем патроны текущему оружию
    const weapon = player.currentWeapon;
    player.ammo[weapon] = Math.min(WEAPON_DEFS[weapon].maxAmmo, player.ammo[weapon] + 20);
    showPickupMessage(t('pickup_ammo'));
  } else {
    // Оружие
    const weaponType = item.type;
    if (!player.weapons.includes(weaponType)) {
      player.weapons.push(weaponType);
      player.ammo[weaponType] = WEAPON_DEFS[weaponType].ammo;
      progress.weapons.push(weaponType);
      saveProgress();
      showPickupMessage(t('pickup_weapon').replace('{weapon}', t(WEAPON_DEFS[weaponType].nameKey)));
      // Автопереключение на новое оружие
      player.currentWeapon = weaponType;
    } else {
      // Если уже есть, просто даём патроны
      player.ammo[weaponType] = Math.min(WEAPON_DEFS[weaponType].maxAmmo, player.ammo[weaponType] + WEAPON_DEFS[weaponType].ammo);
      showPickupMessage(t('pickup_ammo'));
    }
  }
  updateHUD();
}

function showPickupMessage(msg) {
  pickupMessage.textContent = msg;
  pickupMessage.style.opacity = 1;
  clearTimeout(pickupMsgTimer);
  pickupMsgTimer = setTimeout(() => {
    pickupMessage.style.opacity = 0;
  }, 2000);
}

function updateEnemies(deltaTime) {
  const now = performance.now();
  for (let enemy of enemies) {
    if (!enemy.alive) continue;
    
    const dx = player.x - enemy.x;
    const dy = player.y - enemy.y;
    const dist = Math.sqrt(dx*dx + dy*dy);
    const angleToPlayer = Math.atan2(dy, dx);
    
    // Линия видимости
    let hasLOS = true;
    // Простая проверка: если расстояние маленькое и нет стены между
    const step = 0.1;
    const steps = Math.ceil(dist / step);
    for (let i = 1; i < steps; i++) {
      const checkX = Math.floor(enemy.x + dx * (i / steps));
      const checkY = Math.floor(enemy.y + dy * (i / steps));
      if (currentMap[checkY] && currentMap[checkY][checkX] !== 0) {
        hasLOS = false;
        break;
      }
    }
    
    if (hasLOS && dist < enemy.range) {
      // Атака
      enemy.state = 'attack';
      enemy.angle = angleToPlayer;
      if (now - enemy.lastFire > enemy.fireRate * 10) {
        enemy.lastFire = now;
        // Враг стреляет
        const hitChance = enemy.accuracy;
        if (Math.random() < hitChance) {
          player.health -= enemy.damage;
          playSound('playerHit');
          damageFlash = 10;
          updateHUD();
          if (player.health <= 0) {
            gameOverHandler();
            return;
          }
        }
      }
      // Подходить ближе
      if (dist > 3) {
        const moveSpeed = enemy.speed * deltaTime * 60;
        const newX = enemy.x + Math.cos(angleToPlayer) * moveSpeed;
        const newY = enemy.y + Math.sin(angleToPlayer) * moveSpeed;
        // Проверка коллизий
        if (currentMap[Math.floor(newY)] && currentMap[Math.floor(newY)][Math.floor(newX)] === 0) {
          enemy.x = newX;
          enemy.y = newY;
        }
      }
    } else if (hasLOS && dist < 10) {
      // Преследование
      enemy.state = 'chase';
      const moveSpeed = enemy.speed * deltaTime * 60;
      const newX = enemy.x + Math.cos(angleToPlayer) * moveSpeed;
      const newY = enemy.y + Math.sin(angleToPlayer) * moveSpeed;
      if (currentMap[Math.floor(newY)] && currentMap[Math.floor(newY)][Math.floor(newX)] === 0) {
        enemy.x = newX;
        enemy.y = newY;
      }
      enemy.angle = angleToPlayer;
    } else {
      // Патрулирование
      enemy.state = 'idle';
      // Случайное блуждание
      if (Math.random() < 0.02) {
        enemy.angle += (Math.random() - 0.5) * 1.5;
      }
      const moveSpeed = enemy.speed * 0.3 * deltaTime * 60;
      const newX = enemy.x + Math.cos(enemy.angle) * moveSpeed;
      const newY = enemy.y + Math.sin(enemy.angle) * moveSpeed;
      if (currentMap[Math.floor(newY)] && currentMap[Math.floor(newY)][Math.floor(newX)] === 0) {
        enemy.x = newX;
        enemy.y = newY;
      }
    }
  }
}

function gameOverHandler() {
  gameState = 'gameOver';
  document.exitPointerLock();
  const stats = {
    kills: enemies.filter(e => !e.alive).length,
    totalKills: progress.totalKills
  };
  document.getElementById('death-stats').innerHTML = 
    t('stats_kills').replace('{kills}', stats.kills) + '<br>' +
    t('stats_kills').replace('{kills}', stats.totalKills);
  gameOver.style.display = 'block';
}

// ==========================================
// РЕНДЕРИНГ
// ==========================================

function render() {
  const width = canvas.width;
  const height = canvas.height;
  
  // Очистка
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, width, height);
  
  if (gameState !== 'playing' && gameState !== 'paused') return;
  
  // Настройки качества
  const quality = settings.quality;
  const fov = settings.fov * Math.PI / 180;
  
  // Пол и потолок (простая заливка для скорости)
  if (quality === 'low') {
    ctx.fillStyle = '#444';
    ctx.fillRect(0, height/2, width, height/2);
    ctx.fillStyle = '#222';
    ctx.fillRect(0, 0, width, height/2);
  } else {
    // Пол и потолок с градиентом (псевдо-текстура)
    const floorGrad = ctx.createLinearGradient(0, height/2, 0, height);
    floorGrad.addColorStop(0, '#555');
    floorGrad.addColorStop(1, '#333');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, height/2, width, height/2);
    
    const ceilGrad = ctx.createLinearGradient(0, 0, 0, height/2);
    ceilGrad.addColorStop(0, '#111');
    ceilGrad.addColorStop(1, '#333');
    ctx.fillStyle = ceilGrad;
    ctx.fillRect(0, 0, width, height/2);
  }
  
  // Raycasting стен
  const numRays = width;
  const zBuffer = new Float32Array(numRays);
  
  for (let x = 0; x < numRays; x++) {
    // Вычисляем направление луча
    const rayAngle = player.dir - fov/2 + (x / numRays) * fov;
    const rayDirX = Math.cos(rayAngle);
    const rayDirY = Math.sin(rayAngle);
    
    // DDA алгоритм
    let mapX = Math.floor(player.x);
    let mapY = Math.floor(player.y);
    
    const deltaDistX = Math.abs(1 / rayDirX);
    const deltaDistY = Math.abs(1 / rayDirY);
    
    let stepX, stepY, sideDistX, sideDistY;
    
    if (rayDirX < 0) {
      stepX = -1;
      sideDistX = (player.x - mapX) * deltaDistX;
    } else {
      stepX = 1;
      sideDistX = (mapX + 1 - player.x) * deltaDistX;
    }
    if (rayDirY < 0) {
      stepY = -1;
      sideDistY = (player.y - mapY) * deltaDistY;
    } else {
      stepY = 1;
      sideDistY = (mapY + 1 - player.y) * deltaDistY;
    }
    
    let hit = false;
    let side = 0;
    let wallType = 0;
    
    while (!hit) {
      if (sideDistX < sideDistY) {
        sideDistX += deltaDistX;
        mapX += stepX;
        side = 0;
      } else {
        sideDistY += deltaDistY;
        mapY += stepY;
        side = 1;
      }
      if (mapX < 0 || mapX >= mapWidth || mapY < 0 || mapY >= mapHeight) {
        // Выход за границу
        wallType = 1;
        hit = true;
      } else if (currentMap[mapY][mapX] > 0) {
        wallType = currentMap[mapY][mapX];
        hit = true;
      }
    }
    
    // Расстояние
    let perpDist;
    if (side === 0) {
      perpDist = (mapX - player.x + (1 - stepX) / 2) / rayDirX;
    } else {
      perpDist = (mapY - player.y + (1 - stepY) / 2) / rayDirY;
    }
    if (perpDist <= 0) perpDist = 0.01;
    
    zBuffer[x] = perpDist;
    
    // Высота стены на экране
    const lineHeight = Math.floor(height / perpDist);
    let drawStart = Math.floor(-lineHeight / 2 + height / 2);
    if (drawStart < 0) drawStart = 0;
    let drawEnd = Math.floor(lineHeight / 2 + height / 2);
    if (drawEnd >= height) drawEnd = height - 1;
    
    // Текстура
    const tex = textures[wallType] || textures[1];
    
    // Координата текстуры
    let wallX;
    if (side === 0) {
      wallX = player.y + perpDist * rayDirY;
    } else {
      wallX = player.x + perpDist * rayDirX;
    }
    wallX -= Math.floor(wallX);
    
    let texX = Math.floor(wallX * tex.width);
    if ((side === 0 && rayDirX > 0) || (side === 1 && rayDirY < 0)) {
      texX = tex.width - texX - 1;
    }
    
    // Рисуем полосу текстуры
    if (quality === 'high') {
      // Полное качество с текстурой
      ctx.drawImage(tex, texX, 0, 1, tex.height, x, drawStart, 1, drawEnd - drawStart + 1);
    } else if (quality === 'medium') {
      // Среднее: уменьшаем разрешение текстуры
      const step = 2;
      const texStep = tex.height / (drawEnd - drawStart + 1);
      let texY = 0;
      for (let y = drawStart; y <= drawEnd; y++) {
        const texYIndex = Math.floor(texY);
        const color = getTexturePixel(tex, texX, texYIndex);
        ctx.fillStyle = color;
        ctx.fillRect(x, y, 1, step);
        texY += texStep * step;
        y += step - 1;
      }
    } else {
      // Низкое: просто цвет в зависимости от типа стены
      const color = getWallColor(wallType, side);
      ctx.fillStyle = color;
      ctx.fillRect(x, drawStart, 1, drawEnd - drawStart + 1);
    }
  }
  
  // Спрайты (враги и предметы)
  renderSprites(zBuffer);
  
  // Оружие
  renderWeapon();
  
  // Мазл флеш
  if (muzzleFlash > 0) {
    ctx.fillStyle = 'rgba(255,255,200,0.8)';
    ctx.beginPath();
    ctx.arc(width/2, height - 80, 20 + Math.random()*10, 0, Math.PI*2);
    ctx.fill();
    muzzleFlash--;
  }
  
  // Эффект урона
  if (damageFlash > 0) {
    damageOverlay.style.opacity = damageFlash / 10;
    damageFlash--;
  } else {
    damageOverlay.style.opacity = 0;
  }
  
  // Миникарта
  if (settings.minimap && gameState === 'playing') {
    renderMinimap();
  }
}

function getTexturePixel(tex, x, y) {
  // Упрощённый способ получить цвет пикселя из канваса текстуры
  const texCtx = tex.getContext('2d');
  const data = texCtx.getImageData(x, y, 1, 1).data;
  return `rgb(${data[0]},${data[1]},${data[2]})`;
}

function getWallColor(wallType, side) {
  const colors = {
    1: side ? '#8B4513' : '#A0522D',
    2: side ? '#666' : '#888',
    3: side ? '#444' : '#666',
    4: side ? '#5a4a3a' : '#6b5b4b',
    5: side ? '#6b4226' : '#8B5A2B',
    6: side ? '#3a3a3a' : '#4a4a4a',
    7: side ? '#444' : '#666'
  };
  return colors[wallType] || '#555';
}

function renderSprites(zBuffer) {
  // Собираем все спрайты
  const sprites = [];
  for (let enemy of enemies) {
    if (!enemy.alive) continue;
    sprites.push({
      x: enemy.x,
      y: enemy.y,
      type: 'enemy',
      sprite: enemySprites[enemy.sprite],
      data: enemy
    });
  }
  for (let item of items) {
    if (item.collected) continue;
    sprites.push({
      x: item.x,
      y: item.y,
      type: 'item',
      sprite: itemSprites[item.type],
      data: item
    });
  }
  
  // Сортировка по расстоянию (дальние рисуются первыми)
  sprites.sort((a, b) => {
    const distA = (a.x - player.x) ** 2 + (a.y - player.y) ** 2;
    const distB = (b.x - player.x) ** 2 + (b.y - player.y) ** 2;
    return distB - distA;
  });
  
  const fov = settings.fov * Math.PI / 180;
  
  for (let spr of sprites) {
    // Положение спрайта относительно игрока
    const dx = spr.x - player.x;
    const dy = spr.y - player.y;
    const dist = Math.sqrt(dx*dx + dy*dy);
    
    // Угол между направлением взгляда и спрайтом
    const spriteAngle = Math.atan2(dy, dx) - player.dir;
    // Нормализуем угол
    let angle = spriteAngle;
    while (angle < -Math.PI) angle += Math.PI * 2;
    while (angle > Math.PI) angle -= Math.PI * 2;
    
    // Если спрайт за спиной, пропускаем
    if (angle < -fov/2 || angle > fov/2) continue;
    
    // Проекция на экран
    const screenX = Math.floor((angle / fov + 0.5) * canvas.width);
    const spriteHeight = Math.floor(canvas.height / dist);
    const spriteWidth = spriteHeight; // квадратный спрайт
    
    // Проверка Z-буфера
    if (zBuffer[Math.floor(screenX)] < dist) continue;
    
    // Рисуем спрайт
    const drawStartY = Math.floor(canvas.height/2 - spriteHeight/2);
    const drawEndY = Math.floor(canvas.height/2 + spriteHeight/2);
    const drawStartX = Math.floor(screenX - spriteWidth/2);
    const drawEndX = Math.floor(screenX + spriteWidth/2);
    
    // Масштабируем спрайт
    ctx.drawImage(spr.sprite, drawStartX, drawStartY, spriteWidth, spriteHeight);
    
    // Полоса здоровья для врагов
    if (spr.type === 'enemy' && spr.data.alive) {
      const healthPercent = spr.data.health / spr.data.maxHealth;
      const barWidth = spriteWidth;
      const barHeight = 5;
      const barX = drawStartX;
      const barY = drawStartY - 10;
      ctx.fillStyle = '#f00';
      ctx.fillRect(barX, barY, barWidth, barHeight);
      ctx.fillStyle = '#0f0';
      ctx.fillRect(barX, barY, barWidth * healthPercent, barHeight);
    }
  }
}

function renderWeapon() {
  const weaponType = player.currentWeapon;
  const sprite = weaponSprites[weaponType];
  if (!sprite) return;
  const width = canvas.width * 0.4;
  const height = width * (sprite.height / sprite.width);
  const x = canvas.width * 0.3;
  const y = canvas.height - height;
  ctx.drawImage(sprite, x, y, width, height);
}

function renderMinimap() {
  const mapSize = 150;
  const scale = mapSize / Math.max(mapWidth, mapHeight);
  minimapCtx.clearRect(0, 0, mapSize, mapSize);
  
  // Стены
  for (let y = 0; y < mapHeight; y++) {
    for (let x = 0; x < mapWidth; x++) {
      if (currentMap[y][x] > 0) {
        minimapCtx.fillStyle = '#888';
        minimapCtx.fillRect(x * scale, y * scale, scale, scale);
      }
    }
  }
  
  // Враги
  for (let enemy of enemies) {
    if (!enemy.alive) continue;
    minimapCtx.fillStyle = '#f00';
    minimapCtx.fillRect(enemy.x * scale - 2, enemy.y * scale - 2, 4, 4);
  }
  
  // Предметы
  for (let item of items) {
    if (item.collected) continue;
    minimapCtx.fillStyle = '#ff0';
    minimapCtx.fillRect(item.x * scale - 2, item.y * scale - 2, 4, 4);
  }
  
  // Игрок
  minimapCtx.fillStyle = '#0f0';
  minimapCtx.beginPath();
  minimapCtx.arc(player.x * scale, player.y * scale, 3, 0, Math.PI*2);
  minimapCtx.fill();
}

function updateHUD() {
  if (!player) return;
  healthBar.style.width = player.health + '%';
  healthText.textContent = Math.ceil(player.health);
  const weapon = WEAPON_DEFS[player.currentWeapon];
  weaponName.textContent = t(weapon.nameKey);
  const ammo = player.ammo[player.currentWeapon];
  const maxAmmo = weapon.maxAmmo;
  ammoText.textContent = `${ammo} / ${maxAmmo}`;
  levelText.textContent = t('level') + ' ' + progress.currentLevel;
  killsText.textContent = t('kills') + ': ' + progress.totalKills;
}

// ==========================================
// ГЛАВНЫЙ ЦИКЛ
// ==========================================

function gameLoop(timestamp) {
  const deltaTime = Math.min((timestamp - lastTime) / 1000, 0.1);
  lastTime = timestamp;
  
  if (gameState === 'playing') {
    updatePlayer(deltaTime);
    updateEnemies(deltaTime);
  }
  
  // Рендеринг всегда, чтобы фон был виден даже в паузе
  render();
  
  requestAnimationFrame(gameLoop);
}

// ==========================================
// ИНИЦИАЛИЗАЦИЯ
// ==========================================

async function init() {
  // Загружаем настройки и прогресс
  loadSettings();
  loadProgress();
  
  // Устанавливаем язык
  currentLanguage = settings.language;
  languageSelect.value = currentLanguage;
  await loadLocale(currentLanguage);
  
  // Применяем настройки к UI
  sensitivitySlider.value = settings.sensitivity;
  sensitivityValue.textContent = settings.sensitivity.toFixed(1);
  volumeSlider.value = settings.volume;
  volumeValue.textContent = settings.volume.toFixed(2);
  fovSlider.value = settings.fov;
  fovValue.textContent = settings.fov;
  qualitySelect.value = settings.quality;
  bloodToggle.checked = settings.blood;
  minimapToggle.checked = settings.minimap;
  
  // Размер канваса
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);
  
  // Показываем главное меню
  showMainMenu();
  
  // Запускаем цикл
  lastTime = performance.now();
  requestAnimationFrame(gameLoop);
}

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}

// Обработка ошибок
window.addEventListener('error', (e) => {
  console.error('Game error:', e.error);
});

// Запуск
init();