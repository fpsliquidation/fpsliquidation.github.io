// ==================== ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ ====================
let gameState = 'menu'; // menu, playing, paused, settings, shop, inventory, gameover, credits
let canvas, ctx;
let player = {
    x: 2, y: 2, angle: 0,
    health: 100, maxHealth: 100,
    armor: 0, maxArmor: 100,
    weapon: 'pistol',
    ammo: { pistol: 12, shotgun: 0, rifle: 0, smg: 0 },
    money: 0,
    level: 1,
    xp: 0,
    xpToNext: 100,
    kills: 0,
    wave: 1
};
let weapons = {
    pistol: { name: 'Пистолет', damage: 20, fireRate: 300, magSize: 12, reloadTime: 1000, price: 0, ammoType: 'pistol', auto: false },
    shotgun: { name: 'Дробовик', damage: 60, fireRate: 900, magSize: 6, reloadTime: 2000, price: 1000, ammoType: 'shotgun', auto: false },
    smg: { name: 'ПП', damage: 15, fireRate: 100, magSize: 30, reloadTime: 1500, price: 3000, ammoType: 'smg', auto: true },
    rifle: { name: 'Винтовка', damage: 40, fireRate: 500, magSize: 20, reloadTime: 1800, price: 5000, ammoType: 'rifle', auto: true }
};
let enemyTypes = {
    fsb: { name: 'ФСБ', health: 50, speed: 0.02, damage: 10, color: '#00f', xpReward: 20, moneyReward: 50 },
    gru: { name: 'ГРУ', health: 70, speed: 0.025, damage: 15, color: '#0f0', xpReward: 30, moneyReward: 80 },
    fbi: { name: 'ФБР', health: 60, speed: 0.022, damage: 12, color: '#f00', xpReward: 25, moneyReward: 70 },
    cia: { name: 'ЦРУ', health: 80, speed: 0.028, damage: 20, color: '#ff0', xpReward: 40, moneyReward: 100 }
};
let enemies = [];
let items = [];
let itemsOnGround = [];
let map = [
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,0,0,0,1,1,1,1,0,0,0,0,0,0,0,1],
    [1,0,0,0,1,0,0,1,0,0,0,0,0,0,0,1],
    [1,0,0,0,1,0,0,1,0,0,0,0,0,0,0,1],
    [1,0,0,0,1,0,0,1,0,0,0,0,0,0,0,1],
    [1,0,0,0,1,1,1,1,0,0,0,0,0,0,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1]
];
const mapWidth = map[0].length;
const mapHeight = map.length;
const TILE_SIZE = 64; // размер тайла в условных единицах (для raycasting)
const FOV = 90 * Math.PI / 180;
const NUM_RAYS = 640; // количество лучей (соответствует ширине канваса)
const MAX_DEPTH = 20;
const ENEMY_SIZE = 0.6;
const ITEM_SIZE = 0.4;
const PICKUP_DISTANCE = 1.0;
const SHOOT_RANGE = 100;
const ENEMY_ATTACK_RANGE = 1.5;
const ENEMY_ATTACK_COOLDOWN = 1000;
const WAVE_INTERVAL = 5000;
const RESPAWN_DELAY = 3000;

let lastTime = 0;
let keys = {};
let mouse = { x: 0, y: 0, locked: false };
let shooting = false;
let reloading = false;
let reloadTimeout = null;
let lastShotTime = 0;
let damageFlash = 0;
let pickupMessageTimeout = null;
let enemiesRemaining = 0;
let waveInProgress = false;
let spawnTimer = null;
let gameLoopId = null;

let settings = {
    language: 'ru',
    sensitivity: 1.0,
    volume: 80,
    fov: 90,
    crosshairColor: '#00ff00'
};

let locale = {};
let currentTranslations = {};

// ==================== ЛОКАЛИЗАЦИЯ ====================
async function loadLocale() {
    try {
        const response = await fetch('locale.json');
        if (!response.ok) throw new Error('Ошибка загрузки locale.json');
        locale = await response.json();
    } catch (e) {
        // fallback: встроенные переводы (минимальный набор)
        locale = {
            ru: {
                "menu.play": "Играть", "menu.settings": "Настройки", "menu.shop": "Магазин",
                "menu.inventory": "Инвентарь", "menu.credits": "Об игре", "menu.title": "SpecOps Cleaner",
                "settings.title": "Настройки", "settings.language": "Язык / Language",
                "settings.sensitivity": "Чувствительность мыши", "settings.volume": "Громкость",
                "settings.fov": "Поле зрения (FOV)", "settings.crosshairColor": "Цвет прицела",
                "settings.back": "Назад", "shop.title": "Магазин", "shop.money": "Деньги",
                "shop.back": "Назад", "inventory.title": "Инвентарь", "inventory.back": "Назад",
                "hud.ammo": "Патроны", "hud.money": "$", "hud.level": "Уровень",
                "hud.wave": "Волна", "hud.kills": "Убийств", "gameover.title": "Вы погибли",
                "gameover.kills": "Убийств", "gameover.wave": "Волна", "gameover.respawn": "Возродиться",
                "gameover.menu": "В меню", "pause.title": "Пауза", "pause.resume": "Продолжить",
                "pause.settings": "Настройки", "pause.quit": "Выход в меню", "credits.title": "Об игре",
                "credits.text": "SpecOps Cleaner — фан-игра в жанре FPS. Вы — боец, уничтожающий агентов спецслужб. Зарабатывайте деньги, покупайте оружие, прокачивайтесь. Игра создана в учебных целях, все совпадения случайны.",
                "credits.back": "Назад", "enemy.fsb": "ФСБ", "enemy.gru": "ГРУ", "enemy.fbi": "ФБР", "enemy.cia": "ЦРУ",
                "weapon.pistol": "Пистолет", "weapon.shotgun": "Дробовик", "weapon.smg": "ПП", "weapon.rifle": "Винтовка",
                "item.health": "Аптечка", "item.armor": "Броня", "item.ammo": "Патроны", "item.money": "Деньги",
                "pickup.health": "+50 здоровья", "pickup.armor": "+50 брони", "pickup.ammo": "+30 патронов",
                "pickup.money": "+100 денег", "levelup": "Уровень повышен!", "notenoughmoney": "Недостаточно денег",
                "reloading": "Перезарядка...", "wave.complete": "Волна зачищена!", "wave.start": "Волна {n} началась!"
            },
            en: { /* ... аналогично */ },
            de: {}, fr: {}, zh: {}
        };
    }
    setLanguage(settings.language);
}

function setLanguage(lang) {
    settings.language = lang;
    currentTranslations = locale[lang] || locale.ru;
    updateAllTexts();
}

function t(key, params = {}) {
    let text = currentTranslations[key] || locale.ru[key] || key;
    for (const [k, v] of Object.entries(params)) {
        text = text.replace(`{${k}}`, v);
    }
    return text;
}

function updateAllTexts() {
    // Обновляем все текстовые элементы на странице
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (key) el.textContent = t(key);
    });
    // Вручную обновляем динамические элементы
    document.getElementById('mainTitle').textContent = t('menu.title');
    // ... можно добавить для каждого
}

// ==================== ИНИЦИАЛИЗАЦИЯ ====================
function init() {
    canvas = document.getElementById('gameCanvas');
    ctx = canvas.getContext('2d');
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    
    // Загрузка локали
    loadLocale();
    
    // Загрузка сохранений
    loadProgress();
    
    // Применение настроек
    applySettings();
    
    // Навешиваем обработчики
    setupEventListeners();
    
    // Показываем главное меню
    showMenu('main');
}

function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}

function setupEventListeners() {
    // Кнопки меню
    document.getElementById('btnPlay').addEventListener('click', startGame);
    document.getElementById('btnSettings').addEventListener('click', () => showMenu('settings'));
    document.getElementById('btnShop').addEventListener('click', () => showMenu('shop'));
    document.getElementById('btnInventory').addEventListener('click', () => showMenu('inventory'));
    document.getElementById('btnCredits').addEventListener('click', () => showMenu('credits'));
    document.getElementById('btnBackFromSettings').addEventListener('click', () => showMenu('main'));
    document.getElementById('btnBackFromShop').addEventListener('click', () => showMenu('main'));
    document.getElementById('btnBackFromInventory').addEventListener('click', () => showMenu('main'));
    document.getElementById('btnBackFromCredits').addEventListener('click', () => showMenu('main'));
    document.getElementById('btnRespawn').addEventListener('click', respawnPlayer);
    document.getElementById('btnMainMenuFromGO').addEventListener('click', () => showMenu('main'));
    document.getElementById('btnResume').addEventListener('click', resumeGame);
    document.getElementById('btnSettingsFromPause').addEventListener('click', () => showMenu('settings'));
    document.getElementById('btnQuitToMenu').addEventListener('click', quitToMenu);
    
    // Настройки
    document.getElementById('langSelect').addEventListener('change', (e) => {
        setLanguage(e.target.value);
        saveSettings();
    });
    document.getElementById('sensitivity').addEventListener('input', (e) => {
        settings.sensitivity = parseFloat(e.target.value);
        document.getElementById('sensValue').textContent = settings.sensitivity.toFixed(1);
        saveSettings();
    });
    document.getElementById('volume').addEventListener('input', (e) => {
        settings.volume = parseInt(e.target.value);
        document.getElementById('volValue').textContent = settings.volume + '%';
        saveSettings();
    });
    document.getElementById('fov').addEventListener('input', (e) => {
        settings.fov = parseInt(e.target.value);
        document.getElementById('fovValue').textContent = settings.fov + '°';
        saveSettings();
    });
    document.getElementById('crosshairColor').addEventListener('input', (e) => {
        settings.crosshairColor = e.target.value;
        document.getElementById('crosshair').style.setProperty('--crosshair-color', settings.crosshairColor);
        saveSettings();
    });
    
    // Управление игрой
    document.addEventListener('keydown', (e) => {
        keys[e.key.toLowerCase()] = true;
        if (e.key === 'Escape' && gameState === 'playing') {
            pauseGame();
        } else if (e.key === 'r' && gameState === 'playing') {
            startReload();
        }
    });
    document.addEventListener('keyup', (e) => {
        keys[e.key.toLowerCase()] = false;
    });
    document.addEventListener('mousemove', (e) => {
        if (document.pointerLockElement === canvas && gameState === 'playing') {
            player.angle += e.movementX * 0.003 * settings.sensitivity;
            // Ограничение угла не обязательно
        }
    });
    document.addEventListener('mousedown', (e) => {
        if (e.button === 0 && gameState === 'playing') {
            shooting = true;
            shoot();
        }
    });
    document.addEventListener('mouseup', (e) => {
        if (e.button === 0) shooting = false;
    });
    canvas.addEventListener('click', () => {
        if (gameState === 'playing') {
            canvas.requestPointerLock();
        }
    });
}

function applySettings() {
    document.getElementById('langSelect').value = settings.language;
    document.getElementById('sensitivity').value = settings.sensitivity;
    document.getElementById('sensValue').textContent = settings.sensitivity.toFixed(1);
    document.getElementById('volume').value = settings.volume;
    document.getElementById('volValue').textContent = settings.volume + '%';
    document.getElementById('fov').value = settings.fov;
    document.getElementById('fovValue').textContent = settings.fov + '°';
    document.getElementById('crosshairColor').value = settings.crosshairColor;
    document.getElementById('crosshair').style.setProperty('--crosshair-color', settings.crosshairColor);
}

// ==================== СОХРАНЕНИЕ/ЗАГРУЗКА ====================
function saveProgress() {
    localStorage.setItem('specops_progress', JSON.stringify({
        player: player,
        settings: settings,
        enemiesRemaining: enemiesRemaining,
        waveInProgress: waveInProgress,
        enemies: enemies.map(e => ({ type: e.type, x: e.x, y: e.y, health: e.health })),
        itemsOnGround: itemsOnGround.map(i => ({ type: i.type, x: i.x, y: i.y }))
    }));
}

function loadProgress() {
    const saved = localStorage.getItem('specops_progress');
    if (saved) {
        try {
            const data = JSON.parse(saved);
            if (data.player) Object.assign(player, data.player);
            if (data.settings) Object.assign(settings, data.settings);
            if (data.enemiesRemaining) enemiesRemaining = data.enemiesRemaining;
            if (data.waveInProgress) waveInProgress = data.waveInProgress;
            if (data.enemies) {
                enemies = data.enemies.map(e => createEnemy(e.type, e.x, e.y, e.health));
            }
            if (data.itemsOnGround) {
                itemsOnGround = data.itemsOnGround.map(i => createItem(i.type, i.x, i.y));
            }
        } catch (e) {
            console.error('Ошибка загрузки сохранения', e);
        }
    }
}

function saveSettings() {
    localStorage.setItem('specops_settings', JSON.stringify(settings));
}

function loadSettings() {
    const saved = localStorage.getItem('specops_settings');
    if (saved) {
        try {
            Object.assign(settings, JSON.parse(saved));
        } catch (e) {}
    }
}

// ==================== МЕНЮ ====================
function showMenu(menu) {
    gameState = menu === 'main' ? 'menu' : menu;
    document.querySelectorAll('.overlay').forEach(el => el.classList.add('hidden'));
    if (menu === 'main') {
        document.getElementById('mainMenu').classList.remove('hidden');
        document.getElementById('hud').classList.add('hidden');
    } else if (menu === 'settings') {
        document.getElementById('settingsMenu').classList.remove('hidden');
    } else if (menu === 'shop') {
        document.getElementById('shopMenu').classList.remove('hidden');
        updateShopUI();
    } else if (menu === 'inventory') {
        document.getElementById('inventoryMenu').classList.remove('hidden');
        updateInventoryUI();
    } else if (menu === 'credits') {
        document.getElementById('creditsMenu').classList.remove('hidden');
    }
    updateAllTexts();
}

function startGame() {
    showMenu('playing');
    document.getElementById('hud').classList.remove('hidden');
    canvas.requestPointerLock();
    gameState = 'playing';
    if (!waveInProgress) {
        startWave();
    }
    gameLoopId = requestAnimationFrame(gameLoop);
}

function pauseGame() {
    if (gameState !== 'playing') return;
    gameState = 'paused';
    document.getElementById('pauseMenu').classList.remove('hidden');
    document.exitPointerLock();
    saveProgress();
}

function resumeGame() {
    document.getElementById('pauseMenu').classList.add('hidden');
    gameState = 'playing';
    canvas.requestPointerLock();
    gameLoopId = requestAnimationFrame(gameLoop);
}

function quitToMenu() {
    document.getElementById('pauseMenu').classList.add('hidden');
    document.getElementById('hud').classList.add('hidden');
    gameState = 'menu';
    document.exitPointerLock();
    saveProgress();
    showMenu('main');
}

function respawnPlayer() {
    player.health = player.maxHealth;
    player.armor = 0;
    player.x = 2;
    player.y = 2;
    player.angle = 0;
    enemies = [];
    itemsOnGround = [];
    enemiesRemaining = 0;
    waveInProgress = false;
    startWave();
    document.getElementById('gameOverMenu').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');
    gameState = 'playing';
    canvas.requestPointerLock();
    gameLoopId = requestAnimationFrame(gameLoop);
}

// ==================== ВОЛНЫ И ВРАГИ ====================
function startWave() {
    player.wave++;
    waveInProgress = true;
    enemiesRemaining = 5 + player.wave * 3;
    enemies = [];
    for (let i = 0; i < enemiesRemaining; i++) {
        spawnEnemyRandom();
    }
    updateHUD();
    showPickupMessage(t('wave.start', { n: player.wave }));
}

function spawnEnemyRandom() {
    const types = Object.keys(enemyTypes);
    const type = types[Math.floor(Math.random() * types.length)];
    // Найти случайную свободную позицию
    let x, y;
    do {
        x = Math.floor(Math.random() * mapWidth);
        y = Math.floor(Math.random() * mapHeight);
    } while (map[y][x] !== 0 || (Math.abs(x - player.x) < 5 && Math.abs(y - player.y) < 5));
    enemies.push(createEnemy(type, x + 0.5, y + 0.5));
}

function createEnemy(type, x, y, health = null) {
    const et = enemyTypes[type];
    return {
        type,
        name: et.name,
        x, y,
        health: health !== null ? health : et.health,
        maxHealth: et.health,
        speed: et.speed,
        damage: et.damage,
        color: et.color,
        xpReward: et.xpReward,
        moneyReward: et.moneyReward,
        lastAttack: 0,
        alive: true
    };
}

function updateEnemies(deltaTime) {
    for (let enemy of enemies) {
        if (!enemy.alive) continue;
        // Движение к игроку
        const dx = player.x - enemy.x;
        const dy = player.y - enemy.y;
        const dist = Math.sqrt(dx*dx + dy*dy);
        if (dist > 0.1) {
            const moveX = dx / dist * enemy.speed * deltaTime / 16;
            const moveY = dy / dist * enemy.speed * deltaTime / 16;
            // Проверка коллизий
            const newX = enemy.x + moveX;
            const newY = enemy.y + moveY;
            if (!isWall(newX, enemy.y)) enemy.x = newX;
            if (!isWall(enemy.x, newY)) enemy.y = newY;
        }
        // Атака
        if (dist < ENEMY_ATTACK_RANGE) {
            const now = Date.now();
            if (now - enemy.lastAttack > ENEMY_ATTACK_COOLDOWN) {
                enemy.lastAttack = now;
                damagePlayer(enemy.damage);
            }
        }
    }
}

function isWall(x, y) {
    const mapX = Math.floor(x);
    const mapY = Math.floor(y);
    return mapX < 0 || mapX >= mapWidth || mapY < 0 || mapY >= mapHeight || map[mapY][mapX] !== 0;
}

function damagePlayer(amount) {
    if (player.armor > 0) {
        const absorbed = Math.min(player.armor, amount * 0.5);
        player.armor -= absorbed;
        amount -= absorbed;
    }
    player.health -= amount;
    damageFlash = 1;
    if (player.health <= 0) {
        player.health = 0;
        gameOver();
    }
    updateHUD();
}

function gameOver() {
    gameState = 'gameover';
    document.getElementById('gameOverMenu').classList.remove('hidden');
    document.getElementById('goKills').textContent = player.kills;
    document.getElementById('goWave').textContent = player.wave;
    document.exitPointerLock();
    saveProgress();
}

// ==================== СТРЕЛЬБА ====================
function shoot() {
    if (reloading || gameState !== 'playing') return;
    const weapon = weapons[player.weapon];
    const now = Date.now();
    if (now - lastShotTime < weapon.fireRate) return;
    if (player.ammo[weapon.ammoType] <= 0) {
        startReload();
        return;
    }
    player.ammo[weapon.ammoType]--;
    lastShotTime = now;
    // Raycast для попадания
    const rayDirX = Math.cos(player.angle);
    const rayDirY = Math.sin(player.angle);
    // Проверка врагов
    let hitEnemy = null;
    let minDist = SHOOT_RANGE;
    for (let enemy of enemies) {
        if (!enemy.alive) continue;
        const dx = enemy.x - player.x;
        const dy = enemy.y - player.y;
        // Проекция на луч
        const t = dx * rayDirX + dy * rayDirY;
        if (t > 0 && t < minDist) {
            const perpDist = Math.abs(dx * rayDirY - dy * rayDirX);
            if (perpDist < ENEMY_SIZE / 2) {
                minDist = t;
                hitEnemy = enemy;
            }
        }
    }
    if (hitEnemy) {
        hitEnemy.health -= weapon.damage;
        if (hitEnemy.health <= 0) {
            killEnemy(hitEnemy);
        }
    }
    updateHUD();
}

function startReload() {
    if (reloading || gameState !== 'playing') return;
    const weapon = weapons[player.weapon];
    if (player.ammo[weapon.ammoType] >= weapon.magSize) return;
    reloading = true;
    showPickupMessage(t('reloading'));
    reloadTimeout = setTimeout(() => {
        const needed = weapon.magSize - player.ammo[weapon.ammoType];
        player.ammo[weapon.ammoType] = weapon.magSize;
        reloading = false;
        updateHUD();
    }, weapon.reloadTime);
}

function killEnemy(enemy) {
    enemy.alive = false;
    player.kills++;
    player.money += enemy.moneyReward;
    addXP(enemy.xpReward);
    enemiesRemaining--;
    // Шанс дропа предмета
    if (Math.random() < 0.5) {
        const itemTypes = ['health', 'armor', 'ammo', 'money'];
        const type = itemTypes[Math.floor(Math.random() * itemTypes.length)];
        itemsOnGround.push(createItem(type, enemy.x, enemy.y));
    }
    if (enemiesRemaining <= 0) {
        waveInProgress = false;
        showPickupMessage(t('wave.complete'));
        setTimeout(() => {
            if (gameState === 'playing') startWave();
        }, WAVE_INTERVAL);
    }
    updateHUD();
    saveProgress();
}

function addXP(amount) {
    player.xp += amount;
    while (player.xp >= player.xpToNext) {
        player.xp -= player.xpToNext;
        player.level++;
        player.xpToNext = Math.floor(player.xpToNext * 1.5);
        showPickupMessage(t('levelup'));
    }
    updateHUD();
}

// ==================== ПРЕДМЕТЫ ====================
function createItem(type, x, y) {
    return { type, x, y, alive: true };
}

function updateItems(deltaTime) {
    for (let item of itemsOnGround) {
        if (!item.alive) continue;
        const dx = player.x - item.x;
        const dy = player.y - item.y;
        const dist = Math.sqrt(dx*dx + dy*dy);
        if (dist < PICKUP_DISTANCE) {
            pickupItem(item);
        }
    }
    itemsOnGround = itemsOnGround.filter(i => i.alive);
}

function pickupItem(item) {
    item.alive = false;
    switch (item.type) {
        case 'health':
            player.health = Math.min(player.maxHealth, player.health + 50);
            showPickupMessage(t('pickup.health'));
            break;
        case 'armor':
            player.armor = Math.min(player.maxArmor, player.armor + 50);
            showPickupMessage(t('pickup.armor'));
            break;
        case 'ammo':
            const ammoType = weapons[player.weapon].ammoType;
            player.ammo[ammoType] = Math.min(player.ammo[ammoType] + 30, weapons[player.weapon].magSize * 2);
            showPickupMessage(t('pickup.ammo'));
            break;
        case 'money':
            player.money += 100;
            showPickupMessage(t('pickup.money'));
            break;
    }
    updateHUD();
    saveProgress();
}

function showPickupMessage(msg) {
    const el = document.getElementById('pickupMessage');
    el.textContent = msg;
    el.style.opacity = 1;
    clearTimeout(pickupMessageTimeout);
    pickupMessageTimeout = setTimeout(() => {
        el.style.opacity = 0;
    }, 2000);
}

// ==================== МАГАЗИН И ИНВЕНТАРЬ ====================
function updateShopUI() {
    const container = document.getElementById('shopItems');
    container.innerHTML = '';
    document.getElementById('shopMoney').textContent = player.money;
    for (const [key, weapon] of Object.entries(weapons)) {
        const owned = player.weapon === key || player.ammo[weapon.ammoType] > 0;
        const div = document.createElement('div');
        div.className = 'shop-item' + (player.money < weapon.price ? ' disabled' : '');
        div.innerHTML = `<span>${t('weapon.' + key)} (${t('weapon.damage')}: ${weapon.damage})</span><span>${weapon.price}$</span>`;
        if (weapon.price > 0 && player.money >= weapon.price) {
            div.addEventListener('click', () => buyWeapon(key));
        }
        container.appendChild(div);
    }
}

function buyWeapon(key) {
    const weapon = weapons[key];
    if (player.money < weapon.price) return;
    player.money -= weapon.price;
    player.weapon = key;
    // Даём полный магазин
    player.ammo[weapon.ammoType] = weapon.magSize;
    updateShopUI();
    updateHUD();
    saveProgress();
}

function updateInventoryUI() {
    const container = document.getElementById('inventoryItems');
    container.innerHTML = '';
    document.getElementById('invMoney').textContent = player.money;
    // Отображаем оружие
    for (const [key, weapon] of Object.entries(weapons)) {
        const div = document.createElement('div');
        div.className = 'inv-item';
        const ammo = player.ammo[weapon.ammoType] || 0;
        div.innerHTML = `<span>${t('weapon.' + key)}</span><span>${ammo}/${weapon.magSize}</span>`;
        container.appendChild(div);
    }
    // Отображаем характеристики игрока
    const statsDiv = document.createElement('div');
    statsDiv.className = 'inv-item';
    statsDiv.innerHTML = `<span>${t('hud.level')}: ${player.level}</span><span>${t('hud.kills')}: ${player.kills}</span>`;
    container.appendChild(statsDiv);
    const healthDiv = document.createElement('div');
    healthDiv.className = 'inv-item';
    healthDiv.innerHTML = `<span>${t('hud.health')}: ${player.health}/${player.maxHealth}</span><span>${t('hud.armor')}: ${player.armor}/${player.maxArmor}</span>`;
    container.appendChild(healthDiv);
}

// ==================== ИГРОВОЙ ЦИКЛ ====================
function gameLoop(timestamp) {
    if (gameState !== 'playing') return;
    const deltaTime = timestamp - lastTime;
    lastTime = timestamp;
    
    // Обновление игрока
    updatePlayer(deltaTime);
    updateEnemies(deltaTime);
    updateItems(deltaTime);
    
    // Рендер
    render();
    
    // Обновление HUD
    updateHUD();
    
    // Продолжение цикла
    gameLoopId = requestAnimationFrame(gameLoop);
}

function updatePlayer(deltaTime) {
    const moveSpeed = 0.05 * deltaTime / 16;
    const rotSpeed = 0.003 * deltaTime / 16;
    if (keys['w']) {
        const newX = player.x + Math.cos(player.angle) * moveSpeed;
        const newY = player.y + Math.sin(player.angle) * moveSpeed;
        if (!isWall(newX, player.y)) player.x = newX;
        if (!isWall(player.x, newY)) player.y = newY;
    }
    if (keys['s']) {
        const newX = player.x - Math.cos(player.angle) * moveSpeed;
        const newY = player.y - Math.sin(player.angle) * moveSpeed;
        if (!isWall(newX, player.y)) player.x = newX;
        if (!isWall(player.x, newY)) player.y = newY;
    }
    if (keys['a']) {
        const newX = player.x + Math.sin(player.angle) * moveSpeed;
        const newY = player.y - Math.cos(player.angle) * moveSpeed;
        if (!isWall(newX, player.y)) player.x = newX;
        if (!isWall(player.x, newY)) player.y = newY;
    }
    if (keys['d']) {
        const newX = player.x - Math.sin(player.angle) * moveSpeed;
        const newY = player.y + Math.cos(player.angle) * moveSpeed;
        if (!isWall(newX, player.y)) player.x = newX;
        if (!isWall(player.x, newY)) player.y = newY;
    }
    if (keys['arrowleft']) player.angle -= rotSpeed;
    if (keys['arrowright']) player.angle += rotSpeed;
    
    // Автоматическая стрельба для автоматического оружия
    if (shooting && weapons[player.weapon].auto) {
        shoot();
    }
    
    // Затухание урона
    if (damageFlash > 0) damageFlash -= 0.05;
    document.getElementById('damageOverlay').style.background = `rgba(255,0,0,${damageFlash * 0.5})`;
}

// ==================== РЕНДЕР ====================
function render() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Raycasting
    const fov = settings.fov * Math.PI / 180;
    const rayCount = canvas.width / 2;
    const angleStep = fov / rayCount;
    const startAngle = player.angle - fov / 2;
    
    // Пол
    ctx.fillStyle = '#333';
    ctx.fillRect(0, canvas.height / 2, canvas.width, canvas.height / 2);
    // Потолок
    ctx.fillStyle = '#111';
    ctx.fillRect(0, 0, canvas.width, canvas.height / 2);
    
    // Стены
    for (let i = 0; i < rayCount; i++) {
        const rayAngle = startAngle + i * angleStep;
        const rayDirX = Math.cos(rayAngle);
        const rayDirY = Math.sin(rayAngle);
        
        // DDA алгоритм
        let mapX = Math.floor(player.x);
        let mapY = Math.floor(player.y);
        let deltaDistX = Math.abs(1 / rayDirX);
        let deltaDistY = Math.abs(1 / rayDirY);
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
        let dist = 0;
        while (!hit && dist < MAX_DEPTH) {
            if (sideDistX < sideDistY) {
                sideDistX += deltaDistX;
                mapX += stepX;
                side = 0;
            } else {
                sideDistY += deltaDistY;
                mapY += stepY;
                side = 1;
            }
            if (mapX < 0 || mapX >= mapWidth || mapY < 0 || mapY >= mapHeight || map[mapY][mapX] === 1) {
                hit = true;
                if (side === 0) dist = (mapX - player.x + (1 - stepX) / 2) / rayDirX;
                else dist = (mapY - player.y + (1 - stepY) / 2) / rayDirY;
            }
        }
        
        // Проекция стены
        const lineHeight = canvas.height / (dist * Math.cos(rayAngle - player.angle));
        const drawStart = Math.floor(canvas.height / 2 - lineHeight / 2);
        const drawEnd = Math.floor(canvas.height / 2 + lineHeight / 2);
        
        // Цвет стены
        let color = side === 0 ? '#8B4513' : '#A0522D';
        ctx.fillStyle = color;
        ctx.fillRect(i * 2, drawStart, 2, drawEnd - drawStart);
    }
    
    // Спрайты (враги и предметы)
    renderSprites();
    
    // Прицел
    drawCrosshair();
}

function renderSprites() {
    const fov = settings.fov * Math.PI / 180;
    const allSprites = [];
    for (let enemy of enemies) {
        if (!enemy.alive) continue;
        allSprites.push({
            type: 'enemy',
            x: enemy.x,
            y: enemy.y,
            data: enemy
        });
    }
    for (let item of itemsOnGround) {
        if (!item.alive) continue;
        allSprites.push({
            type: 'item',
            x: item.x,
            y: item.y,
            data: item
        });
    }
    // Сортировка по дальности (от дальних к ближним)
    allSprites.sort((a, b) => {
        const da = (a.x - player.x) ** 2 + (a.y - player.y) ** 2;
        const db = (b.x - player.x) ** 2 + (b.y - player.y) ** 2;
        return db - da;
    });
    
    for (let sprite of allSprites) {
        const dx = sprite.x - player.x;
        const dy = sprite.y - player.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const angleToSprite = Math.atan2(dy, dx);
        let angleDiff = angleToSprite - player.angle;
        // Нормализация угла
        while (angleDiff > Math.PI) angleDiff -= 2 * Math.PI;
        while (angleDiff < -Math.PI) angleDiff += 2 * Math.PI;
        
        if (Math.abs(angleDiff) > fov / 2) continue;
        
        const screenX = Math.tan(angleDiff) / Math.tan(fov / 2);
        const spriteScreenX = (screenX + 1) / 2 * canvas.width;
        const spriteSize = canvas.height / (dist * Math.cos(angleDiff));
        
        if (sprite.type === 'enemy') {
            // Отрисовка врага
            const enemy = sprite.data;
            const halfSize = spriteSize * ENEMY_SIZE / 2;
            const top = canvas.height / 2 - halfSize;
            const bottom = canvas.height / 2 + halfSize;
            
            // Тело
            ctx.fillStyle = enemy.color;
            ctx.fillRect(spriteScreenX - halfSize / 2, top, halfSize, bottom - top);
            // Голова
            ctx.fillStyle = '#ffcc99';
            ctx.fillRect(spriteScreenX - halfSize / 4, top - halfSize / 2, halfSize / 2, halfSize / 2);
            // Глаза
            ctx.fillStyle = '#000';
            ctx.fillRect(spriteScreenX - halfSize / 6, top - halfSize / 3, halfSize / 10, halfSize / 10);
            ctx.fillRect(spriteScreenX + halfSize / 10, top - halfSize / 3, halfSize / 10, halfSize / 10);
        } else if (sprite.type === 'item') {
            // Отрисовка предмета
            const item = sprite.data;
            const halfSize = spriteSize * ITEM_SIZE / 2;
            const top = canvas.height / 2 - halfSize;
            ctx.fillStyle = item.type === 'health' ? '#0f0' : item.type === 'armor' ? '#00f' : item.type === 'ammo' ? '#ff0' : '#ffd700';
            ctx.fillRect(spriteScreenX - halfSize / 2, top, halfSize, halfSize);
        }
    }
}

function drawCrosshair() {
    const color = settings.crosshairColor || '#00ff00';
    const size = 10;
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - size, cy);
    ctx.lineTo(cx + size, cy);
    ctx.moveTo(cx, cy - size);
    ctx.lineTo(cx, cy + size);
    ctx.stroke();
}

// ==================== HUD ====================
function updateHUD() {
    if (gameState !== 'playing') return;
    // Здоровье
    const healthPercent = (player.health / player.maxHealth) * 100;
    document.getElementById('healthFill').style.width = healthPercent + '%';
    document.getElementById('healthText').textContent = Math.floor(player.health);
    // Броня
    const armorPercent = (player.armor / player.maxArmor) * 100;
    document.getElementById('armorFill').style.width = armorPercent + '%';
    document.getElementById('armorText').textContent = Math.floor(player.armor);
    // Патроны
    const weapon = weapons[player.weapon];
    document.getElementById('ammoCount').textContent = player.ammo[weapon.ammoType] || 0;
    document.getElementById('ammoMax').textContent = weapon.magSize;
    // Деньги
    document.getElementById('moneyCount').textContent = player.money;
    // Уровень
    document.getElementById('levelCount').textContent = player.level;
    // XP
    const xpPercent = (player.xp / player.xpToNext) * 100;
    document.getElementById('xpFill').style.width = xpPercent + '%';
    // Волна
    document.getElementById('waveCount').textContent = player.wave;
    // Убийства
    document.getElementById('killsCount').textContent = player.kills;
}

// ==================== ЗАПУСК ====================
window.addEventListener('load', () => {
    loadSettings();
    init();
});