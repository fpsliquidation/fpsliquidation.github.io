// ============================
// ЗАГРУЗКА ПЕРЕВОДОВ И НАСТРОЕК
// ============================
let lang = 'ru';
let translations = {};
let settings = {
    language: 'ru',
    sensitivity: 1.0,
    volume: 0.5,
    shadowQuality: 'high',
};

// Загружаем locale.json
fetch('locale.json')
    .then(res => res.json())
    .then(data => {
        translations = data;
        // Загружаем сохранённые настройки
        const saved = localStorage.getItem('gameSettings');
        if (saved) {
            try {
                const parsed = JSON.parse(saved);
                settings = { ...settings, ...parsed };
                lang = settings.language;
            } catch(e) {}
        }
        applyLanguage();
        initGame();
    })
    .catch(err => {
        console.error('Failed to load locale:', err);
        // fallback
        translations = { ru: {} };
        initGame();
    });

// Функция перевода
function t(key) {
    const keys = key.split('.');
    let current = translations[lang];
    if (!current) {
        // fallback на русский
        current = translations['ru'];
        if (!current) return key;
    }
    for (let k of keys) {
        if (current[k] !== undefined) {
            current = current[k];
        } else {
            return key;
        }
    }
    return current;
}

function applyLanguage() {
    // Обновляем все элементы с атрибутом data-t
    document.querySelectorAll('[data-t]').forEach(el => {
        const key = el.getAttribute('data-t');
        el.textContent = t(key);
    });
    // Обновляем плейсхолдеры, title и т.д.
    document.querySelectorAll('[data-t-placeholder]').forEach(el => {
        const key = el.getAttribute('data-t-placeholder');
        el.placeholder = t(key);
    });
    document.querySelectorAll('[data-t-title]').forEach(el => {
        const key = el.getAttribute('data-t-title');
        el.title = t(key);
    });
}

// ============================
// ИНИЦИАЛИЗАЦИЯ THREE.JS
// ============================
let scene, camera, renderer, controls;
let clock = new THREE.Clock();
let player = {
    health: 100,
    maxHealth: 100,
    armor: 0,
    maxArmor: 100,
    money: 200,
    level: 1,
    kills: 0,
    totalKills: 0,
    moneyEarned: 0,
    levelsCompleted: 0,
    weapon: 'pistol', // pistol, rifle, sniper
    ammo: { pistol: 12, rifle: 30, sniper: 5 },
    maxAmmo: { pistol: 12, rifle: 30, sniper: 5 },
    reserveAmmo: { pistol: 36, rifle: 90, sniper: 15 },
    damage: { pistol: 15, rifle: 25, sniper: 80 },
    fireRate: { pistol: 300, rifle: 100, sniper: 800 }, // ms
    reloadTime: { pistol: 1000, rifle: 1500, sniper: 2500 },
    isReloading: false,
    lastFireTime: 0,
    nextLevelEnemies: 5,
    enemiesAlive: 0,
    enemiesKilled: 0,
    gameActive: false,
    gameOver: false,
    levelComplete: false,
};
let enemies = [];
let pickups = [];
let bullets = [];
let crosshair = document.createElement('div');
let isPointerLocked = false;
let mouseDown = false;
let keys = { w: false, a: false, s: false, d: false, shift: false, space: false };
let moveSpeed = 5;
let jumpVelocity = 0;
let gravity = -20;
let velocity = new THREE.Vector3();
let raycaster = new THREE.Raycaster();
let shooter = new THREE.Vector2();

// Переменные для UI
let hudElements = {};
let messageBox = {};
let currentMenu = null;

function initGame() {
    // Настройка сцены
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x111122);
    scene.fog = new THREE.Fog(0x111122, 50, 100);

    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 200);
    camera.position.set(5, 1.7, 5);

    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    document.body.prepend(renderer.domElement);

    // Освещение
    const ambientLight = new THREE.AmbientLight(0x404060);
    scene.add(ambientLight);
    const dirLight = new THREE.DirectionalLight(0xffeedd, 1.5);
    dirLight.position.set(10, 20, 10);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    const d = 30;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    dirLight.shadow.camera.near = 1;
    dirLight.shadow.camera.far = 40;
    scene.add(dirLight);
    const fillLight = new THREE.DirectionalLight(0x4488ff, 0.3);
    fillLight.position.set(-10, 5, -10);
    scene.add(fillLight);
    const hemiLight = new THREE.HemisphereLight(0x4488ff, 0x002244, 0.6);
    scene.add(hemiLight);

    // Пол
    const groundGeo = new THREE.PlaneGeometry(80, 80);
    const groundMat = new THREE.MeshStandardMaterial({
        color: 0x2a2a3a,
        roughness: 0.8,
        metalness: 0.2,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.01;
    ground.receiveShadow = true;
    scene.add(ground);

    // Стены / препятствия (для теста)
    createWalls();

    // Создаём HUD
    createHUD();
    // Создаём меню
    createMenus();
    // Создаём прицел
    createCrosshair();

    // Управление
    document.addEventListener('keydown', (e) => {
        keys[e.key.toLowerCase()] = true;
        if (e.key === 'r' && player.gameActive && !player.isReloading) {
            reloadWeapon();
        }
        if (e.key === 'Escape') {
            if (isPointerLocked) {
                document.exitPointerLock();
            } else {
                showMenu('main');
            }
        }
    });
    document.addEventListener('keyup', (e) => {
        keys[e.key.toLowerCase()] = false;
    });

    document.addEventListener('mousemove', (e) => {
        if (isPointerLocked) {
            const sens = settings.sensitivity * 0.002;
            camera.rotation.y -= e.movementX * sens;
            camera.rotation.x -= e.movementY * sens;
            camera.rotation.x = Math.max(-Math.PI/2, Math.min(Math.PI/2, camera.rotation.x));
        }
    });

    document.addEventListener('mousedown', (e) => {
        if (e.button === 0 && isPointerLocked && player.gameActive) {
            mouseDown = true;
        }
    });
    document.addEventListener('mouseup', (e) => {
        if (e.button === 0) mouseDown = false;
    });

    renderer.domElement.addEventListener('click', () => {
        if (!isPointerLocked && !document.pointerLockElement) {
            renderer.domElement.requestPointerLock();
        }
    });

    document.addEventListener('pointerlockchange', () => {
        isPointerLocked = document.pointerLockElement === renderer.domElement;
        if (!isPointerLocked && player.gameActive) {
            // Пауза? Показываем меню?
            // Не будем показывать меню, просто приостановим стрельбу
        }
    });

    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });

    // Загружаем прогресс
    loadProgress();

    // Показываем главное меню
    showMenu('main');

    // Запуск цикла
    animate();
}

function createWalls() {
    // Несколько стен для укрытий
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x3a4a5a, roughness: 0.6, metalness: 0.1 });
    const positions = [
        { x: -8, z: -5, w: 2, h: 3 },
        { x: 10, z: 3, w: 2, h: 3 },
        { x: -3, z: 12, w: 4, h: 2.5 },
        { x: 5, z: -10, w: 3, h: 2.5 },
        { x: -12, z: 8, w: 2, h: 3 },
        { x: 12, z: -8, w: 2, h: 3 },
    ];
    positions.forEach(p => {
        const geo = new THREE.BoxGeometry(p.w, p.h, 1.5);
        const wall = new THREE.Mesh(geo, wallMat);
        wall.position.set(p.x, p.h/2, p.z);
        wall.castShadow = true;
        wall.receiveShadow = true;
        scene.add(wall);
    });
}

function createCrosshair() {
    crosshair.style.position = 'absolute';
    crosshair.style.top = '50%';
    crosshair.style.left = '50%';
    crosshair.style.transform = 'translate(-50%, -50%)';
    crosshair.style.pointerEvents = 'none';
    crosshair.style.color = '#00ff88';
    crosshair.style.fontSize = '30px';
    crosshair.style.textShadow = '0 0 10px #000, 0 0 20px #000';
    crosshair.textContent = '+';
    document.body.appendChild(crosshair);
}

function createHUD() {
    const hud = document.createElement('div');
    hud.id = 'hud';
    hud.innerHTML = `
        <div class="hud-left">
            <div class="hud-item"><span class="hud-label" data-t="game.hud.health">Health</span> <span class="hud-value health" id="hud-health">100</span></div>
            <div class="hud-item"><span class="hud-label" data-t="game.hud.armor">Armor</span> <span class="hud-value armor" id="hud-armor">0</span></div>
            <div class="hud-item"><span class="hud-label" data-t="game.hud.money">Money</span> <span class="hud-value money" id="hud-money">200</span></div>
            <div class="hud-item"><span class="hud-label" data-t="game.hud.level">Level</span> <span class="hud-value level" id="hud-level">1</span></div>
            <div class="hud-item"><span class="hud-label" data-t="game.hud.enemies">Enemies left</span> <span class="hud-value enemies" id="hud-enemies">0</span></div>
        </div>
        <div class="hud-right">
            <div class="hud-item"><span class="hud-weapon" id="hud-weapon">Pistol</span></div>
            <div class="hud-item"><span class="hud-ammo" id="hud-ammo">12 / 36</span></div>
            <div class="hud-item" id="hud-reload" style="display:none; color:#ff8844;" data-t="game.hud.reload">Reload</div>
        </div>
    `;
    document.body.appendChild(hud);
    // Сохраняем ссылки
    hudElements = {
        health: document.getElementById('hud-health'),
        armor: document.getElementById('hud-armor'),
        money: document.getElementById('hud-money'),
        level: document.getElementById('hud-level'),
        enemies: document.getElementById('hud-enemies'),
        weapon: document.getElementById('hud-weapon'),
        ammo: document.getElementById('hud-ammo'),
        reload: document.getElementById('hud-reload'),
    };
}

function createMenus() {
    // Контейнер overlay
    const overlay = document.createElement('div');
    overlay.id = 'ui-overlay';
    overlay.style.display = 'none';
    document.body.appendChild(overlay);

    // Главное меню
    const mainMenu = createMenuPanel('main-menu', [
        { type: 'title', text: 'menu.title' },
        { type: 'button', text: 'menu.play', action: startGame },
        { type: 'button', text: 'menu.shop', action: () => showMenu('shop') },
        { type: 'button', text: 'menu.stats', action: () => showMenu('stats') },
        { type: 'button', text: 'menu.settings', action: () => showMenu('settings') },
        { type: 'button', text: 'menu.quit', action: () => { /* ничего не делаем */ }, danger: true },
    ]);
    overlay.appendChild(mainMenu);

    // Настройки
    const settingsMenu = createSettingsPanel();
    overlay.appendChild(settingsMenu);

    // Магазин
    const shopMenu = createShopPanel();
    overlay.appendChild(shopMenu);

    // Статистика
    const statsMenu = createStatsPanel();
    overlay.appendChild(statsMenu);

    // Сообщение
    const msgBox = document.createElement('div');
    msgBox.id = 'message-box';
    msgBox.innerHTML = `
        <div id="message-text"></div>
        <div id="message-buttons"></div>
    `;
    document.body.appendChild(msgBox);
    messageBox = {
        box: msgBox,
        text: document.getElementById('message-text'),
        buttons: document.getElementById('message-buttons'),
    };
}

function createMenuPanel(id, items) {
    const panel = document.createElement('div');
    panel.className = 'menu-panel';
    panel.id = id;
    items.forEach(item => {
        if (item.type === 'title') {
            const title = document.createElement('div');
            title.className = 'menu-title';
            title.setAttribute('data-t', item.text);
            title.textContent = t(item.text);
            panel.appendChild(title);
        } else if (item.type === 'button') {
            const btn = document.createElement('button');
            btn.className = 'menu-btn' + (item.danger ? ' danger' : '');
            btn.setAttribute('data-t', item.text);
            btn.textContent = t(item.text);
            btn.addEventListener('click', item.action);
            panel.appendChild(btn);
        }
    });
    return panel;
}

function createSettingsPanel() {
    const panel = document.createElement('div');
    panel.className = 'menu-panel settings-panel';
    panel.id = 'settings-menu';
    panel.innerHTML = `
        <div class="menu-title" data-t="settings.title">Settings</div>
        <div class="setting-row">
            <span data-t="settings.language">Language</span>
            <select id="settings-lang">
                <option value="de">Deutsch</option>
                <option value="en">English</option>
                <option value="fr">Français</option>
                <option value="ru">Русский</option>
                <option value="zh">中文</option>
            </select>
        </div>
        <div class="setting-row">
            <span data-t="settings.mouse_sensitivity">Mouse Sensitivity</span>
            <input type="range" id="settings-sensitivity" min="0.2" max="3.0" step="0.1" value="1.0">
        </div>
        <div class="setting-row">
            <span data-t="settings.volume">Volume</span>
            <input type="range" id="settings-volume" min="0" max="1" step="0.05" value="0.5">
        </div>
        <div class="setting-row">
            <span data-t="settings.shadow_quality">Shadow Quality</span>
            <select id="settings-shadow">
                <option value="low" data-t="settings.shadow_low">Low</option>
                <option value="medium" data-t="settings.shadow_medium">Medium</option>
                <option value="high" data-t="settings.shadow_high">High</option>
            </select>
        </div>
        <button class="menu-btn" data-t="settings.save" id="settings-save">Save</button>
        <button class="menu-btn" data-t="settings.close" id="settings-close">Close</button>
    `;
    // Загружаем текущие настройки
    document.getElementById('settings-lang').value = settings.language;
    document.getElementById('settings-sensitivity').value = settings.sensitivity;
    document.getElementById('settings-volume').value = settings.volume;
    document.getElementById('settings-shadow').value = settings.shadowQuality;

    // Обработчики
    document.getElementById('settings-save').addEventListener('click', () => {
        settings.language = document.getElementById('settings-lang').value;
        settings.sensitivity = parseFloat(document.getElementById('settings-sensitivity').value);
        settings.volume = parseFloat(document.getElementById('settings-volume').value);
        settings.shadowQuality = document.getElementById('settings-shadow').value;
        localStorage.setItem('gameSettings', JSON.stringify(settings));
        lang = settings.language;
        applyLanguage();
        // Обновить качество теней
        updateShadowQuality();
        showMenu('main');
    });
    document.getElementById('settings-close').addEventListener('click', () => {
        showMenu('main');
    });
    return panel;
}

function createShopPanel() {
    const panel = document.createElement('div');
    panel.className = 'menu-panel shop-panel';
    panel.id = 'shop-menu';
    panel.innerHTML = `
        <div class="menu-title" data-t="shop.title">Shop</div>
        <div id="shop-items"></div>
        <div style="margin-top:10px; text-align:center;">
            <span data-t="game.hud.money">Money</span>: <span id="shop-money">0</span>
        </div>
        <button class="menu-btn" data-t="shop.close" id="shop-close">Close</button>
    `;
    // Заполняем товары
    const container = document.getElementById('shop-items');
    const items = [
        { id: 'pistol', label: 'shop.pistol', price: 100, type: 'weapon' },
        { id: 'rifle', label: 'shop.rifle', price: 500, type: 'weapon' },
        { id: 'sniper', label: 'shop.sniper', price: 1000, type: 'weapon' },
        { id: 'health', label: 'shop.health', price: 50, type: 'consumable' },
        { id: 'armor', label: 'shop.armor', price: 150, type: 'consumable' },
    ];
    items.forEach(item => {
        const row = document.createElement('div');
        row.className = 'shop-item';
        const label = document.createElement('span');
        label.setAttribute('data-t', item.label);
        label.textContent = t(item.label);
        row.appendChild(label);
        const btn = document.createElement('button');
        btn.setAttribute('data-t', 'shop.buy');
        btn.textContent = t('shop.buy');
        btn.dataset.id = item.id;
        btn.dataset.price = item.price;
        btn.dataset.type = item.type;
        btn.addEventListener('click', buyItem);
        row.appendChild(btn);
        container.appendChild(row);
    });

    document.getElementById('shop-close').addEventListener('click', () => {
        showMenu('main');
    });
    return panel;
}

function createStatsPanel() {
    const panel = document.createElement('div');
    panel.className = 'menu-panel stats-panel';
    panel.id = 'stats-menu';
    panel.innerHTML = `
        <div class="menu-title" data-t="stats.title">Stats</div>
        <div class="stat-row"><span data-t="stats.kills">Total Kills</span> <span id="stat-kills">0</span></div>
        <div class="stat-row"><span data-t="stats.money_earned">Money Earned</span> <span id="stat-money">0</span></div>
        <div class="stat-row"><span data-t="stats.levels_completed">Levels Completed</span> <span id="stat-levels">0</span></div>
        <div class="stat-row"><span data-t="stats.time_played">Time Played</span> <span id="stat-time">0:00</span></div>
        <button class="menu-btn" data-t="stats.close" id="stats-close">Close</button>
    `;
    document.getElementById('stats-close').addEventListener('click', () => {
        showMenu('main');
    });
    return panel;
}

function updateShadowQuality() {
    const q = settings.shadowQuality;
    renderer.shadowMap.type = q === 'low' ? THREE.PCFSoftShadowMap : (q === 'medium' ? THREE.PCFSoftShadowMap : THREE.PCFSoftShadowMap);
    // Упрощённо, можно менять размер карты теней
    const mapSize = q === 'low' ? 512 : (q === 'medium' ? 1024 : 2048);
    renderer.shadowMap.mapSize.width = mapSize;
    renderer.shadowMap.mapSize.height = mapSize;
}

function showMenu(menuId) {
    const overlay = document.getElementById('ui-overlay');
    const allPanels = document.querySelectorAll('.menu-panel');
    allPanels.forEach(p => p.classList.remove('active'));
    const msgBox = document.getElementById('message-box');
    msgBox.classList.remove('active');

    if (menuId === 'main') {
        document.getElementById('main-menu').classList.add('active');
        overlay.style.display = 'block';
        overlay.classList.add('active');
        // Если игра активна, показываем меню без остановки игры?
        // Приостановим игру: отключим управление
        if (player.gameActive) {
            // просто показываем меню
        }
    } else if (menuId === 'settings') {
        document.getElementById('settings-menu').classList.add('active');
        overlay.style.display = 'block';
        overlay.classList.add('active');
        // Обновить значения
        document.getElementById('settings-lang').value = settings.language;
        document.getElementById('settings-sensitivity').value = settings.sensitivity;
        document.getElementById('settings-volume').value = settings.volume;
        document.getElementById('settings-shadow').value = settings.shadowQuality;
    } else if (menuId === 'shop') {
        document.getElementById('shop-menu').classList.add('active');
        overlay.style.display = 'block';
        overlay.classList.add('active');
        updateShopUI();
    } else if (menuId === 'stats') {
        document.getElementById('stats-menu').classList.add('active');
        overlay.style.display = 'block';
        overlay.classList.add('active');
        updateStatsUI();
    } else {
        // скрыть всё
        overlay.style.display = 'none';
        overlay.classList.remove('active');
        // Если игра активна, продолжаем
    }
    // Обновить переводы после смены меню
    applyLanguage();
}

function updateShopUI() {
    document.getElementById('shop-money').textContent = player.money;
    const btns = document.querySelectorAll('#shop-items .shop-item button');
    btns.forEach(btn => {
        const price = parseInt(btn.dataset.price);
        const id = btn.dataset.id;
        let owned = false;
        if (btn.dataset.type === 'weapon') {
            owned = (player.weapon === id);
        }
        // Можно купить только если хватает денег и не владеем
        btn.disabled = (player.money < price) || owned;
        btn.textContent = owned ? '✓' : t('shop.buy');
    });
}

function updateStatsUI() {
    document.getElementById('stat-kills').textContent = player.totalKills;
    document.getElementById('stat-money').textContent = player.moneyEarned;
    document.getElementById('stat-levels').textContent = player.levelsCompleted;
    // Время не реализовано, оставим 0:00
    document.getElementById('stat-time').textContent = '0:00';
}

function buyItem(e) {
    const btn = e.currentTarget;
    const price = parseInt(btn.dataset.price);
    const id = btn.dataset.id;
    const type = btn.dataset.type;
    if (player.money < price) return;
    if (type === 'weapon') {
        // Проверяем, не владеем ли уже
        if (player.weapon === id) return;
        // Покупаем
        player.money -= price;
        player.moneyEarned += price;
        // Меняем оружие
        player.weapon = id;
        // Устанавливаем боезапас
        if (id === 'pistol') {
            player.ammo[id] = player.maxAmmo[id];
            player.reserveAmmo[id] = 36;
        } else if (id === 'rifle') {
            player.ammo[id] = player.maxAmmo[id];
            player.reserveAmmo[id] = 90;
        } else if (id === 'sniper') {
            player.ammo[id] = player.maxAmmo[id];
            player.reserveAmmo[id] = 15;
        }
        saveProgress();
        updateShopUI();
        updateHUD();
    } else if (type === 'consumable') {
        if (id === 'health') {
            if (player.health >= player.maxHealth) return;
            player.money -= price;
            player.moneyEarned += price;
            player.health = Math.min(player.maxHealth, player.health + 50);
            saveProgress();
            updateShopUI();
            updateHUD();
        } else if (id === 'armor') {
            if (player.armor >= player.maxArmor) return;
            player.money -= price;
            player.moneyEarned += price;
            player.armor = Math.min(player.maxArmor, player.armor + 50);
            saveProgress();
            updateShopUI();
            updateHUD();
        }
    }
}

// ============================
// ИГРОВАЯ ЛОГИКА
// ============================
function startGame() {
    // Скрываем меню
    showMenu(null);
    // Загружаем уровень
    loadLevel(player.level);
    player.gameActive = true;
    player.gameOver = false;
    player.levelComplete = false;
    // Сброс оружия, если нет - даём пистолет
    if (!player.weapon) {
        player.weapon = 'pistol';
        player.ammo['pistol'] = player.maxAmmo['pistol'];
        player.reserveAmmo['pistol'] = 36;
    }
    updateHUD();
    // Запрос блокировки мыши
    if (!isPointerLocked) {
        renderer.domElement.requestPointerLock();
    }
}

function loadLevel(level) {
    // Удаляем старых врагов и предметы
    enemies.forEach(e => scene.remove(e.mesh));
    enemies = [];
    pickups.forEach(p => scene.remove(p.mesh));
    pickups = [];

    const enemyCount = Math.min(3 + level * 2, 20);
    player.enemiesAlive = enemyCount;
    player.enemiesKilled = 0;
    const types = ['fsb', 'gru', 'fbi', 'cia'];
    for (let i = 0; i < enemyCount; i++) {
        const type = types[Math.floor(Math.random() * types.length)];
        const enemy = createEnemy(type);
        // Случайная позиция в радиусе 15-25 от центра
        let x, z;
        do {
            x = (Math.random() - 0.5) * 40;
            z = (Math.random() - 0.5) * 40;
        } while (Math.sqrt(x*x + z*z) < 8 || Math.abs(x) < 3 && Math.abs(z) < 3);
        enemy.mesh.position.set(x, 0.5, z);
        scene.add(enemy.mesh);
        enemies.push(enemy);
    }
    // Добавляем несколько предметов
    for (let i = 0; i < 4; i++) {
        const types = ['health', 'armor', 'money'];
        const type = types[Math.floor(Math.random() * types.length)];
        const pickup = createPickup(type);
        let x, z;
        do {
            x = (Math.random() - 0.5) * 30;
            z = (Math.random() - 0.5) * 30;
        } while (Math.sqrt(x*x + z*z) < 8);
        pickup.mesh.position.set(x, 0.5, z);
        scene.add(pickup.mesh);
        pickups.push(pickup);
    }
    player.nextLevelEnemies = enemyCount;
    updateHUD();
}

function createEnemy(type) {
    const colorMap = {
        'fsb': 0x2244aa,
        'gru': 0x33aa44,
        'cia': 0x666677,
        'fbi': 0x224477,
    };
    const color = colorMap[type] || 0xaa2244;
    const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 1.8, 0.6),
        new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.3 })
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    // Добавляем "голову"
    const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.25, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0xddbb99, roughness: 0.6 })
    );
    head.position.y = 0.9;
    mesh.add(head);
    // Оружие (просто кубик)
    const gun = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.1, 0.5),
        new THREE.MeshStandardMaterial({ color: 0x333333 })
    );
    gun.position.set(0.3, 0.2, 0.4);
    mesh.add(gun);
    const enemy = {
        mesh,
        type,
        health: 30 + 10 * (player.level - 1),
        maxHealth: 30 + 10 * (player.level - 1),
        speed: 1 + 0.2 * (player.level - 1),
        damage: 10 + 2 * (player.level - 1),
        attackRange: 2.5,
        attackCooldown: 0,
        state: 'idle', // idle, chase, attack
        lastKnownPos: null,
    };
    return enemy;
}

function createPickup(type) {
    const colorMap = { 'health': 0xff4444, 'armor': 0x44aaff, 'money': 0xffcc00 };
    const color = colorMap[type] || 0xffffff;
    const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.3, 12, 12),
        new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.2 })
    );
    mesh.position.y = 0.5;
    mesh.castShadow = true;
    return { mesh, type };
}

function updateEnemies(delta) {
    const playerPos = camera.position.clone();
    playerPos.y = 0;

    enemies.forEach(enemy => {
        if (enemy.health <= 0) return;
        const enemyPos = enemy.mesh.position.clone();
        enemyPos.y = 0;
        const dist = playerPos.distanceTo(enemyPos);

        // Враг видит игрока, если нет препятствий (упрощённо)
        const canSee = true; // Для простоты

        if (canSee && dist < 20) {
            enemy.state = 'chase';
            enemy.lastKnownPos = playerPos.clone();
        } else if (enemy.lastKnownPos && dist < 25) {
            // Идём к последней известной позиции
        } else {
            enemy.state = 'idle';
        }

        // Движение
        let moveTarget = null;
        if (enemy.state === 'chase' && canSee) {
            moveTarget = playerPos;
        } else if (enemy.lastKnownPos) {
            moveTarget = enemy.lastKnownPos;
        }

        if (moveTarget) {
            const dir = moveTarget.clone().sub(enemyPos).normalize();
            // Проверка на препятствия (просто не проходить сквозь стены - не реализовано)
            enemy.mesh.position.x += dir.x * enemy.speed * delta;
            enemy.mesh.position.z += dir.z * enemy.speed * delta;
            // Поворот
            const angle = Math.atan2(dir.x, dir.z);
            enemy.mesh.rotation.y = angle;
        }

        // Атака
        if (dist < enemy.attackRange && canSee) {
            enemy.attackCooldown -= delta;
            if (enemy.attackCooldown <= 0) {
                // Наносим урон игроку
                let damage = enemy.damage;
                if (player.armor > 0) {
                    const absorbed = Math.min(player.armor, damage * 0.7);
                    player.armor -= absorbed;
                    damage -= absorbed;
                }
                player.health -= damage;
                if (player.health < 0) player.health = 0;
                enemy.attackCooldown = 1.0;
                updateHUD();
                if (player.health <= 0) {
                    gameOver();
                }
            }
        } else {
            enemy.attackCooldown = Math.min(enemy.attackCooldown, 0);
        }
    });
}

function updatePickups(delta) {
    const playerPos = camera.position.clone();
    playerPos.y = 0;
    pickups.forEach(pickup => {
        if (!pickup.mesh) return;
        const pPos = pickup.mesh.position.clone();
        pPos.y = 0;
        if (playerPos.distanceTo(pPos) < 1.5) {
            // Подобрать
            if (pickup.type === 'health') {
                player.health = Math.min(player.maxHealth, player.health + 30);
            } else if (pickup.type === 'armor') {
                player.armor = Math.min(player.maxArmor, player.armor + 30);
            } else if (pickup.type === 'money') {
                const bonus = 20 + Math.floor(Math.random() * 30);
                player.money += bonus;
                player.moneyEarned += bonus;
            }
            scene.remove(pickup.mesh);
            pickup.mesh = null;
            updateHUD();
            saveProgress();
        }
    });
    // Удаляем null
    pickups = pickups.filter(p => p.mesh !== null);
}

function fireWeapon() {
    if (!player.gameActive || player.isReloading) return;
    const now = performance.now();
    const weapon = player.weapon;
    const rate = player.fireRate[weapon];
    if (now - player.lastFireTime < rate) return;
    if (player.ammo[weapon] <= 0) {
        // Автоматическая перезарядка?
        reloadWeapon();
        return;
    }
    player.ammo[weapon]--;
    player.lastFireTime = now;

    // Создаём "пулю" - луч
    raycaster.setFromCamera(shooter, camera);
    const dir = new THREE.Vector3(0, 0, -1);
    dir.applyQuaternion(camera.quaternion);
    const origin = camera.position.clone().add(dir.clone().multiplyScalar(0.5));

    // Проверяем попадание во врагов
    let hitEnemy = null;
    let minDist = Infinity;
    enemies.forEach(enemy => {
        if (enemy.health <= 0) return;
        const box = new THREE.Box3().setFromObject(enemy.mesh);
        const ray = new THREE.Ray(origin, dir);
        const intersect = ray.intersectsBox(box);
        if (intersect) {
            const dist = origin.distanceTo(enemy.mesh.position);
            if (dist < minDist) {
                minDist = dist;
                hitEnemy = enemy;
            }
        }
    });
    if (hitEnemy) {
        const dmg = player.damage[weapon] || 15;
        hitEnemy.health -= dmg;
        if (hitEnemy.health <= 0) {
            // Убийство
            player.kills++;
            player.totalKills++;
            const moneyReward = 20 + Math.floor(Math.random() * 30);
            player.money += moneyReward;
            player.moneyEarned += moneyReward;
            player.enemiesKilled++;
            player.enemiesAlive--;
            // Шанс выпадения предмета
            if (Math.random() < 0.3) {
                const types = ['health', 'armor', 'money'];
                const type = types[Math.floor(Math.random() * types.length)];
                const pickup = createPickup(type);
                pickup.mesh.position.copy(hitEnemy.mesh.position);
                pickup.mesh.position.y = 0.5;
                scene.add(pickup.mesh);
                pickups.push(pickup);
            }
            // Удаляем врага
            scene.remove(hitEnemy.mesh);
            enemies = enemies.filter(e => e !== hitEnemy);
            updateHUD();
            saveProgress();
            // Проверка на завершение уровня
            if (player.enemiesAlive <= 0) {
                levelComplete();
            }
        }
    }

    // Эффект выстрела (вспышка)
    createMuzzleFlash();

    // Обновить HUD
    updateHUD();
}

function createMuzzleFlash() {
    // Простая вспышка - добавим свет
    const flash = new THREE.PointLight(0xffaa44, 2, 3);
    flash.position.copy(camera.position);
    flash.position.add(new THREE.Vector3(0, 0.2, -0.5));
    scene.add(flash);
    setTimeout(() => scene.remove(flash), 50);
}

function reloadWeapon() {
    if (player.isReloading) return;
    const weapon = player.weapon;
    if (player.ammo[weapon] >= player.maxAmmo[weapon]) return;
    if (player.reserveAmmo[weapon] <= 0) return;
    player.isReloading = true;
    hudElements.reload.style.display = 'block';
    const time = player.reloadTime[weapon] || 1000;
    setTimeout(() => {
        const need = player.maxAmmo[weapon] - player.ammo[weapon];
        const available = Math.min(need, player.reserveAmmo[weapon]);
        player.ammo[weapon] += available;
        player.reserveAmmo[weapon] -= available;
        player.isReloading = false;
        hudElements.reload.style.display = 'none';
        updateHUD();
    }, time);
}

function levelComplete() {
    player.levelComplete = true;
    player.levelsCompleted++;
    player.level++;
    // Показываем сообщение
    showMessage(t('game.message.level_complete'), [
        { text: t('game.message.next_level'), action: () => {
            hideMessage();
            loadLevel(player.level);
            player.gameActive = true;
            updateHUD();
            saveProgress();
        }},
        { text: t('game.message.return_menu'), action: () => {
            hideMessage();
            showMenu('main');
            player.gameActive = false;
            saveProgress();
        }}
    ]);
    saveProgress();
}

function gameOver() {
    player.gameActive = false;
    player.gameOver = true;
    showMessage(t('game.message.game_over'), [
        { text: t('game.message.retry'), action: () => {
            hideMessage();
            // Восстановить здоровье и броню
            player.health = player.maxHealth;
            player.armor = 0;
            loadLevel(player.level);
            player.gameActive = true;
            updateHUD();
        }},
        { text: t('game.message.return_menu'), action: () => {
            hideMessage();
            showMenu('main');
            player.gameActive = false;
        }}
    ]);
}

function showMessage(text, buttons) {
    messageBox.box.classList.add('active');
    messageBox.text.textContent = text;
    messageBox.buttons.innerHTML = '';
    buttons.forEach(btn => {
        const b = document.createElement('button');
        b.className = 'message-btn';
        b.textContent = btn.text;
        b.addEventListener('click', btn.action);
        messageBox.buttons.appendChild(b);
    });
}

function hideMessage() {
    messageBox.box.classList.remove('active');
}

function updateHUD() {
    hudElements.health.textContent = Math.round(player.health);
    hudElements.armor.textContent = Math.round(player.armor);
    hudElements.money.textContent = Math.round(player.money);
    hudElements.level.textContent = player.level;
    hudElements.enemies.textContent = player.enemiesAlive;
    const weaponName = t('game.hud.weapon.' + player.weapon);
    hudElements.weapon.textContent = weaponName;
    const ammo = player.ammo[player.weapon] || 0;
    const reserve = player.reserveAmmo[player.weapon] || 0;
    hudElements.ammo.textContent = `${ammo} / ${reserve}`;
}

// ============================
// СОХРАНЕНИЕ / ЗАГРУЗКА
// ============================
function saveProgress() {
    const data = {
        health: player.health,
        armor: player.armor,
        money: player.money,
        level: player.level,
        totalKills: player.totalKills,
        moneyEarned: player.moneyEarned,
        levelsCompleted: player.levelsCompleted,
        weapon: player.weapon,
        ammo: player.ammo,
        reserveAmmo: player.reserveAmmo,
        kills: player.kills,
    };
    localStorage.setItem('gameProgress', JSON.stringify(data));
}

function loadProgress() {
    const saved = localStorage.getItem('gameProgress');
    if (saved) {
        try {
            const data = JSON.parse(saved);
            player.health = data.health || 100;
            player.armor = data.armor || 0;
            player.money = data.money || 200;
            player.level = data.level || 1;
            player.totalKills = data.totalKills || 0;
            player.moneyEarned = data.moneyEarned || 0;
            player.levelsCompleted = data.levelsCompleted || 0;
            player.weapon = data.weapon || 'pistol';
            player.ammo = data.ammo || { pistol: 12, rifle: 30, sniper: 5 };
            player.reserveAmmo = data.reserveAmmo || { pistol: 36, rifle: 90, sniper: 15 };
            player.kills = data.kills || 0;
            // Обновить HUD
            updateHUD();
        } catch(e) {}
    }
}

// ============================
// ОСНОВНОЙ ЦИКЛ
// ============================
let lastTime = 0;
function animate(time) {
    requestAnimationFrame(animate);
    const delta = Math.min((time - lastTime) / 1000, 0.05);
    lastTime = time;

    if (player.gameActive && !player.gameOver && !player.levelComplete) {
        // Управление
        const forward = new THREE.Vector3(0, 0, -1);
        forward.applyQuaternion(camera.quaternion);
        forward.y = 0;
        forward.normalize();
        const right = new THREE.Vector3(1, 0, 0);
        right.applyQuaternion(camera.quaternion);
        right.y = 0;
        right.normalize();

        let moveVec = new THREE.Vector3();
        if (keys.w) moveVec.add(forward);
        if (keys.s) moveVec.sub(forward);
        if (keys.a) moveVec.sub(right);
        if (keys.d) moveVec.add(right);
        if (moveVec.length() > 0) {
            moveVec.normalize().multiplyScalar(moveSpeed * delta);
            camera.position.add(moveVec);
            // Ограничение по карте
            camera.position.x = Math.max(-18, Math.min(18, camera.position.x));
            camera.position.z = Math.max(-18, Math.min(18, camera.position.z));
        }

        // Стрельба
        if (mouseDown && !player.isReloading) {
            fireWeapon();
        }

        // Обновление врагов
        updateEnemies(delta);
        // Обновление предметов
        updatePickups(delta);

        // Обновление HUD
        updateHUD();

        // Автоматическая перезарядка, если патроны закончились и есть резерв
        if (player.ammo[player.weapon] === 0 && player.reserveAmmo[player.weapon] > 0 && !player.isReloading) {
            reloadWeapon();
        }
    }

    // Анимация врагов (подпрыгивание)
    enemies.forEach(enemy => {
        if (enemy.health > 0) {
            enemy.mesh.position.y = 0.5 + Math.sin(time * 0.002 + enemy.mesh.id) * 0.05;
        }
    });

    // Анимация предметов (вращение)
    pickups.forEach(p => {
        if (p.mesh) {
            p.mesh.rotation.y += delta * 2;
            p.mesh.position.y = 0.5 + Math.sin(time * 0.003 + p.mesh.id) * 0.1;
        }
    });

    renderer.render(scene, camera);
}