// ============ ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ ============
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const minimapCanvas = document.getElementById('minimap');
const minimapCtx = minimapCanvas.getContext('2d');

let gameRunning = false;
let gamePaused = false;
let currentMenu = 'main-menu';
let pointerLocked = false;

// Параметры экрана
let screenWidth = 640;
let screenHeight = 400;
let renderWidth = 640;
let renderHeight = 400;
const TILE_SIZE = 64; // размер тайла в пикселях в мире
const MAP_WIDTH = 32;
const MAP_HEIGHT = 32;
const FOV_ANGLE = Math.PI / 3; // 60 градусов по умолчанию
const PLAYER_RADIUS = 0.25;
const PLAYER_SPEED = 3.0;
const RUN_MULTIPLIER = 1.6;
const MOUSE_SENSITIVITY = 0.002;

// Настройки (по умолчанию)
let settings = {
    language: 'ru',
    sensitivity: 1.0,
    volume: 0.5,
    fov: 90,
    quality: 1.0,
    mouseSensitivity: 0.002
};

// Локализация (будет загружена из locale.json)
let locale = {};

// Игровое состояние
let player = {
    x: 2.5,
    y: 2.5,
    angle: 0,
    health: 100,
    maxHealth: 100,
    armor: 0,
    maxArmor: 100,
    money: 0,
    xp: 0,
    level: 1,
    weapons: {
        pistol: { owned: true, ammo: 48 },
        smg: { owned: false, ammo: 0 },
        shotgun: { owned: false, ammo: 0 },
        rifle: { owned: false, ammo: 0 },
        sniper: { owned: false, ammo: 0 }
    },
    currentWeapon: 'pistol',
    kills: 0,
    totalKills: 0
};

// Типы оружия
const WEAPONS = {
    pistol: {
        name: 'Pistol',
        damage: 25,
        fireRate: 0.4, // выстрелов в секунду
        reloadTime: 1.5,
        ammoType: 'pistol',
        magSize: 12,
        currentAmmo: 12,
        maxAmmo: 48,
        spread: 0.02,
        auto: false,
        cost: 0
    },
    smg: {
        name: 'SMG',
        damage: 15,
        fireRate: 10,
        reloadTime: 2.0,
        ammoType: 'smg',
        magSize: 30,
        currentAmmo: 30,
        maxAmmo: 120,
        spread: 0.05,
        auto: true,
        cost: 500
    },
    shotgun: {
        name: 'Shotgun',
        damage: 30,
        fireRate: 1.0,
        reloadTime: 2.5,
        ammoType: 'shotgun',
        magSize: 6,
        currentAmmo: 6,
        maxAmmo: 30,
        spread: 0.15,
        pellets: 5,
        auto: false,
        cost: 800
    },
    rifle: {
        name: 'Rifle',
        damage: 40,
        fireRate: 5,
        reloadTime: 2.2,
        ammoType: 'rifle',
        magSize: 20,
        currentAmmo: 20,
        maxAmmo: 80,
        spread: 0.01,
        auto: true,
        cost: 1200
    },
    sniper: {
        name: 'Sniper',
        damage: 80,
        fireRate: 0.8,
        reloadTime: 3.0,
        ammoType: 'sniper',
        magSize: 5,
        currentAmmo: 5,
        maxAmmo: 20,
        spread: 0.002,
        auto: false,
        cost: 2000
    }
};

// Текущее состояние оружия
let weaponState = {
    isReloading: false,
    reloadTimer: 0,
    fireTimer: 0,
    shotAnim: 0
};

// Массив текстур стен (генерируются)
let wallTextures = [];

// Спрайты врагов
let enemySprites = {};

// Спрайты оружия
let weaponSprites = {};

// Текущая карта
let map = [];
let enemies = [];
let items = [];
let levelNum = 1;
let levelEnemiesTotal = 0;

// Входные данные
const keys = {};
let mouseMovementX = 0;
let mouseDown = false;

// Звуковой контекст
let audioCtx = null;
let audioEnabled = true;

// ============ ЗАГРУЗКА ЛОКАЛИЗАЦИИ ============
async function loadLocale() {
    try {
        const response = await fetch('locale.json');
        locale = await response.json();
    } catch (e) {
        console.error('Failed to load locale.json, using fallback', e);
        // Фолбэк - минимальный русский
        locale = {
            ru: {
                'start': 'Начать игру',
                'continue': 'Продолжить',
                'settings': 'Настройки',
                'about': 'Об игре',
                'back': 'Назад',
                'resume': 'Продолжить',
                'save_quit': 'Сохранить и выйти',
                'quit': 'Выйти без сохранения',
                'level_complete': 'Уровень пройден!',
                'next_level': 'Следующий уровень',
                'game_over': 'Вы погибли',
                'respawn': 'Возродиться',
                'main_menu': 'В главное меню',
                'shop': 'Магазин',
                'hp': 'Здоровье',
                'ammo': 'Патроны',
                'money': 'Деньги',
                'xp': 'Опыт',
                'level': 'Уровень',
                'weapon': 'Оружие',
                'kills': 'Убийств'
            }
        };
    }
    applyLocale();
}

function translate(key) {
    const lang = settings.language;
    if (locale[lang] && locale[lang][key]) return locale[lang][key];
    if (locale.ru && locale.ru[key]) return locale.ru[key];
    return key;
}

function applyLocale() {
    // Обновляем тексты в интерфейсе
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        el.textContent = translate(key);
    });
    // Обновляем кнопки меню
    document.getElementById('btn-start').textContent = translate('start');
    document.getElementById('btn-continue').textContent = translate('continue');
    document.getElementById('btn-settings').textContent = translate('settings');
    document.getElementById('btn-about').textContent = translate('about');
    document.getElementById('btn-back').textContent = translate('back');
    document.getElementById('btn-resume').textContent = translate('resume');
    document.getElementById('btn-pause-settings').textContent = translate('settings');
    document.getElementById('btn-save-quit').textContent = translate('save_quit');
    document.getElementById('btn-quit').textContent = translate('quit');
    document.getElementById('btn-shop-next').textContent = translate('next_level');
    document.getElementById('btn-next-level').textContent = translate('next_level');
    document.getElementById('btn-respawn').textContent = translate('respawn');
    document.getElementById('btn-main-menu').textContent = translate('main_menu');
    document.getElementById('btn-about-back').textContent = translate('back');
}

// ============ ГЕНЕРАЦИЯ ТЕКСТУР ============
function generateTexture(type) {
    const size = 64;
    const texCanvas = document.createElement('canvas');
    texCanvas.width = size;
    texCanvas.height = size;
    const tctx = texCanvas.getContext('2d');

    switch(type) {
        case 1: // Кирпичная стена
            tctx.fillStyle = '#8B4513';
            tctx.fillRect(0, 0, size, size);
            // Рисуем кирпичи
            const brickH = 8;
            const brickW = 16;
            for (let row = 0; row < size / brickH; row++) {
                const offset = (row % 2) * (brickW / 2);
                for (let col = -1; col < size / brickW + 1; col++) {
                    const x = col * brickW + offset;
                    const y = row * brickH;
                    tctx.fillStyle = `rgb(${120 + Math.random()*30}, ${60 + Math.random()*20}, ${30 + Math.random()*10})`;
                    tctx.fillRect(x, y, brickW - 1, brickH - 1);
                    tctx.strokeStyle = '#3A1F0A';
                    tctx.strokeRect(x, y, brickW - 1, brickH - 1);
                }
            }
            break;
        case 2: // Металлическая стена
            tctx.fillStyle = '#555';
            tctx.fillRect(0, 0, size, size);
            for (let i = 0; i < size; i += 4) {
                tctx.fillStyle = `rgba(100,100,100,${0.2 + Math.random()*0.3})`;
                tctx.fillRect(0, i, size, 2);
            }
            // Заклёпки
            for (let x = 8; x < size; x += 16) {
                for (let y = 8; y < size; y += 16) {
                    tctx.beginPath();
                    tctx.arc(x, y, 2, 0, Math.PI*2);
                    tctx.fillStyle = '#888';
                    tctx.fill();
                    tctx.strokeStyle = '#333';
                    tctx.stroke();
                }
            }
            break;
        case 3: // Бетонная стена
            tctx.fillStyle = '#808080';
            tctx.fillRect(0, 0, size, size);
            // Добавляем шум
            for (let i = 0; i < size*size; i++) {
                const x = Math.floor(Math.random() * size);
                const y = Math.floor(Math.random() * size);
                tctx.fillStyle = `rgba(150,150,150,${Math.random()*0.3})`;
                tctx.fillRect(x, y, 1, 1);
            }
            break;
        case 4: // Деревянная стена
            tctx.fillStyle = '#A0522D';
            tctx.fillRect(0, 0, size, size);
            for (let y = 0; y < size; y += 8) {
                tctx.fillStyle = `rgb(${130 + Math.random()*20}, ${80 + Math.random()*10}, ${50 + Math.random()*10})`;
                tctx.fillRect(0, y, size, 7);
                tctx.strokeStyle = '#5C3317';
                tctx.strokeRect(0, y, size, 7);
            }
            break;
        default:
            tctx.fillStyle = '#333';
            tctx.fillRect(0, 0, size, size);
    }
    return texCanvas;
}

// ============ ГЕНЕРАЦИЯ СПРАЙТОВ ============
function generateEnemySprite(type, frame) {
    const width = 32;
    const height = 64;
    const sprCanvas = document.createElement('canvas');
    sprCanvas.width = width;
    sprCanvas.height = height;
    const sctx = sprCanvas.getContext('2d');
    sctx.imageSmoothingEnabled = false;

    // Цвет формы зависит от типа
    let bodyColor, headColor, weaponColor;
    switch(type) {
        case 'fsb': bodyColor = '#2E8B57'; headColor = '#FFDAB9'; weaponColor = '#333'; break;
        case 'gru': bodyColor = '#6B8E23'; headColor = '#FFE4B5'; weaponColor = '#555'; break;
        case 'fbi': bodyColor = '#4169E1'; headColor = '#F5DEB3'; weaponColor = '#222'; break;
        case 'cia': bodyColor = '#800020'; headColor = '#FFC0CB'; weaponColor = '#111'; break;
        default: bodyColor = '#888'; headColor = '#ccc'; weaponColor = '#333';
    }

    // Анимации: 0 = стоя, 1 = шаг1, 2 = шаг2, 3 = стрельба, 4 = смерть1, 5 = смерть2
    if (frame === 4 || frame === 5) {
        // Смерть - падает
        sctx.save();
        if (frame === 5) sctx.translate(0, 20);
        // Тело лежит
        sctx.fillStyle = bodyColor;
        sctx.fillRect(4, height-20, 24, 16);
        sctx.fillStyle = headColor;
        sctx.beginPath();
        sctx.arc(16, height-20, 8, 0, Math.PI*2);
        sctx.fill();
        sctx.restore();
        return sprCanvas;
    }

    // Туловище
    sctx.fillStyle = bodyColor;
    sctx.fillRect(8, 24, 16, 24);

    // Голова
    sctx.fillStyle = headColor;
    sctx.beginPath();
    sctx.arc(16, 16, 10, 0, Math.PI*2);
    sctx.fill();

    // Руки
    sctx.fillStyle = bodyColor;
    if (frame === 3) {
        // Руки подняты для стрельбы
        sctx.fillRect(4, 24, 4, 12);
        sctx.fillRect(24, 24, 4, 12);
        // Оружие
        sctx.fillStyle = weaponColor;
        sctx.fillRect(2, 20, 28, 4);
    } else {
        // Руки вдоль тела
        sctx.fillRect(4, 26, 4, 16);
        sctx.fillRect(24, 26, 4, 16);
        // Оружие в руке
        sctx.fillStyle = weaponColor;
        sctx.fillRect(2, 34, 8, 3);
    }

    // Ноги
    sctx.fillStyle = '#2F2F2F';
    if (frame === 1) {
        sctx.fillRect(6, 48, 6, 16);
        sctx.fillRect(20, 48, 6, 16);
    } else if (frame === 2) {
        sctx.fillRect(6, 48, 6, 14);
        sctx.fillRect(20, 48, 6, 14);
    } else {
        sctx.fillRect(8, 48, 6, 16);
        sctx.fillRect(18, 48, 6, 16);
    }

    // Глаза (для FSB и ЦРУ)
    if (type === 'fsb' || type === 'cia') {
        sctx.fillStyle = '#000';
        sctx.fillRect(12, 14, 3, 3);
        sctx.fillRect(18, 14, 3, 3);
    }
    return sprCanvas;
}

function generateWeaponSprite(type) {
    const width = 320;
    const height = 200;
    const wCanvas = document.createElement('canvas');
    wCanvas.width = width;
    wCanvas.height = height;
    const wctx = wCanvas.getContext('2d');

    wctx.save();
    wctx.translate(width/2, height);
    switch(type) {
        case 'pistol':
            wctx.fillStyle = '#222';
            wctx.fillRect(-15, -40, 30, 15);
            wctx.fillRect(-10, -25, 10, 15);
            wctx.fillStyle = '#555';
            wctx.fillRect(-5, -35, 5, 10);
            break;
        case 'smg':
            wctx.fillStyle = '#333';
            wctx.fillRect(-25, -35, 50, 12);
            wctx.fillRect(-15, -23, 15, 15);
            wctx.fillStyle = '#555';
            wctx.fillRect(-8, -30, 8, 6);
            wctx.fillRect(-20, -40, 4, 10);
            break;
        case 'shotgun':
            wctx.fillStyle = '#4A2F1D';
            wctx.fillRect(-20, -60, 40, 10);
            wctx.fillRect(-15, -50, 20, 15);
            wctx.fillStyle = '#666';
            wctx.fillRect(-10, -55, 6, 8);
            break;
        case 'rifle':
            wctx.fillStyle = '#2F4F4F';
            wctx.fillRect(-30, -45, 60, 12);
            wctx.fillRect(-20, -33, 20, 20);
            wctx.fillStyle = '#555';
            wctx.fillRect(-10, -40, 10, 6);
            wctx.fillRect(-28, -50, 4, 12);
            break;
        case 'sniper':
            wctx.fillStyle = '#1A1A1A';
            wctx.fillRect(-35, -50, 70, 10);
            wctx.fillRect(-25, -40, 25, 25);
            wctx.fillStyle = '#444';
            wctx.fillRect(-12, -45, 12, 6);
            wctx.fillRect(-32, -55, 5, 15);
            break;
    }
    wctx.restore();
    return wCanvas;
}

// ============ ГЕНЕРАЦИЯ УРОВНЯ ============
function generateLevel(level) {
    // Генерация карты комнат
    map = [];
    for (let y = 0; y < MAP_HEIGHT; y++) {
        map[y] = [];
        for (let x = 0; x < MAP_WIDTH; x++) {
            map[y][x] = 1; // стена по умолчанию
        }
    }

    // Создаём комнаты
    const rooms = [];
    const roomCount = Math.min(5 + level, 10);
    for (let i = 0; i < roomCount; i++) {
        const w = 4 + Math.floor(Math.random() * 6);
        const h = 4 + Math.floor(Math.random() * 6);
        const x = 2 + Math.floor(Math.random() * (MAP_WIDTH - w - 4));
        const y = 2 + Math.floor(Math.random() * (MAP_HEIGHT - h - 4));
        rooms.push({x, y, w, h});
        // Вырезаем комнату
        for (let ry = y; ry < y + h; ry++) {
            for (let rx = x; rx < x + w; rx++) {
                map[ry][rx] = 0;
            }
        }
    }

    // Соединяем комнаты коридорами
    for (let i = 0; i < rooms.length - 1; i++) {
        const r1 = rooms[i];
        const r2 = rooms[i + 1];
        const cx1 = Math.floor(r1.x + r1.w / 2);
        const cy1 = Math.floor(r1.y + r1.h / 2);
        const cx2 = Math.floor(r2.x + r2.w / 2);
        const cy2 = Math.floor(r2.y + r2.h / 2);
        // Горизонтальный коридор
        const minX = Math.min(cx1, cx2);
        const maxX = Math.max(cx1, cx2);
        for (let x = minX; x <= maxX; x++) {
            map[cy1][x] = 0;
        }
        // Вертикальный коридор
        const minY = Math.min(cy1, cy2);
        const maxY = Math.max(cy1, cy2);
        for (let y = minY; y <= maxY; y++) {
            map[y][cx2] = 0;
        }
    }

    // Размещаем врагов
    enemies = [];
    const enemyTypes = ['fsb', 'gru', 'fbi', 'cia'];
    const count = 5 + level * 2;
    levelEnemiesTotal = count;
    for (let i = 0; i < count; i++) {
        let ex, ey;
        do {
            ex = Math.floor(Math.random() * MAP_WIDTH);
            ey = Math.floor(Math.random() * MAP_HEIGHT);
        } while (map[ey][ex] !== 0 || (Math.abs(ex - player.x) < 2 && Math.abs(ey - player.y) < 2));
        const type = enemyTypes[Math.floor(Math.random() * (Math.min(level, enemyTypes.length)))];
        const health = type === 'gru' ? 120 : type === 'fbi' ? 80 : type === 'cia' ? 60 : 100;
        enemies.push({
            x: ex + 0.5,
            y: ey + 0.5,
            type,
            health,
            maxHealth: health,
            speed: type === 'cia' ? 2.5 : type === 'gru' ? 1.5 : 2.0,
            damage: type === 'gru' ? 15 : type === 'fbi' ? 10 : type === 'cia' ? 8 : 12,
            attackRange: 10,
            attackCooldown: 0,
            state: 'idle',
            stateTimer: 0,
            frame: 0,
            animationTimer: 0,
            alertness: 0,
            lastKnownPlayerX: 0,
            lastKnownPlayerY: 0
        });
    }

    // Размещаем предметы
    items = [];
    const itemCount = 3 + level;
    for (let i = 0; i < itemCount; i++) {
        let ix, iy;
        do {
            ix = Math.floor(Math.random() * MAP_WIDTH);
            iy = Math.floor(Math.random() * MAP_HEIGHT);
        } while (map[iy][ix] !== 0);
        const roll = Math.random();
        let type = 'health';
        if (roll < 0.4) type = 'health';
        else if (roll < 0.7) type = 'ammo';
        else type = 'money';
        items.push({
            x: ix + 0.5,
            y: iy + 0.5,
            type,
            amount: type === 'health' ? 25 : type === 'ammo' ? 20 : 50,
            taken: false
        });
    }

    // Устанавливаем игрока в первой комнате
    if (rooms.length > 0) {
        player.x = rooms[0].x + rooms[0].w / 2;
        player.y = rooms[0].y + rooms[0].h / 2;
    } else {
        player.x = MAP_WIDTH / 2;
        player.y = MAP_HEIGHT / 2;
    }
    player.angle = Math.PI / 2;
}

// ============ ЗВУКОВЫЕ ЭФФЕКТЫ ============
function initAudio() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
}

function playSound(type) {
    if (!audioEnabled || !audioCtx || settings.volume <= 0) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    gain.gain.value = settings.volume * 0.2;
    switch(type) {
        case 'shoot':
            osc.type = 'square';
            osc.frequency.setValueAtTime(800, audioCtx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(200, audioCtx.currentTime + 0.1);
            gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.1);
            osc.start();
            osc.stop(audioCtx.currentTime + 0.1);
            break;
        case 'hit':
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(200, audioCtx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(50, audioCtx.currentTime + 0.2);
            gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.2);
            osc.start();
            osc.stop(audioCtx.currentTime + 0.2);
            break;
        case 'reload':
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(300, audioCtx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(150, audioCtx.currentTime + 0.3);
            gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.3);
            osc.start();
            osc.stop(audioCtx.currentTime + 0.3);
            break;
        case 'pickup':
            osc.type = 'sine';
            osc.frequency.setValueAtTime(600, audioCtx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(1200, audioCtx.currentTime + 0.15);
            gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.15);
            osc.start();
            osc.stop(audioCtx.currentTime + 0.15);
            break;
    }
}

// ============ УПРАВЛЕНИЕ ============
function setupEventListeners() {
    // Клавиатура
    document.addEventListener('keydown', (e) => {
        keys[e.code] = true;
        if (e.code === 'KeyP' && gameRunning && !gamePaused) {
            pauseGame();
        }
        if (e.code === 'Escape' && pointerLocked) {
            document.exitPointerLock();
        }
        // Переключение оружия
        if (gameRunning && !gamePaused) {
            if (e.code === 'Digit1') switchWeapon('pistol');
            if (e.code === 'Digit2' && player.weapons.smg.owned) switchWeapon('smg');
            if (e.code === 'Digit3' && player.weapons.shotgun.owned) switchWeapon('shotgun');
            if (e.code === 'Digit4' && player.weapons.rifle.owned) switchWeapon('rifle');
            if (e.code === 'Digit5' && player.weapons.sniper.owned) switchWeapon('sniper');
            if (e.code === 'KeyR') reloadWeapon();
        }
    });
    document.addEventListener('keyup', (e) => {
        keys[e.code] = false;
    });

    // Мышь
    canvas.addEventListener('click', () => {
        if (!pointerLocked && gameRunning && !gamePaused) {
            canvas.requestPointerLock();
        }
    });
    document.addEventListener('pointerlockchange', () => {
        pointerLocked = document.pointerLockElement === canvas;
    });
    document.addEventListener('mousemove', (e) => {
        if (pointerLocked && gameRunning && !gamePaused) {
            mouseMovementX += e.movementX * settings.mouseSensitivity * settings.sensitivity;
        }
    });
    document.addEventListener('mousedown', (e) => {
        if (pointerLocked && gameRunning && !gamePaused && e.button === 0) {
            mouseDown = true;
        }
    });
    document.addEventListener('mouseup', (e) => {
        if (e.button === 0) mouseDown = false;
    });

    // Кнопки меню
    document.getElementById('btn-start').addEventListener('click', () => {
        startGame();
    });
    document.getElementById('btn-continue').addEventListener('click', () => {
        loadGame();
        startGameFromSave();
    });
    document.getElementById('btn-settings').addEventListener('click', () => {
        showMenu('settings-menu');
    });
    document.getElementById('btn-about').addEventListener('click', () => {
        showMenu('about-menu');
    });
    document.getElementById('btn-back').addEventListener('click', () => {
        showMenu('main-menu');
    });
    document.getElementById('btn-resume').addEventListener('click', () => {
        resumeGame();
    });
    document.getElementById('btn-pause-settings').addEventListener('click', () => {
        showMenu('settings-menu');
    });
    document.getElementById('btn-save-quit').addEventListener('click', () => {
        saveGame();
        quitToMenu();
    });
    document.getElementById('btn-quit').addEventListener('click', () => {
        quitToMenu();
    });
    document.getElementById('btn-shop-next').addEventListener('click', () => {
        nextLevel();
    });
    document.getElementById('btn-next-level').addEventListener('click', () => {
        nextLevel();
    });
    document.getElementById('btn-respawn').addEventListener('click', () => {
        respawn();
    });
    document.getElementById('btn-main-menu').addEventListener('click', () => {
        quitToMenu();
    });
    document.getElementById('btn-about-back').addEventListener('click', () => {
        showMenu('main-menu');
    });

    // Настройки
    document.getElementById('lang-select').addEventListener('change', (e) => {
        settings.language = e.target.value;
        saveSettings();
        applyLocale();
    });
    document.getElementById('sensitivity').addEventListener('input', (e) => {
        settings.sensitivity = parseFloat(e.target.value);
        document.getElementById('sensitivity-value').textContent = settings.sensitivity.toFixed(1);
        saveSettings();
    });
    document.getElementById('volume').addEventListener('input', (e) => {
        settings.volume = parseFloat(e.target.value);
        document.getElementById('volume-value').textContent = settings.volume.toFixed(1);
        saveSettings();
    });
    document.getElementById('fov').addEventListener('input', (e) => {
        settings.fov = parseInt(e.target.value);
        document.getElementById('fov-value').textContent = settings.fov + '°';
        updateFOV();
        saveSettings();
    });
    document.getElementById('quality').addEventListener('change', (e) => {
        settings.quality = parseFloat(e.target.value);
        updateResolution();
        saveSettings();
    });
}

// ============ НАСТРОЙКИ ============
function loadSettings() {
    const saved = localStorage.getItem('fps_cleaner_settings');
    if (saved) {
        try {
            settings = JSON.parse(saved);
        } catch(e) {}
    }
    // Применяем к UI
    document.getElementById('lang-select').value = settings.language;
    document.getElementById('sensitivity').value = settings.sensitivity;
    document.getElementById('sensitivity-value').textContent = settings.sensitivity.toFixed(1);
    document.getElementById('volume').value = settings.volume;
    document.getElementById('volume-value').textContent = settings.volume.toFixed(1);
    document.getElementById('fov').value = settings.fov;
    document.getElementById('fov-value').textContent = settings.fov + '°';
    document.getElementById('quality').value = settings.quality;
    updateFOV();
    updateResolution();
}

function saveSettings() {
    localStorage.setItem('fps_cleaner_settings', JSON.stringify(settings));
}

function updateFOV() {
    // FOV изменяется в рендере
}

function updateResolution() {
    renderWidth = Math.floor(screenWidth * settings.quality);
    renderHeight = Math.floor(screenHeight * settings.quality);
    canvas.width = renderWidth;
    canvas.height = renderHeight;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
}

// ============ МЕНЮ ============
function showMenu(menuId) {
    document.querySelectorAll('.menu').forEach(m => m.style.display = 'none');
    document.getElementById(menuId).style.display = 'block';
    currentMenu = menuId;
    if (menuId === 'main-menu') {
        const hasSave = localStorage.getItem('fps_cleaner_save');
        document.getElementById('btn-continue').style.display = hasSave ? 'block' : 'none';
    }
    if (menuId === 'settings-menu' && !gamePaused && gameRunning) {
        // если открыли настройки во время игры, ставим паузу
        pauseGame();
    }
}

function quitToMenu() {
    gameRunning = false;
    gamePaused = false;
    pointerLocked = false;
    if (document.pointerLockElement) document.exitPointerLock();
    showMenu('main-menu');
}

function pauseGame() {
    if (!gameRunning) return;
    gamePaused = true;
    document.exitPointerLock();
    showMenu('pause-menu');
}

function resumeGame() {
    gamePaused = false;
    showMenu('none');
    canvas.requestPointerLock();
}

function startGame() {
    // Сбрасываем состояние
    player = {
        x: 2.5,
        y: 2.5,
        angle: Math.PI/2,
        health: 100,
        maxHealth: 100,
        armor: 0,
        maxArmor: 100,
        money: 0,
        xp: 0,
        level: 1,
        weapons: {
            pistol: { owned: true, ammo: 48 },
            smg: { owned: false, ammo: 0 },
            shotgun: { owned: false, ammo: 0 },
            rifle: { owned: false, ammo: 0 },
            sniper: { owned: false, ammo: 0 }
        },
        currentWeapon: 'pistol',
        kills: 0,
        totalKills: 0
    };
    levelNum = 1;
    generateLevel(1);
    weaponState = { isReloading: false, reloadTimer: 0, fireTimer: 0, shotAnim: 0 };
    gameRunning = true;
    gamePaused = false;
    showMenu('none');
    canvas.requestPointerLock();
    saveGame(); // автосохранение при старте
}

function startGameFromSave() {
    gameRunning = true;
    gamePaused = false;
    showMenu('none');
    canvas.requestPointerLock();
}

function respawn() {
    player.health = player.maxHealth;
    player.armor = 0;
    // Возвращаем на текущий уровень
    generateLevel(levelNum);
    gameRunning = true;
    gamePaused = false;
    showMenu('none');
    canvas.requestPointerLock();
}

function nextLevel() {
    levelNum++;
    generateLevel(levelNum);
    gameRunning = true;
    gamePaused = false;
    showMenu('none');
    canvas.requestPointerLock();
    saveGame();
}

// ============ МАГАЗИН ============
function openShop() {
    gamePaused = true;
    document.exitPointerLock();
    showMenu('shop-menu');
    updateShopUI();
}

function updateShopUI() {
    const shopDiv = document.getElementById('shop-items');
    shopDiv.innerHTML = '';
    const weaponsList = ['pistol', 'smg', 'shotgun', 'rifle', 'sniper'];
    for (const w of weaponsList) {
        const info = WEAPONS[w];
        if (!player.weapons[w].owned && info.cost > 0) {
            const row = document.createElement('div');
            row.className = 'shop-item';
            row.innerHTML = `<span>${info.name} - $${info.cost}</span>`;
            const btn = document.createElement('button');
            btn.textContent = 'Купить';
            btn.addEventListener('click', () => buyWeapon(w));
            row.appendChild(btn);
            shopDiv.appendChild(row);
        }
    }
    // Покупка патронов
    for (const w of weaponsList) {
        if (player.weapons[w].owned) {
            const ammoCost = Math.ceil(WEAPONS[w].maxAmmo * 0.5);
            const row = document.createElement('div');
            row.className = 'shop-item';
            row.innerHTML = `<span>Патроны для ${WEAPONS[w].name} (макс) - $${ammoCost}</span>`;
            const btn = document.createElement('button');
            btn.textContent = 'Купить';
            btn.addEventListener('click', () => buyAmmo(w));
            row.appendChild(btn);
            shopDiv.appendChild(row);
        }
    }
    // Броня
    const armorCost = 200;
    const armorRow = document.createElement('div');
    armorRow.className = 'shop-item';
    armorRow.innerHTML = `<span>Броня (полная) - $${armorCost}</span>`;
    const armorBtn = document.createElement('button');
    armorBtn.textContent = 'Купить';
    armorBtn.addEventListener('click', () => buyArmor());
    armorRow.appendChild(armorBtn);
    shopDiv.appendChild(armorRow);

    document.getElementById('shop-money').textContent = `Деньги: $${player.money}`;
}

function buyWeapon(type) {
    const cost = WEAPONS[type].cost;
    if (player.money >= cost) {
        player.money -= cost;
        player.weapons[type].owned = true;
        player.weapons[type].ammo = WEAPONS[type].maxAmmo;
        WEAPONS[type].currentAmmo = WEAPONS[type].magSize;
        playSound('pickup');
        updateShopUI();
        saveGame();
    }
}

function buyAmmo(type) {
    const cost = Math.ceil(WEAPONS[type].maxAmmo * 0.5);
    if (player.money >= cost) {
        player.money -= cost;
        player.weapons[type].ammo = WEAPONS[type].maxAmmo;
        playSound('pickup');
        updateShopUI();
        saveGame();
    }
}

function buyArmor() {
    if (player.money >= 200) {
        player.money -= 200;
        player.armor = player.maxArmor;
        playSound('pickup');
        updateShopUI();
        saveGame();
    }
}

// ============ ЛОГИКА ИГРЫ ============
function updatePlayer(deltaTime) {
    // Поворот
    player.angle += mouseMovementX;
    mouseMovementX = 0;

    // Движение
    let moveX = 0, moveY = 0;
    if (keys['KeyW'] || keys['ArrowUp']) {
        moveX += Math.cos(player.angle) * PLAYER_SPEED * deltaTime;
        moveY += Math.sin(player.angle) * PLAYER_SPEED * deltaTime;
    }
    if (keys['KeyS'] || keys['ArrowDown']) {
        moveX -= Math.cos(player.angle) * PLAYER_SPEED * deltaTime;
        moveY -= Math.sin(player.angle) * PLAYER_SPEED * deltaTime;
    }
    if (keys['KeyA'] || keys['ArrowLeft']) {
        moveX += Math.cos(player.angle - Math.PI/2) * PLAYER_SPEED * deltaTime;
        moveY += Math.sin(player.angle - Math.PI/2) * PLAYER_SPEED * deltaTime;
    }
    if (keys['KeyD'] || keys['ArrowRight']) {
        moveX += Math.cos(player.angle + Math.PI/2) * PLAYER_SPEED * deltaTime;
        moveY += Math.sin(player.angle + Math.PI/2) * PLAYER_SPEED * deltaTime;
    }
    if (keys['ShiftLeft'] || keys['ShiftRight']) {
        moveX *= RUN_MULTIPLIER;
        moveY *= RUN_MULTIPLIER;
    }

    // Проверка столкновений
    const newX = player.x + moveX;
    const newY = player.y + moveY;
    if (!isWall(newX, player.y)) player.x = newX;
    if (!isWall(player.x, newY)) player.y = newY;
    player.x = Math.max(0.5, Math.min(MAP_WIDTH - 0.5, player.x));
    player.y = Math.max(0.5, Math.min(MAP_HEIGHT - 0.5, player.y));

    // Оружие
    if (weaponState.isReloading) {
        weaponState.reloadTimer -= deltaTime;
        if (weaponState.reloadTimer <= 0) {
            finishReload();
        }
    } else {
        if (weaponState.fireTimer > 0) weaponState.fireTimer -= deltaTime;
        if (weaponState.shotAnim > 0) weaponState.shotAnim -= deltaTime * 10;
    }

    // Стрельба
    if (mouseDown && !weaponState.isReloading && weaponState.fireTimer <= 0) {
        fireWeapon();
    }

    // Подбор предметов
    checkItemPickup();
}

function isWall(x, y) {
    const mapX = Math.floor(x);
    const mapY = Math.floor(y);
    if (mapX < 0 || mapX >= MAP_WIDTH || mapY < 0 || mapY >= MAP_HEIGHT) return true;
    return map[mapY][mapX] !== 0;
}

function updateEnemies(deltaTime) {
    for (const enemy of enemies) {
        if (enemy.health <= 0) continue;
        const dx = player.x - enemy.x;
        const dy = player.y - enemy.y;
        const dist = Math.sqrt(dx*dx + dy*dy);
        const angleToPlayer = Math.atan2(dy, dx);
        let angleDiff = angleToPlayer - enemy.angle;
        // Нормализуем
        while (angleDiff > Math.PI) angleDiff -= 2*Math.PI;
        while (angleDiff < -Math.PI) angleDiff += 2*Math.PI;

        // Обновление состояния
        enemy.attackCooldown -= deltaTime;
        enemy.stateTimer -= deltaTime;

        // Обнаружение игрока
        if (dist < enemy.attackRange && Math.abs(angleDiff) < 1.2 && hasLineOfSight(enemy.x, enemy.y, player.x, player.y)) {
            enemy.state = 'attack';
            enemy.alertness = 1;
            enemy.lastKnownPlayerX = player.x;
            enemy.lastKnownPlayerY = player.y;
        } else if (enemy.alertness > 0.5) {
            enemy.state = 'chase';
            enemy.lastKnownPlayerX = player.x;
            enemy.lastKnownPlayerY = player.y;
        } else {
            enemy.state = 'idle';
        }

        // Действия по состоянию
        if (enemy.state === 'idle') {
            // Случайное блуждание
            if (enemy.stateTimer <= 0) {
                enemy.stateTimer = 2 + Math.random() * 3;
                enemy.moveAngle = Math.random() * Math.PI * 2;
                enemy.speed = 1.0;
            }
            moveEnemy(enemy, enemy.moveAngle, enemy.speed * deltaTime);
            enemy.animationTimer += deltaTime;
            if (enemy.animationTimer > 0.5) {
                enemy.animationTimer = 0;
                enemy.frame = enemy.frame === 1 ? 2 : 1;
            }
        } else if (enemy.state === 'chase') {
            const moveAngle = Math.atan2(enemy.lastKnownPlayerY - enemy.y, enemy.lastKnownPlayerX - enemy.x);
            moveEnemy(enemy, moveAngle, enemy.speed * deltaTime);
            enemy.animationTimer += deltaTime;
            if (enemy.animationTimer > 0.3) {
                enemy.animationTimer = 0;
                enemy.frame = enemy.frame === 1 ? 2 : 1;
            }
            // Если потеряли игрока
            if (dist > 15) {
                enemy.alertness -= deltaTime * 0.5;
                if (enemy.alertness < 0) {
                    enemy.alertness = 0;
                    enemy.state = 'idle';
                }
            }
        } else if (enemy.state === 'attack') {
            // Поворачиваемся к игроку
            enemy.angle = angleToPlayer;
            enemy.frame = 3; // стрельба
            if (enemy.attackCooldown <= 0 && dist < enemy.attackRange && hasLineOfSight(enemy.x, enemy.y, player.x, player.y)) {
                // Атака
                enemy.attackCooldown = 1.0 / (enemy.type === 'gru' ? 0.8 : 1.2);
                playerTakeDamage(enemy.damage);
                playSound('hit');
            }
        }

        // Обновление угла для визуализации
        if (enemy.state !== 'attack') {
            enemy.angle = Math.atan2(enemy.lastKnownPlayerY - enemy.y, enemy.lastKnownPlayerX - enemy.x);
        }
    }
}

function moveEnemy(enemy, angle, distance) {
    const newX = enemy.x + Math.cos(angle) * distance;
    const newY = enemy.y + Math.sin(angle) * distance;
    if (!isWall(newX, enemy.y)) enemy.x = newX;
    if (!isWall(enemy.x, newY)) enemy.y = newY;
    enemy.x = Math.max(0.5, Math.min(MAP_WIDTH - 0.5, enemy.x));
    enemy.y = Math.max(0.5, Math.min(MAP_HEIGHT - 0.5, enemy.y));
}

function hasLineOfSight(x1, y1, x2, y2) {
    // Простейшая проверка через шаги
    const steps = 10;
    const dx = (x2 - x1) / steps;
    const dy = (y2 - y1) / steps;
    for (let i = 0; i <= steps; i++) {
        const cx = x1 + dx * i;
        const cy = y1 + dy * i;
        if (isWall(cx, cy)) return false;
    }
    return true;
}

function playerTakeDamage(amount) {
    let remaining = amount;
    if (player.armor > 0) {
        const absorbed = Math.min(player.armor, remaining * 0.7);
        player.armor -= absorbed;
        remaining -= absorbed;
    }
    player.health -= remaining;
    if (player.health <= 0) {
        player.health = 0;
        gameOver();
    }
    // Эффект урона
    document.getElementById('damage-overlay').style.opacity = 1;
    setTimeout(() => {
        document.getElementById('damage-overlay').style.opacity = 0;
    }, 100);
}

function fireWeapon() {
    const weapon = WEAPONS[player.currentWeapon];
    if (weapon.currentAmmo <= 0) {
        reloadWeapon();
        return;
    }
    weapon.currentAmmo--;
    player.weapons[player.currentWeapon].ammo--;
    weaponState.fireTimer = 1.0 / weapon.fireRate;
    weaponState.shotAnim = 1;
    playSound('shoot');

    // Расчёт попадания
    const spread = weapon.spread;
    const angle = player.angle + (Math.random() - 0.5) * spread;
    const rayDirX = Math.cos(angle);
    const rayDirY = Math.sin(angle);
    const rayDist = 50;
    let hitEnemy = null;
    let hitDist = Infinity;

    // Проверяем попадание по врагам (упрощённо: в радиусе 0.3 от луча)
    for (const enemy of enemies) {
        if (enemy.health <= 0) continue;
        const ex = enemy.x - player.x;
        const ey = enemy.y - player.y;
        const t = ex * rayDirX + ey * rayDirY;
        if (t > 0 && t < rayDist) {
            const perpDist = Math.sqrt(ex*ex + ey*ey - t*t);
            if (perpDist < 0.5) {
                if (t < hitDist) {
                    hitDist = t;
                    hitEnemy = enemy;
                }
            }
        }
    }

    // Дробовик - несколько пуль
    if (weapon.pellets) {
        for (let p = 0; p < weapon.pellets; p++) {
            // аналогично можно, но для простоты считаем только первое попадание
        }
    }

    if (hitEnemy) {
        hitEnemy.health -= weapon.damage;
        if (hitEnemy.health <= 0) {
            killEnemy(hitEnemy);
        }
    }
}

function killEnemy(enemy) {
    enemy.health = 0;
    player.kills++;
    player.totalKills++;
    // Награда
    const moneyReward = enemy.type === 'gru' ? 50 : enemy.type === 'fbi' ? 40 : enemy.type === 'cia' ? 60 : 30;
    const xpReward = enemy.type === 'gru' ? 20 : 15;
    player.money += moneyReward;
    player.xp += xpReward;
    // Дроп предметов
    if (Math.random() < 0.3) {
        items.push({
            x: enemy.x,
            y: enemy.y,
            type: 'money',
            amount: moneyReward * 2,
            taken: false
        });
    } else if (Math.random() < 0.2) {
        items.push({
            x: enemy.x,
            y: enemy.y,
            type: 'health',
            amount: 25,
            taken: false
        });
    } else if (Math.random() < 0.3) {
        items.push({
            x: enemy.x,
            y: enemy.y,
            type: 'ammo',
            amount: 20,
            taken: false
        });
    }
    // Проверка уровня
    checkLevelUp();
    // Проверка окончания уровня
    const aliveEnemies = enemies.filter(e => e.health > 0);
    if (aliveEnemies.length === 0) {
        levelComplete();
    }
}

function checkLevelUp() {
    const needed = player.level * 100;
    if (player.xp >= needed) {
        player.xp -= needed;
        player.level++;
        player.maxHealth += 10;
        player.health = player.maxHealth;
        // Можно увеличить урон
    }
}

function checkItemPickup() {
    for (const item of items) {
        if (item.taken) continue;
        const dx = item.x - player.x;
        const dy = item.y - player.y;
        if (Math.sqrt(dx*dx + dy*dy) < 1.0) {
            item.taken = true;
            playSound('pickup');
            switch(item.type) {
                case 'health':
                    player.health = Math.min(player.maxHealth, player.health + item.amount);
                    break;
                case 'ammo':
                    // Добавляем патроны текущему оружию
                    const w = WEAPONS[player.currentWeapon];
                    player.weapons[player.currentWeapon].ammo = Math.min(w.maxAmmo, player.weapons[player.currentWeapon].ammo + item.amount);
                    break;
                case 'money':
                    player.money += item.amount;
                    break;
            }
        }
    }
    items = items.filter(i => !i.taken);
}

function reloadWeapon() {
    const weapon = WEAPONS[player.currentWeapon];
    if (weaponState.isReloading) return;
    if (player.weapons[player.currentWeapon].ammo <= 0 || weapon.currentAmmo === weapon.magSize) return;
    weaponState.isReloading = true;
    weaponState.reloadTimer = weapon.reloadTime;
    playSound('reload');
}

function finishReload() {
    const weapon = WEAPONS[player.currentWeapon];
    const need = weapon.magSize - weapon.currentAmmo;
    const available = Math.min(need, player.weapons[player.currentWeapon].ammo);
    weapon.currentAmmo += available;
    player.weapons[player.currentWeapon].ammo -= available;
    weaponState.isReloading = false;
}

function switchWeapon(type) {
    if (!player.weapons[type].owned) return;
    player.currentWeapon = type;
    weaponState.isReloading = false;
    weaponState.reloadTimer = 0;
    weaponState.fireTimer = 0;
    weaponState.shotAnim = 0;
}

function gameOver() {
    gameRunning = false;
    gamePaused = true;
    document.exitPointerLock();
    document.getElementById('death-stats').innerHTML = `
        Уровень: ${levelNum}<br>
        Убийств: ${player.kills}<br>
        Всего убийств: ${player.totalKills}<br>
        Деньги: $${player.money}<br>
    `;
    showMenu('game-over');
}

function levelComplete() {
    gameRunning = false;
    gamePaused = true;
    document.exitPointerLock();
    document.getElementById('level-stats').innerHTML = `
        Уровень ${levelNum} пройден!<br>
        Убийств: ${player.kills}<br>
        Деньги: $${player.money}<br>
        Опыт: ${player.xp}/${player.level * 100}
    `;
    showMenu('level-complete');
    // Открываем магазин после уровня (кроме первого)
    if (levelNum > 0) {
        openShop();
    }
}

// ============ РЕНДЕРИНГ ============
function render() {
    const w = canvas.width;
    const h = canvas.height;
    const fovRad = settings.fov * Math.PI / 180;
    const numRays = w;
    const angleStep = fovRad / numRays;

    // Очистка
    ctx.fillStyle = '#333';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#666';
    ctx.fillRect(0, h/2, w, h/2); // пол

    // Raycasting
    for (let i = 0; i < numRays; i++) {
        const rayAngle = player.angle - fovRad/2 + i * angleStep;
        const rayDirX = Math.cos(rayAngle);
        const rayDirY = Math.sin(rayAngle);

        // DDA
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

        let hit = 0;
        let side = 0;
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
            if (mapX < 0 || mapX >= MAP_WIDTH || mapY < 0 || mapY >= MAP_HEIGHT) break;
            if (map[mapY][mapX] > 0) hit = map[mapY][mapX];
        }

        // Расчёт расстояния
        let perpDist;
        if (side === 0) perpDist = (mapX - player.x + (1 - stepX) / 2) / rayDirX;
        else perpDist = (mapY - player.y + (1 - stepY) / 2) / rayDirY;
        if (perpDist < 0.01) perpDist = 0.01;

        const lineHeight = Math.floor(h / perpDist);
        const drawStart = Math.floor(-lineHeight/2 + h/2);
        const drawEnd = Math.floor(lineHeight/2 + h/2);

        // Выбор текстуры
        const texType = hit > 0 && hit < wallTextures.length ? hit : 1;
        const tex = wallTextures[texType];
        let texX;
        if (side === 0) texX = player.y + perpDist * rayDirY;
        else texX = player.x + perpDist * rayDirX;
        texX -= Math.floor(texX);
        let texXInt = Math.floor(texX * tex.width);
        if (texXInt < 0) texXInt = 0;
        if (texXInt >= tex.width) texXInt = tex.width - 1;

        // Отрисовка стены
        const brightness = side === 1 ? 0.7 : 1.0;
        ctx.drawImage(tex, texXInt, 0, 1, tex.height, i, drawStart, 1, drawEnd - drawStart);
        // Затемнение
        ctx.fillStyle = `rgba(0,0,0,${brightness * 0.3})`;
        ctx.fillRect(i, drawStart, 1, drawEnd - drawStart);
    }

    // Рисуем спрайты (враги, предметы)
    renderSprites(w, h, fovRad);

    // Оружие
    drawWeapon(w, h);
}

function renderSprites(w, h, fovRad) {
    const sprites = [];
    for (const enemy of enemies) {
        if (enemy.health > 0) {
            sprites.push({
                x: enemy.x,
                y: enemy.y,
                type: 'enemy',
                enemyType: enemy.type,
                frame: enemy.frame,
                angle: enemy.angle
            });
        }
    }
    for (const item of items) {
        sprites.push({
            x: item.x,
            y: item.y,
            type: 'item',
            itemType: item.type
        });
    }

    // Сортировка по расстоянию (дальние первыми)
    sprites.sort((a, b) => {
        const distA = (a.x - player.x)**2 + (a.y - player.y)**2;
        const distB = (b.x - player.x)**2 + (b.y - player.y)**2;
        return distB - distA;
    });

    for (const sprite of sprites) {
        const dx = sprite.x - player.x;
        const dy = sprite.y - player.y;
        const angleToSprite = Math.atan2(dy, dx) - player.angle;
        // Нормализуем
        let angleDiff = angleToSprite;
        while (angleDiff > Math.PI) angleDiff -= 2*Math.PI;
        while (angleDiff < -Math.PI) angleDiff += 2*Math.PI;

        if (Math.abs(angleDiff) > fovRad/2) continue;

        const dist = Math.sqrt(dx*dx + dy*dy);
        const screenX = (angleDiff / fovRad + 0.5) * w;
        const spriteHeight = (h / dist) * 1.5;
        const spriteWidth = spriteHeight * 0.6;

        if (sprite.type === 'enemy') {
            const spr = enemySprites[sprite.enemyType][sprite.frame];
            ctx.drawImage(spr, screenX - spriteWidth/2, h/2 - spriteHeight/2, spriteWidth, spriteHeight);
        } else {
            // Предметы - простые фигуры
            ctx.fillStyle = sprite.itemType === 'health' ? '#0f0' : sprite.itemType === 'ammo' ? '#ff0' : '#0ff';
            ctx.fillRect(screenX - 5, h/2 - 5, 10, 10);
        }
    }
}

function drawWeapon(w, h) {
    const weapon = WEAPONS[player.currentWeapon];
    const spr = weaponSprites[player.currentWeapon];
    if (!spr) return;
    const scale = 0.8;
    let offsetY = 0;
    if (weaponState.shotAnim > 0) offsetY = weaponState.shotAnim * 10;
    if (weaponState.isReloading) offsetY = Math.sin(weaponState.reloadTimer * 5) * 10;
    ctx.drawImage(spr, w/2 - (spr.width * scale)/2, h - spr.height * scale + offsetY, spr.width * scale, spr.height * scale);

    // Отображение патронов
    ctx.fillStyle = '#fff';
    ctx.font = '16px Arial';
    ctx.textAlign = 'right';
    ctx.fillText(`${weapon.currentAmmo} / ${player.weapons[player.currentWeapon].ammo}`, w - 20, h - 20);
}

function drawHUD() {
    document.getElementById('health-display').textContent = `HP: ${Math.floor(player.health)}/${player.maxHealth}`;
    document.getElementById('ammo-display').textContent = `Ammo: ${WEAPONS[player.currentWeapon].currentAmmo} / ${player.weapons[player.currentWeapon].ammo}`;
    document.getElementById('money-display').textContent = `$: ${player.money}`;
    document.getElementById('xp-display').textContent = `XP: ${player.xp} / ${player.level * 100}`;
    document.getElementById('level-display').textContent = `Уровень: ${player.level}`;
    document.getElementById('weapon-display').textContent = WEAPONS[player.currentWeapon].name;
    document.getElementById('kill-display').textContent = `Убийств: ${player.kills}`;

    // Мини-карта
    minimapCtx.clearRect(0, 0, minimapCanvas.width, minimapCanvas.height);
    const scale = minimapCanvas.width / MAP_WIDTH;
    for (let y = 0; y < MAP_HEIGHT; y++) {
        for (let x = 0; x < MAP_WIDTH; x++) {
            if (map[y][x] > 0) {
                minimapCtx.fillStyle = '#555';
                minimapCtx.fillRect(x * scale, y * scale, scale, scale);
            }
        }
    }
    // Игрок
    minimapCtx.fillStyle = '#fff';
    minimapCtx.fillRect(player.x * scale - 2, player.y * scale - 2, 4, 4);
    // Враги
    minimapCtx.fillStyle = '#f00';
    for (const enemy of enemies) {
        if (enemy.health > 0) {
            minimapCtx.fillRect(enemy.x * scale - 1, enemy.y * scale - 1, 2, 2);
        }
    }
}

// ============ ГЛАВНЫЙ ЦИКЛ ============
let lastTime = 0;
function gameLoop(timestamp) {
    if (!lastTime) lastTime = timestamp;
    const deltaTime = Math.min((timestamp - lastTime) / 1000, 0.1);
    lastTime = timestamp;

    if (gameRunning && !gamePaused) {
        updatePlayer(deltaTime);
        updateEnemies(deltaTime);
        render();
        drawHUD();
    }

    requestAnimationFrame(gameLoop);
}

// ============ СОХРАНЕНИЕ ============
function saveGame() {
    const saveData = {
        player,
        levelNum,
        weaponState,
        settings
    };
    localStorage.setItem('fps_cleaner_save', JSON.stringify(saveData));
}

function loadGame() {
    const saved = localStorage.getItem('fps_cleaner_save');
    if (saved) {
        try {
            const data = JSON.parse(saved);
            player = data.player;
            levelNum = data.levelNum;
            weaponState = data.weaponState || { isReloading: false, reloadTimer: 0, fireTimer: 0, shotAnim: 0 };
            settings = data.settings || settings;
            generateLevel(levelNum);
            // Восстановление оружия
            for (const w in WEAPONS) {
                WEAPONS[w].currentAmmo = player.weapons[w]?.ammo ? Math.min(WEAPONS[w].magSize, player.weapons[w].ammo) : 0;
            }
        } catch(e) {
            console.error('Failed to load save', e);
        }
    }
}

// ============ ИНИЦИАЛИЗАЦИЯ ============
async function init() {
    loadSettings();
    await loadLocale();
    // Генерация текстур
    for (let i = 0; i < 5; i++) {
        wallTextures[i] = generateTexture(i);
    }
    // Генерация спрайтов врагов
    const enemyTypes = ['fsb', 'gru', 'fbi', 'cia'];
    for (const type of enemyTypes) {
        enemySprites[type] = [];
        for (let frame = 0; frame < 6; frame++) {
            enemySprites[type][frame] = generateEnemySprite(type, frame);
        }
    }
    // Генерация спрайтов оружия
    for (const w in WEAPONS) {
        weaponSprites[w] = generateWeaponSprite(w);
    }
    // Настройка canvas
    updateResolution();
    // Обработчики
    setupEventListeners();
    // Показать главное меню
    showMenu('main-menu');
    // Запуск цикла
    requestAnimationFrame(gameLoop);
}

window.addEventListener('load', init);