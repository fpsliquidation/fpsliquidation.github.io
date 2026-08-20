// script.js – Основной код игры "Зачистка Спецслужб"
// Используется Three.js r128

// ========== ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ ==========
let scene, camera, renderer, clock;
let player = {
    health: 100,
    maxHealth: 100,
    armor: 0,
    maxArmor: 100,
    position: new THREE.Vector3(0, 1.7, 5),
    velocity: new THREE.Vector3(),
    yaw: 0,
    pitch: 0,
    speed: 5,
    jumpSpeed: 8,
    onGround: false,
    ammo: 12,
    maxAmmo: 12,
    reserveAmmo: 48,
    weapon: 'pistol',
    weapons: ['pistol'],
    money: 0,
    xp: 0,
    level: 1,
    kills: 0,
    alive: true,
    weaponIndex: 0,
    // Weapon stats
    weaponStats: {
        pistol: { damage: 15, fireRate: 500, magSize: 12, reserve: 48, name: 'Пистолет', price: 0, auto: false },
        smg: { damage: 8, fireRate: 100, magSize: 30, reserve: 120, name: 'ПП', price: 500, auto: true },
        shotgun: { damage: 40, fireRate: 900, magSize: 6, reserve: 36, name: 'Дробовик', price: 1000, auto: false },
        rifle: { damage: 25, fireRate: 150, magSize: 20, reserve: 100, name: 'Винтовка', price: 1500, auto: true },
    },
    currentWeapon: null,
    lastShotTime: 0,
    reloading: false,
    reloadStartTime: 0,
    reloadDuration: 1500,
};

let enemies = [];
let drops = [];
let projectiles = []; // вражеские пули
let particles = [];
let wave = 1;
let enemiesToSpawn = 5;
let enemiesSpawned = 0;
let enemiesAlive = 0;
let waveDelay = 3000;
let waveInProgress = false;

let keys = {};
let mouseDown = false;
let isPointerLocked = false;
let isPaused = false;
let gameStarted = false;
let gameOver = false;

// Настройки
let settings = {
    language: 'ru',
    sensitivity: 1.0,
    volume: 0.5,
    quality: 'medium',
    fov: 75,
};

// Локализация
let translations = {};
let currentLanguage = 'ru';

// Текстуры
let wallTexture, floorTexture, ceilingTexture, crateTexture, enemyTextures = {};

// Звук
let audioCtx, soundBuffers = {};

// Мини-карта
let minimapCtx;

// ========== ИНИЦИАЛИЗАЦИЯ ==========
function init() {
    // Сцена
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x111122);
    scene.fog = new THREE.Fog(0x111122, 10, 50);

    // Камера
    camera = new THREE.PerspectiveCamera(settings.fov, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.copy(player.position);
    camera.rotation.order = 'YXZ';

    // Рендерер
    renderer = new THREE.WebGLRenderer({ antialias: settings.quality !== 'low' });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.shadowMap.enabled = settings.quality === 'high';
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    document.getElementById('game-container').appendChild(renderer.domElement);

    // Часы
    clock = new THREE.Clock();

    // Свет
    setupLights();

    // Текстуры
    generateTextures();

    // Окружение
    createEnvironment();

    // Аудио
    initAudio();

    // Мини-карта
    minimapCtx = document.getElementById('minimap').getContext('2d');

    // Загрузка локализации
    loadTranslations();

    // Обработчики событий
    setupEventListeners();

    // Загрузка сохранения (если есть)
    loadGameFromStorage();

    // Показать стартовое меню
    showMenu('start-menu');

    // Запуск игрового цикла
    animate();
}

// ========== ОСВЕЩЕНИЕ ==========
function setupLights() {
    // Основной свет
    const ambientLight = new THREE.AmbientLight(0x404040);
    scene.add(ambientLight);

    // Направленный свет (солнце)
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(10, 20, 5);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 1024;
    dirLight.shadow.mapSize.height = 1024;
    dirLight.shadow.camera.near = 0.5;
    dirLight.shadow.camera.far = 50;
    dirLight.shadow.camera.left = -20;
    dirLight.shadow.camera.right = 20;
    dirLight.shadow.camera.top = 20;
    dirLight.shadow.camera.bottom = -20;
    scene.add(dirLight);

    // Несколько точечных источников для атмосферы
    const pointLight1 = new THREE.PointLight(0xffaa00, 0.5, 15);
    pointLight1.position.set(-5, 3, -5);
    scene.add(pointLight1);

    const pointLight2 = new THREE.PointLight(0x0088ff, 0.4, 15);
    pointLight2.position.set(5, 3, 5);
    scene.add(pointLight2);
}

// ========== ГЕНЕРАЦИЯ ТЕКСТУР ==========
function generateTextures() {
    // Стена (кирпич)
    const wallCanvas = document.createElement('canvas');
    wallCanvas.width = 256;
    wallCanvas.height = 256;
    const wallCtx = wallCanvas.getContext('2d');
    wallCtx.fillStyle = '#8B4513';
    wallCtx.fillRect(0, 0, 256, 256);
    // Кирпичи
    const brickWidth = 60, brickHeight = 30, offset = 10;
    for (let y = 0; y < 256; y += brickHeight + 4) {
        for (let x = 0; x < 256; x += brickWidth + 4) {
            const off = (Math.floor(y / (brickHeight + 4)) % 2) * (brickWidth / 2 + 2);
            wallCtx.fillStyle = '#A0522D';
            wallCtx.fillRect(x + off, y, brickWidth, brickHeight);
            wallCtx.strokeStyle = '#3E1F0A';
            wallCtx.lineWidth = 2;
            wallCtx.strokeRect(x + off, y, brickWidth, brickHeight);
        }
    }
    wallTexture = new THREE.CanvasTexture(wallCanvas);
    wallTexture.wrapS = wallTexture.wrapT = THREE.RepeatWrapping;
    wallTexture.repeat.set(4, 4);

    // Пол (бетон)
    const floorCanvas = document.createElement('canvas');
    floorCanvas.width = 256;
    floorCanvas.height = 256;
    const floorCtx = floorCanvas.getContext('2d');
    floorCtx.fillStyle = '#555555';
    floorCtx.fillRect(0, 0, 256, 256);
    // Шум
    for (let i = 0; i < 5000; i++) {
        floorCtx.fillStyle = `rgba(${Math.random()*80+40}, ${Math.random()*80+40}, ${Math.random()*80+40}, 0.3)`;
        floorCtx.fillRect(Math.random()*256, Math.random()*256, 2, 2);
    }
    // Трещины
    floorCtx.strokeStyle = '#333';
    floorCtx.lineWidth = 1;
    for (let i = 0; i < 10; i++) {
        floorCtx.beginPath();
        floorCtx.moveTo(Math.random()*256, Math.random()*256);
        for (let j = 0; j < 5; j++) {
            floorCtx.lineTo(Math.random()*256, Math.random()*256);
        }
        floorCtx.stroke();
    }
    floorTexture = new THREE.CanvasTexture(floorCanvas);
    floorTexture.wrapS = floorTexture.wrapT = THREE.RepeatWrapping;
    floorTexture.repeat.set(8, 8);

    // Потолок (простой)
    const ceilingCanvas = document.createElement('canvas');
    ceilingCanvas.width = 128;
    ceilingCanvas.height = 128;
    const ceilingCtx = ceilingCanvas.getContext('2d');
    ceilingCtx.fillStyle = '#888';
    ceilingCtx.fillRect(0, 0, 128, 128);
    ceilingTexture = new THREE.CanvasTexture(ceilingCanvas);

    // Ящик (дерево)
    const crateCanvas = document.createElement('canvas');
    crateCanvas.width = 128;
    crateCanvas.height = 128;
    const crateCtx = crateCanvas.getContext('2d');
    crateCtx.fillStyle = '#8B5A2B';
    crateCtx.fillRect(0, 0, 128, 128);
    crateCtx.strokeStyle = '#3E1F0A';
    crateCtx.lineWidth = 4;
    crateCtx.strokeRect(0, 0, 128, 128);
    crateCtx.beginPath();
    crateCtx.moveTo(0, 0);
    crateCtx.lineTo(128, 128);
    crateCtx.moveTo(128, 0);
    crateCtx.lineTo(0, 128);
    crateCtx.stroke();
    crateTexture = new THREE.CanvasTexture(crateCanvas);

    // Текстуры врагов (цветные униформы с эмблемами)
    const agencies = {
        fsb: { color: '#2E8B57', emblem: 'ФСБ' },
        gru: { color: '#8B0000', emblem: 'ГРУ' },
        fbi: { color: '#1E3A8A', emblem: 'FBI' },
        cia: { color: '#4B0082', emblem: 'CIA' },
    };
    for (const [key, data] of Object.entries(agencies)) {
        const canvas = document.createElement('canvas');
        canvas.width = 64;
        canvas.height = 64;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = data.color;
        ctx.fillRect(0, 0, 64, 64);
        ctx.fillStyle = '#FFF';
        ctx.font = 'bold 20px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(data.emblem, 32, 32);
        enemyTextures[key] = new THREE.CanvasTexture(canvas);
    }
}

// ========== СОЗДАНИЕ ОКРУЖЕНИЯ ==========
function createEnvironment() {
    // Пол
    const floorGeo = new THREE.PlaneGeometry(30, 30);
    const floorMat = new THREE.MeshStandardMaterial({ map: floorTexture, roughness: 0.8, metalness: 0.1 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    floor.receiveShadow = true;
    scene.add(floor);

    // Потолок
    const ceilingGeo = new THREE.PlaneGeometry(30, 30);
    const ceilingMat = new THREE.MeshStandardMaterial({ map: ceilingTexture, roughness: 0.9 });
    const ceiling = new THREE.Mesh(ceilingGeo, ceilingMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = 5;
    ceiling.receiveShadow = true;
    scene.add(ceiling);

    // Стены (4)
    const wallHeight = 5;
    const wallThickness = 0.2;
    const wallMaterial = new THREE.MeshStandardMaterial({ map: wallTexture, roughness: 0.7, metalness: 0.1 });

    // Северная стена
    let wallGeo = new THREE.BoxGeometry(30, wallHeight, wallThickness);
    let wall = new THREE.Mesh(wallGeo, wallMaterial);
    wall.position.set(0, wallHeight/2, -15);
    wall.castShadow = true;
    wall.receiveShadow = true;
    scene.add(wall);

    // Южная стена
    wallGeo = new THREE.BoxGeometry(30, wallHeight, wallThickness);
    wall = new THREE.Mesh(wallGeo, wallMaterial);
    wall.position.set(0, wallHeight/2, 15);
    wall.castShadow = true;
    wall.receiveShadow = true;
    scene.add(wall);

    // Западная стена
    wallGeo = new THREE.BoxGeometry(wallThickness, wallHeight, 30);
    wall = new THREE.Mesh(wallGeo, wallMaterial);
    wall.position.set(-15, wallHeight/2, 0);
    wall.castShadow = true;
    wall.receiveShadow = true;
    scene.add(wall);

    // Восточная стена
    wallGeo = new THREE.BoxGeometry(wallThickness, wallHeight, 30);
    wall = new THREE.Mesh(wallGeo, wallMaterial);
    wall.position.set(15, wallHeight/2, 0);
    wall.castShadow = true;
    wall.receiveShadow = true;
    scene.add(wall);

    // Ящики (препятствия)
    const crateGeo = new THREE.BoxGeometry(1, 1, 1);
    const crateMat = new THREE.MeshStandardMaterial({ map: crateTexture, roughness: 0.6 });
    const cratePositions = [
        [-5, 0.5, 3], [4, 0.5, -6], [7, 0.5, 2], [-8, 0.5, -4],
        [2, 0.5, 8], [-3, 0.5, -7], [6, 0.5, -2], [-6, 0.5, 5]
    ];
    for (const pos of cratePositions) {
        const crate = new THREE.Mesh(crateGeo, crateMat);
        crate.position.set(pos[0], pos[1], pos[2]);
        crate.castShadow = true;
        crate.receiveShadow = true;
        scene.add(crate);
    }

    // Несколько колонн
    const columnGeo = new THREE.CylinderGeometry(0.3, 0.3, wallHeight, 8);
    const columnMat = new THREE.MeshStandardMaterial({ color: 0x666666, roughness: 0.5 });
    const columnPositions = [[-10, wallHeight/2, -10], [10, wallHeight/2, -10], [-10, wallHeight/2, 10], [10, wallHeight/2, 10]];
    for (const pos of columnPositions) {
        const column = new THREE.Mesh(columnGeo, columnMat);
        column.position.set(pos[0], pos[1], pos[2]);
        column.castShadow = true;
        column.receiveShadow = true;
        scene.add(column);
    }
}

// ========== АУДИО ==========
function initAudio() {
    try {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    } catch(e) {
        console.warn('Web Audio API not supported');
    }
}

function playSound(type, volume = 1) {
    if (!audioCtx || settings.volume <= 0) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    switch(type) {
        case 'shoot':
            osc.type = 'square';
            osc.frequency.setValueAtTime(800, now);
            osc.frequency.exponentialRampToValueAtTime(200, now + 0.1);
            gain.gain.setValueAtTime(0.3 * settings.volume * volume, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
            osc.start(now);
            osc.stop(now + 0.1);
            break;
        case 'hit':
            osc.type = 'sine';
            osc.frequency.setValueAtTime(300, now);
            osc.frequency.exponentialRampToValueAtTime(100, now + 0.2);
            gain.gain.setValueAtTime(0.5 * settings.volume * volume, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
            osc.start(now);
            osc.stop(now + 0.2);
            break;
        case 'reload':
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(500, now);
            osc.frequency.setValueAtTime(600, now + 0.3);
            osc.frequency.setValueAtTime(400, now + 0.6);
            gain.gain.setValueAtTime(0.2 * settings.volume * volume, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
            osc.start(now);
            osc.stop(now + 0.8);
            break;
        case 'pickup':
            osc.type = 'sine';
            osc.frequency.setValueAtTime(600, now);
            osc.frequency.exponentialRampToValueAtTime(1200, now + 0.15);
            gain.gain.setValueAtTime(0.3 * settings.volume * volume, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
            osc.start(now);
            osc.stop(now + 0.15);
            break;
        case 'levelup':
            osc.type = 'sine';
            osc.frequency.setValueAtTime(400, now);
            osc.frequency.setValueAtTime(800, now + 0.1);
            osc.frequency.setValueAtTime(1200, now + 0.2);
            gain.gain.setValueAtTime(0.4 * settings.volume * volume, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
            osc.start(now);
            osc.stop(now + 0.5);
            break;
        case 'death':
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(200, now);
            osc.frequency.exponentialRampToValueAtTime(50, now + 0.5);
            gain.gain.setValueAtTime(0.5 * settings.volume * volume, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
            osc.start(now);
            osc.stop(now + 0.5);
            break;
    }
}

// ========== ЛОКАЛИЗАЦИЯ ==========
async function loadTranslations() {
    try {
        const response = await fetch('locale.json');
        translations = await response.json();
        applyLanguage(settings.language);
    } catch(e) {
        console.warn('Could not load locale.json, using fallback Russian');
        // Запасной русский перевод (минимальный)
        translations = {
            'play': { ru: 'Играть', en: 'Play', de: 'Spielen', fr: 'Jouer', zh: '开始' },
            'settings': { ru: 'Настройки', en: 'Settings', de: 'Einstellungen', fr: 'Paramètres', zh: '设置' },
            // ... можно добавить, но лучше чтобы locale.json загрузился
        };
        applyLanguage('ru');
    }
}

function applyLanguage(lang) {
    currentLanguage = lang;
    settings.language = lang;
    // Обновляем все элементы с data-i18n
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (translations[key] && translations[key][lang]) {
            el.textContent = translations[key][lang];
        }
    });
    // Обновляем плейсхолдеры и значения
    document.getElementById('language-select').value = lang;
    // Обновляем HUD (названия оружия и т.д. будут обновляться в цикле)
}

function t(key) {
    if (translations[key] && translations[key][currentLanguage]) {
        return translations[key][currentLanguage];
    }
    // Fallback to Russian
    if (translations[key] && translations[key]['ru']) {
        return translations[key]['ru'];
    }
    return key;
}

// ========== ОБРАБОТЧИКИ СОБЫТИЙ ==========
function setupEventListeners() {
    // Клавиатура
    document.addEventListener('keydown', (e) => {
        keys[e.code] = true;
        if (e.code === 'KeyE') handleInteraction();
        if (e.code === 'Digit1') switchWeapon(0);
        if (e.code === 'Digit2') switchWeapon(1);
        if (e.code === 'Digit3') switchWeapon(2);
        if (e.code === 'Digit4') switchWeapon(3);
        if (e.code === 'KeyR') startReload();
        if (e.code === 'KeyB') toggleShop();
        if (e.code === 'Escape') togglePause();
        if (e.code === 'KeyG') throwGrenade();
    });
    document.addEventListener('keyup', (e) => {
        keys[e.code] = false;
    });

    // Мышь
    document.addEventListener('mousemove', (e) => {
        if (!isPointerLocked || isPaused) return;
        const sensitivity = settings.sensitivity * 0.002;
        player.yaw -= e.movementX * sensitivity;
        player.pitch -= e.movementY * sensitivity;
        // Ограничение угла обзора
        player.pitch = Math.max(-Math.PI/2, Math.min(Math.PI/2, player.pitch));
        camera.rotation.set(player.pitch, player.yaw, 0);
    });

    document.addEventListener('mousedown', (e) => {
        if (!isPointerLocked || isPaused) return;
        if (e.button === 0) {
            mouseDown = true;
            if (player.currentWeapon && player.currentWeapon.auto) {
                // Автоматический огонь будет обрабатываться в цикле
            } else {
                shoot();
            }
        }
        if (e.button === 2) {
            // Прицеливание (не реализовано)
        }
    });
    document.addEventListener('mouseup', (e) => {
        if (e.button === 0) mouseDown = false;
    });
    document.addEventListener('contextmenu', (e) => e.preventDefault());

    // Pointer Lock
    renderer.domElement.addEventListener('click', () => {
		if (!isPointerLocked && gameStarted && !isPaused && player.alive) {
			try {
				// Небольшая задержка, чтобы избежать ошибки повторного захвата
				setTimeout(() => {
					renderer.domElement.requestPointerLock();
				}, 100);
			} catch (e) {
				console.warn('Pointer lock request failed:', e);
			}
		}
	});
    document.addEventListener('pointerlockchange', () => {
        isPointerLocked = document.pointerLockElement === renderer.domElement;
        if (!isPointerLocked && gameStarted && !isPaused && player.alive) {
            // Показать паузу автоматически
            showPauseMenu();
        }
    });

    // Кнопки меню
    document.getElementById('play-button').addEventListener('click', startNewGame);
    document.getElementById('settings-button').addEventListener('click', () => showMenu('settings-menu'));
    document.getElementById('load-button').addEventListener('click', loadGameFromStorage);
    document.getElementById('resume-button').addEventListener('click', resumeGame);
    document.getElementById('pause-settings-button').addEventListener('click', () => showMenu('settings-menu'));
    document.getElementById('save-button').addEventListener('click', saveGameToStorage);
    document.getElementById('quit-button').addEventListener('click', quitToMenu);
    document.getElementById('close-shop-button').addEventListener('click', toggleShop);
    document.getElementById('close-settings-button').addEventListener('click', closeSettings);
    document.getElementById('restart-button').addEventListener('click', startNewGame);
    document.getElementById('game-over-quit-button').addEventListener('click', quitToMenu);

    // Настройки
    document.getElementById('language-select').addEventListener('change', (e) => {
        applyLanguage(e.target.value);
        saveSettings();
    });
    document.getElementById('sensitivity-slider').addEventListener('input', (e) => {
        settings.sensitivity = parseFloat(e.target.value);
        saveSettings();
    });
    document.getElementById('volume-slider').addEventListener('input', (e) => {
        settings.volume = parseFloat(e.target.value);
        saveSettings();
    });
    document.getElementById('quality-select').addEventListener('change', (e) => {
        settings.quality = e.target.value;
        applyQualitySettings();
        saveSettings();
    });
    document.getElementById('fov-slider').addEventListener('input', (e) => {
        settings.fov = parseInt(e.target.value);
        camera.fov = settings.fov;
        camera.updateProjectionMatrix();
        saveSettings();
    });

    // Изменение размера окна
    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });
	
	document.addEventListener('pointerlockerror', (e) => {
		console.warn('Pointer lock error:', e);
	});
}

// ========== УПРАВЛЕНИЕ ИГРОЙ ==========
function startNewGame() {
    // Сброс игрока
    player.health = player.maxHealth;
    player.armor = 0;
    player.ammo = 12;
    player.reserveAmmo = 48;
    player.weapon = 'pistol';
    player.weapons = ['pistol'];
    player.weaponIndex = 0;
    player.money = 0;
    player.xp = 0;
    player.level = 1;
    player.kills = 0;
    player.alive = true;
    player.position.set(0, 1.7, 5);
    player.velocity.set(0,0,0);
    player.yaw = 0;
    player.pitch = 0;
    camera.position.copy(player.position);
    camera.rotation.set(0,0,0);
    player.currentWeapon = player.weaponStats[player.weapon];
    player.lastShotTime = 0;
    player.reloading = false;

    // Очистка врагов, дропов, снарядов
    enemies.forEach(e => scene.remove(e.mesh));
    enemies = [];
    drops.forEach(d => scene.remove(d.mesh));
    drops = [];
    projectiles.forEach(p => scene.remove(p.mesh));
    projectiles = [];
    particles.forEach(p => scene.remove(p.mesh));
    particles = [];

    // Волна
    wave = 1;
    enemiesToSpawn = 5;
    enemiesSpawned = 0;
    enemiesAlive = 0;
    waveInProgress = false;
    waveDelay = 3000;

    gameStarted = true;
    gameOver = false;
    isPaused = false;
    hideAllMenus();
    document.getElementById('hud').style.display = 'flex';
    document.getElementById('crosshair').style.display = 'block';
    document.getElementById('minimap').style.display = 'block';

    // Начать первую волну через задержку
    setTimeout(startWave, 1000);
    updateHUD();
}

function resumeGame() {
    isPaused = false;
    hideAllMenus();
    if (gameStarted && !gameOver) {
        try {
            setTimeout(() => {
                renderer.domElement.requestPointerLock();
            }, 100);
        } catch (e) {}
    }
}

function showPauseMenu() {
    if (!gameStarted || gameOver) return;
    isPaused = true;
    showMenu('pause-menu');
    document.exitPointerLock();
}

function togglePause() {
    if (isPaused) {
        resumeGame();
    } else {
        showPauseMenu();
    }
}

function quitToMenu() {
    gameStarted = false;
    gameOver = false;
    isPaused = false;
    hideAllMenus();
    document.getElementById('hud').style.display = 'none';
    document.getElementById('crosshair').style.display = 'none';
    document.getElementById('minimap').style.display = 'none';
    showMenu('start-menu');
    document.exitPointerLock();
}

function hideAllMenus() {
    document.querySelectorAll('.menu').forEach(m => m.classList.add('hidden'));
    document.getElementById('level-up-notification').classList.add('hidden');
}

function showMenu(menuId) {
    hideAllMenus();
    document.getElementById(menuId).classList.remove('hidden');
}

function closeSettings() {
    // Вернуться в предыдущее меню
    if (gameStarted && !gameOver) {
        if (isPaused) showMenu('pause-menu');
        else hideAllMenus();
    } else {
        showMenu('start-menu');
    }
}

// ========== ВОЛНЫ ==========
function startWave() {
    if (!gameStarted || gameOver) return;
    waveInProgress = true;
    enemiesToSpawn = Math.min(5 + wave * 2, 20);
    enemiesSpawned = 0;
    enemiesAlive = enemiesToSpawn;
    spawnEnemies();
}

function spawnEnemies() {
    if (enemiesSpawned >= enemiesToSpawn) {
        waveInProgress = false;
        return;
    }
    const types = ['fsb', 'gru', 'fbi', 'cia'];
    const type = types[Math.floor(Math.random() * types.length)];
    const pos = getRandomSpawnPosition();
    createEnemy(type, pos);
    enemiesSpawned++;
    // Спавн следующего через небольшой интервал
    setTimeout(spawnEnemies, Math.random() * 1000 + 500);
}

function getRandomSpawnPosition() {
    let pos = new THREE.Vector3(
        (Math.random() * 20) - 10,
        1.7,
        (Math.random() * 20) - 10
    );
    // Не спавнить слишком близко к игроку
    while (pos.distanceTo(player.position) < 5) {
        pos = new THREE.Vector3(
            (Math.random() * 20) - 10,
            1.7,
            (Math.random() * 20) - 10
        );
    }
    return pos;
}

// ========== ВРАГИ ==========
function createEnemy(type, position) {
    const enemy = {
        type: type,
        health: getEnemyHealth(type),
        maxHealth: getEnemyHealth(type),
        speed: getEnemySpeed(type),
        damage: getEnemyDamage(type),
        position: position.clone(),
        mesh: new THREE.Group(),
        alive: true,
        shootCooldown: 0,
        lastShotTime: 0,
    };

    // Создание модели врага (гуманоид из примитивов)
    const bodyColor = getEnemyColor(type);
    const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.6 });

    // Туловище
    const torsoGeo = new THREE.BoxGeometry(0.6, 0.8, 0.4);
    const torso = new THREE.Mesh(torsoGeo, bodyMat);
    torso.position.y = 0.9;
    torso.castShadow = true;
    torso.receiveShadow = true;
    enemy.mesh.add(torso);

    // Голова
    const headGeo = new THREE.SphereGeometry(0.2, 16, 16);
    const headMat = new THREE.MeshStandardMaterial({ color: 0xF5C5A1, roughness: 0.4 });
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.y = 1.5;
    head.castShadow = true;
    head.receiveShadow = true;
    enemy.mesh.add(head);

    // Руки
    const armGeo = new THREE.BoxGeometry(0.15, 0.6, 0.15);
    const armMat = bodyMat;
    const leftArm = new THREE.Mesh(armGeo, armMat);
    leftArm.position.set(-0.38, 1.0, 0);
    leftArm.rotation.z = 0.3;
    leftArm.castShadow = true;
    enemy.mesh.add(leftArm);
    const rightArm = new THREE.Mesh(armGeo, armMat);
    rightArm.position.set(0.38, 1.0, 0);
    rightArm.rotation.z = -0.3;
    rightArm.castShadow = true;
    enemy.mesh.add(rightArm);

    // Ноги
    const legGeo = new THREE.BoxGeometry(0.2, 0.9, 0.2);
    const legMat = bodyMat;
    const leftLeg = new THREE.Mesh(legGeo, legMat);
    leftLeg.position.set(-0.2, 0.45, 0);
    leftLeg.castShadow = true;
    enemy.mesh.add(leftLeg);
    const rightLeg = new THREE.Mesh(legGeo, legMat);
    rightLeg.position.set(0.2, 0.45, 0);
    rightLeg.castShadow = true;
    enemy.mesh.add(rightLeg);

    // Оружие (простой ствол)
    const gunGeo = new THREE.BoxGeometry(0.1, 0.1, 0.4);
    const gunMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
    const gun = new THREE.Mesh(gunGeo, gunMat);
    gun.position.set(0.3, 1.0, 0.3);
    gun.castShadow = true;
    enemy.mesh.add(gun);

    enemy.mesh.position.copy(position);
    enemy.mesh.userData.enemy = enemy;
    scene.add(enemy.mesh);
    enemies.push(enemy);
    updateMinimap();
}

function getEnemyHealth(type) {
    switch(type) {
        case 'fsb': return 60;
        case 'gru': return 100;
        case 'fbi': return 40;
        case 'cia': return 50;
        default: return 50;
    }
}

function getEnemySpeed(type) {
    switch(type) {
        case 'fsb': return 2.5;
        case 'gru': return 2.0;
        case 'fbi': return 3.5;
        case 'cia': return 3.0;
        default: return 2.5;
    }
}

function getEnemyDamage(type) {
    switch(type) {
        case 'fsb': return 10;
        case 'gru': return 15;
        case 'fbi': return 8;
        case 'cia': return 12;
        default: return 10;
    }
}

function getEnemyColor(type) {
    switch(type) {
        case 'fsb': return 0x2E8B57;
        case 'gru': return 0x8B0000;
        case 'fbi': return 0x1E3A8A;
        case 'cia': return 0x4B0082;
        default: return 0x555555;
    }
}

// ========== ИИ ВРАГОВ ==========
function updateEnemies(delta) {
    if (!gameStarted || gameOver) return;
    for (const enemy of enemies) {
        if (!enemy.alive) continue;
        // Движение к игроку
        const direction = new THREE.Vector3().subVectors(player.position, enemy.mesh.position);
        direction.y = 0;
        const distance = direction.length();
        if (distance > 1.5) {
            direction.normalize();
            const moveSpeed = enemy.speed * delta;
            const newPos = enemy.mesh.position.clone().add(direction.multiplyScalar(moveSpeed));
            // Простая проверка столкновений со стенами (границы арены)
            newPos.x = Math.max(-14, Math.min(14, newPos.x));
            newPos.z = Math.max(-14, Math.min(14, newPos.z));
            enemy.mesh.position.copy(newPos);
            // Поворот врага к игроку
            enemy.mesh.lookAt(player.position.x, enemy.mesh.position.y, player.position.z);
        }
        // Стрельба
        enemy.shootCooldown -= delta * 1000;
        if (distance < 10 && enemy.shootCooldown <= 0) {
            enemy.shootCooldown = 1500 + Math.random() * 1000;
            enemyShoot(enemy);
        }
    }
}

function enemyShoot(enemy) {
    if (!player.alive) return;
    // Трассировка луча: если игрок на линии видимости, нанести урон с некоторой вероятностью
    const rayDir = new THREE.Vector3().subVectors(player.position, enemy.mesh.position).normalize();
    // Учитываем точность: небольшой разброс
    rayDir.x += (Math.random() - 0.5) * 0.1;
    rayDir.y += (Math.random() - 0.5) * 0.1;
    rayDir.z += (Math.random() - 0.5) * 0.1;
    rayDir.normalize();
    const raycaster = new THREE.Raycaster(enemy.mesh.position, rayDir);
    const intersects = raycaster.intersectObjects(scene.children, true);
    // Найти первое пересечение с игроком или стеной
    for (const intersect of intersects) {
        if (intersect.object.userData.isPlayer) {
            // Попадание в игрока
            const damage = enemy.damage;
            applyPlayerDamage(damage);
            playSound('hit', 0.5);
            createBloodParticle(player.position);
            break;
        } else if (intersect.object !== enemy.mesh) {
            // Пуля попала в стену или другой объект
            break;
        }
    }
    // Создать визуальный след (линию) – можно добавить, но для простоты опустим
}

function applyPlayerDamage(damage) {
    if (!player.alive) return;
    // Броня поглощает часть урона
    let remainingDamage = damage;
    if (player.armor > 0) {
        const absorbed = Math.min(player.armor, damage * 0.7);
        player.armor -= absorbed;
        remainingDamage -= absorbed;
    }
    player.health -= remainingDamage;
    if (player.health <= 0) {
        player.health = 0;
        player.alive = false;
        gameOver = true;
        document.exitPointerLock();
        showGameOver();
    }
    // Эффект урона
    const overlay = document.getElementById('damage-overlay');
    overlay.style.opacity = '1';
    setTimeout(() => overlay.style.opacity = '0', 200);
    updateHUD();
}

function showGameOver() {
    gameOver = true;
    isPaused = true;
    document.getElementById('game-over-stats').textContent = `${t('kills')}: ${player.kills} | ${t('level')}: ${player.level} | ${t('money')}: $${player.money}`;
    showMenu('game-over-menu');
}

// ========== СТРЕЛЬБА ИГРОКА ==========
function shoot() {
    if (!player.alive || gameOver || isPaused) return;
    const now = performance.now();
    if (player.reloading) return;
    if (now - player.lastShotTime < player.currentWeapon.fireRate) return;
    if (player.ammo <= 0) {
        startReload();
        return;
    }
    player.ammo--;
    player.lastShotTime = now;
    playSound('shoot');
    // Визуальный эффект выстрела
    createMuzzleFlash();
    // Трассировка луча
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera({ x: 0, y: 0 }, camera);
    const intersects = raycaster.intersectObjects(scene.children, true);
    for (const intersect of intersects) {
        // Проверка попадания во врага
        if (intersect.object.userData.enemy) {
            const enemy = intersect.object.userData.enemy;
            const damage = player.currentWeapon.damage;
            enemy.health -= damage;
            createBloodParticle(intersect.point);
            playSound('hit', 0.7);
            if (enemy.health <= 0) {
                enemy.alive = false;
                enemiesAlive--;
                player.kills++;
                player.money += getEnemyReward(enemy.type);
                player.xp += getEnemyXP(enemy.type);
                checkLevelUp();
                scene.remove(enemy.mesh);
                // Дроп предмета
                dropItem(enemy.mesh.position);
                // Удалить из массива (отложенно)
                enemies = enemies.filter(e => e !== enemy);
                playSound('death');
            }
            break;
        }
        // Если попали в стену, можно создать искры (частицы)
        if (!intersect.object.userData.isPlayer) {
            createImpactParticle(intersect.point);
            break;
        }
    }
    updateHUD();
    if (player.ammo === 0 && player.reserveAmmo > 0) startReload();
}

function startReload() {
    if (player.reloading || !player.currentWeapon || player.ammo === player.currentWeapon.magSize || player.reserveAmmo <= 0) return;
    player.reloading = true;
    player.reloadStartTime = performance.now();
    player.reloadDuration = 1500;
    playSound('reload');
    setTimeout(() => {
        const needed = player.currentWeapon.magSize - player.ammo;
        const taken = Math.min(needed, player.reserveAmmo);
        player.ammo += taken;
        player.reserveAmmo -= taken;
        player.reloading = false;
        updateHUD();
    }, player.reloadDuration);
}

function switchWeapon(index) {
    if (!player.weapons[index]) return;
    player.weaponIndex = index;
    player.weapon = player.weapons[index];
    player.currentWeapon = player.weaponStats[player.weapon];
    player.ammo = player.currentWeapon.magSize; // Для упрощения магазин полный
    player.reserveAmmo = player.currentWeapon.reserve;
    player.reloading = false;
    updateHUD();
}

function throwGrenade() {
    // Упрощённая граната (не реализовано, просто заглушка)
    playSound('shoot');
}

// ========== ДРОПЫ ==========
function dropItem(position) {
    const dropType = Math.random();
    let type;
    if (dropType < 0.3) type = 'health';
    else if (dropType < 0.5) type = 'ammo';
    else if (dropType < 0.7) type = 'money';
    else type = 'armor';

    const drop = {
        type: type,
        mesh: new THREE.Mesh(),
        alive: true,
    };

    const geo = new THREE.SphereGeometry(0.2, 8, 8);
    const mat = new THREE.MeshStandardMaterial({ color: getDropColor(type), emissive: getDropColor(type), emissiveIntensity: 0.5 });
    drop.mesh = new THREE.Mesh(geo, mat);
    drop.mesh.position.copy(position);
    drop.mesh.position.y = 0.5;
    drop.mesh.userData.drop = drop;
    scene.add(drop.mesh);
    drops.push(drop);
}

function getDropColor(type) {
    switch(type) {
        case 'health': return 0x00ff00;
        case 'ammo': return 0xffff00;
        case 'money': return 0xffd700;
        case 'armor': return 0x0088ff;
        default: return 0xffffff;
    }
}

function updateDrops(delta) {
    for (const drop of drops) {
        if (!drop.alive) continue;
        // Вращение
        drop.mesh.rotation.y += delta * 2;
        // Проверка близости к игроку
        if (drop.mesh.position.distanceTo(player.position) < 1.5) {
            pickupDrop(drop);
        }
    }
    // Удаление поднятых
    drops = drops.filter(d => d.alive);
}

function pickupDrop(drop) {
    drop.alive = false;
    scene.remove(drop.mesh);
    playSound('pickup');
    switch(drop.type) {
        case 'health':
            player.health = Math.min(player.maxHealth, player.health + 25);
            break;
        case 'ammo':
            if (player.currentWeapon) {
                player.reserveAmmo = Math.min(player.currentWeapon.reserve, player.reserveAmmo + 20);
            }
            break;
        case 'money':
            player.money += 50;
            break;
        case 'armor':
            player.armor = Math.min(player.maxArmor, player.armor + 25);
            break;
    }
    updateHUD();
    showInteractionPrompt(false);
}

function getEnemyReward(type) {
    switch(type) {
        case 'fsb': return 100;
        case 'gru': return 150;
        case 'fbi': return 80;
        case 'cia': return 120;
        default: return 100;
    }
}

function getEnemyXP(type) {
    switch(type) {
        case 'fsb': return 20;
        case 'gru': return 30;
        case 'fbi': return 15;
        case 'cia': return 25;
        default: return 20;
    }
}

// ========== ПРОКАЧКА ==========
function checkLevelUp() {
    const xpNeeded = player.level * 100;
    if (player.xp >= xpNeeded) {
        player.xp -= xpNeeded;
        player.level++;
        player.maxHealth += 10;
        player.health = player.maxHealth;
        playSound('levelup');
        showLevelUpNotification();
        updateHUD();
    }
}

function showLevelUpNotification() {
    const notif = document.getElementById('level-up-notification');
    document.getElementById('level-up-text').textContent = `${t('level_up_text')} ${player.level}`;
    notif.classList.remove('hidden');
    setTimeout(() => notif.classList.add('hidden'), 3000);
}

// ========== МАГАЗИН ==========
function toggleShop() {
    if (!gameStarted || gameOver) return;
    const shopMenu = document.getElementById('shop-menu');
    if (shopMenu.classList.contains('hidden')) {
        // Открыть магазин
        isPaused = true;
        document.exitPointerLock();
        populateShop();
        showMenu('shop-menu');
    } else {
        // Закрыть магазин
        isPaused = false;
        hideAllMenus();
        renderer.domElement.requestPointerLock();
    }
}

function populateShop() {
    const shopItemsDiv = document.getElementById('shop-items');
    shopItemsDiv.innerHTML = '';
    const weapons = ['pistol', 'smg', 'shotgun', 'rifle'];
    for (const weaponKey of weapons) {
        const stats = player.weaponStats[weaponKey];
        const itemDiv = document.createElement('div');
        itemDiv.className = 'shop-item';
        const nameSpan = document.createElement('span');
        nameSpan.textContent = stats.name;
        const priceSpan = document.createElement('span');
        priceSpan.textContent = `$${stats.price}`;
        const buyBtn = document.createElement('button');
        buyBtn.textContent = t('buy');
        buyBtn.addEventListener('click', () => buyWeapon(weaponKey));
        if (player.weapons.includes(weaponKey)) {
            buyBtn.textContent = t('owned');
            buyBtn.disabled = true;
        } else if (player.money < stats.price) {
            buyBtn.disabled = true;
        }
        itemDiv.appendChild(nameSpan);
        itemDiv.appendChild(priceSpan);
        itemDiv.appendChild(buyBtn);
        shopItemsDiv.appendChild(itemDiv);
    }
}

function buyWeapon(weaponKey) {
    const stats = player.weaponStats[weaponKey];
    if (player.money >= stats.price && !player.weapons.includes(weaponKey)) {
        player.money -= stats.price;
        player.weapons.push(weaponKey);
        populateShop();
        updateHUD();
        playSound('pickup');
    }
}

// ========== ЧАСТИЦЫ ==========
function createMuzzleFlash() {
    // Простой эффект: добавляем временный спрайт или свет
    const flash = new THREE.PointLight(0xffff00, 1, 3);
    flash.position.copy(camera.position);
    flash.position.add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(0.5));
    scene.add(flash);
    setTimeout(() => scene.remove(flash), 50);
}

function createBloodParticle(position) {
    const geo = new THREE.SphereGeometry(0.08, 4, 4);
    const mat = new THREE.MeshBasicMaterial({ color: 0xff0000 });
    const particle = new THREE.Mesh(geo, mat);
    particle.position.copy(position);
    scene.add(particle);
    particles.push({ mesh: particle, life: 500 });
    setTimeout(() => {
        scene.remove(particle);
        particles = particles.filter(p => p.mesh !== particle);
    }, 500);
}

function createImpactParticle(position) {
    const geo = new THREE.SphereGeometry(0.05, 4, 4);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffff00 });
    const particle = new THREE.Mesh(geo, mat);
    particle.position.copy(position);
    scene.add(particle);
    setTimeout(() => scene.remove(particle), 200);
}

// ========== ОБНОВЛЕНИЕ HUD ==========
function updateHUD() {
    // Здоровье
    const healthPercent = (player.health / player.maxHealth) * 100;
    document.getElementById('health-bar').style.width = healthPercent + '%';
    document.getElementById('health-text').textContent = Math.round(player.health);

    // Броня
    const armorPercent = (player.armor / player.maxArmor) * 100;
    document.getElementById('armor-bar').style.width = armorPercent + '%';
    document.getElementById('armor-text').textContent = Math.round(player.armor);

    // Патроны
    document.getElementById('ammo-display').textContent = player.reloading ? 'Перезарядка...' : `${player.ammo} / ${player.reserveAmmo}`;

    // Оружие
    document.getElementById('weapon-display').textContent = player.currentWeapon ? player.currentWeapon.name : '';

    // Деньги
    document.getElementById('money-display').textContent = `$${player.money}`;

    // Опыт и уровень
    const xpNeeded = player.level * 100;
    const xpPercent = Math.min(100, (player.xp / xpNeeded) * 100);
    document.getElementById('xp-bar').style.width = xpPercent + '%';
    document.getElementById('level-display').textContent = `${t('level')} ${player.level}`;

    // Волна и убийства
    document.getElementById('wave-display').textContent = `${t('wave')}: ${wave}`;
    document.getElementById('kill-display').textContent = `${t('kills')}: ${player.kills}`;

    updateMinimap();
}

function updateMinimap() {
    if (!minimapCtx) return;
    const canvas = document.getElementById('minimap');
    const ctx = minimapCtx;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // Нарисовать игрока в центре
    ctx.fillStyle = '#00ff00';
    ctx.beginPath();
    ctx.arc(canvas.width/2, canvas.height/2, 5, 0, Math.PI*2);
    ctx.fill();
    // Нарисовать врагов
    ctx.fillStyle = '#ff0000';
    for (const enemy of enemies) {
        if (!enemy.alive) continue;
        const dx = enemy.mesh.position.x - player.position.x;
        const dz = enemy.mesh.position.z - player.position.z;
        const scale = canvas.width / 30; // масштаб карты 30x30
        const mx = canvas.width/2 + dx * scale;
        const my = canvas.height/2 + dz * scale;
        ctx.beginPath();
        ctx.arc(mx, my, 3, 0, Math.PI*2);
        ctx.fill();
    }
}

// ========== ИГРОВОЙ ЦИКЛ ==========
function animate() {
    requestAnimationFrame(animate);
    const delta = clock.getDelta();

    if (gameStarted && !isPaused && player.alive) {
        updatePlayer(delta);
        updateEnemies(delta);
        updateDrops(delta);
        updateProjectiles(delta);
        updateParticles(delta);
        checkWaveStatus();
        updateHUD();
    }

    renderer.render(scene, camera);
}

function updatePlayer(delta) {
    // Движение
    const speed = player.speed * delta;
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    forward.y = 0;
    forward.normalize();
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    right.y = 0;
    right.normalize();

    const moveVec = new THREE.Vector3();
    if (keys['KeyW']) moveVec.add(forward);
    if (keys['KeyS']) moveVec.sub(forward);
    if (keys['KeyA']) moveVec.sub(right);
    if (keys['KeyD']) moveVec.add(right);

    if (moveVec.length() > 0) {
        moveVec.normalize().multiplyScalar(speed);
        player.position.add(moveVec);
        // Ограничение по арене
        player.position.x = Math.max(-14, Math.min(14, player.position.x));
        player.position.z = Math.max(-14, Math.min(14, player.position.z));
    }

    // Прыжок (упрощённый: не реализован полностью)
    if (keys['Space'] && player.onGround) {
        player.velocity.y = player.jumpSpeed;
        player.onGround = false;
    }
    // Гравитация
    player.velocity.y -= 9.8 * delta;
    player.position.y += player.velocity.y * delta;
    if (player.position.y <= 1.7) {
        player.position.y = 1.7;
        player.velocity.y = 0;
        player.onGround = true;
    }

    camera.position.copy(player.position);

    // Автоматическая стрельба
    if (mouseDown && player.currentWeapon && player.currentWeapon.auto) {
        shoot();
    }

    // Перезарядка (если зажата R и не перезаряжается, можно не делать)
}

function updateProjectiles(delta) {
    // Вражеские пули (не реализовано, но можно добавить)
    // Для простоты опустим
}

function updateParticles(delta) {
    // Обновление частиц (жизнь)
    for (const particle of particles) {
        particle.life -= delta * 1000;
        if (particle.life <= 0) {
            scene.remove(particle.mesh);
            particles = particles.filter(p => p !== particle);
        }
    }
}

function checkWaveStatus() {
    if (!waveInProgress && enemiesAlive <= 0 && enemies.length === 0 && gameStarted && !gameOver) {
        // Волна завершена
        wave++;
        waveDelay = Math.max(2000, waveDelay - 500);
        setTimeout(startWave, waveDelay);
        document.getElementById('wave-display').textContent = `${t('wave')}: ${wave}`;
    }
}

// ========== СОХРАНЕНИЕ / ЗАГРУЗКА ==========
function saveGameToStorage() {
    const saveData = {
        health: player.health,
        maxHealth: player.maxHealth,
        armor: player.armor,
        ammo: player.ammo,
        reserveAmmo: player.reserveAmmo,
        weapon: player.weapon,
        weapons: player.weapons,
        money: player.money,
        xp: player.xp,
        level: player.level,
        kills: player.kills,
        wave: wave,
        settings: settings,
    };
    localStorage.setItem('specops_save', JSON.stringify(saveData));
    alert(t('saved'));
}

function loadGameFromStorage() {
    const saveStr = localStorage.getItem('specops_save');
    if (saveStr) {
        try {
            const data = JSON.parse(saveStr);
            player.health = data.health;
            player.maxHealth = data.maxHealth || 100;
            player.armor = data.armor || 0;
            player.ammo = data.ammo || 12;
            player.reserveAmmo = data.reserveAmmo || 48;
            player.weapon = data.weapon || 'pistol';
            player.weapons = data.weapons || ['pistol'];
            player.money = data.money || 0;
            player.xp = data.xp || 0;
            player.level = data.level || 1;
            player.kills = data.kills || 0;
            wave = data.wave || 1;
            if (data.settings) {
                settings = data.settings;
                applySettingsToUI();
            }
            player.currentWeapon = player.weaponStats[player.weapon];
            player.weaponIndex = player.weapons.indexOf(player.weapon);
            player.position.set(0, 1.7, 5);
            camera.position.copy(player.position);
            gameStarted = true;
            gameOver = false;
            isPaused = false;
            hideAllMenus();
            document.getElementById('hud').style.display = 'flex';
            document.getElementById('crosshair').style.display = 'block';
            document.getElementById('minimap').style.display = 'block';
            updateHUD();
            alert(t('loaded'));
            return true;
        } catch(e) {
            console.error('Save load error', e);
        }
    }
    alert(t('no_save'));
    return false;
}

function saveSettings() {
    localStorage.setItem('specops_settings', JSON.stringify(settings));
}

function applySettingsToUI() {
    document.getElementById('language-select').value = settings.language;
    document.getElementById('sensitivity-slider').value = settings.sensitivity;
    document.getElementById('volume-slider').value = settings.volume;
    document.getElementById('quality-select').value = settings.quality;
    document.getElementById('fov-slider').value = settings.fov;
    camera.fov = settings.fov;
    camera.updateProjectionMatrix();
    applyLanguage(settings.language);
    applyQualitySettings();
}

function applyQualitySettings() {
    renderer.shadowMap.enabled = settings.quality === 'high';
    // Можно менять разрешение текстур и т.д., для простоты опустим
}

// ========== ЗАПУСК ==========
window.onload = () => {
    init();
    // Загрузка настроек из localStorage
    const savedSettings = localStorage.getItem('specops_settings');
    if (savedSettings) {
        try {
            const parsed = JSON.parse(savedSettings);
            settings = { ...settings, ...parsed };
        } catch(e) {}
    }
    applySettingsToUI();
};