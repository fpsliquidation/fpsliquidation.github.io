// ==================== ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ ====================
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const W = canvas.width;
const H = canvas.height;

let localeData = {};
let currentLang = 'ru';
let settings = {
    sensitivity: 1,
    volume: 0.5,
    difficulty: 'normal',
    language: 'ru'
};

let gameState = 'menu'; // 'menu', 'playing', 'paused', 'gameover', 'shop', 'settings'
let player, map, enemies, pickups, bullets, weapons, currentWeaponIndex, level, wave, enemySpawnQueue, spawnTimer, levelComplete, gameTime, lastTime;

// Текстуры
let wallTextures = {};
let floorTexture, ceilingTexture;
let enemySprites = {};
let pickupSprites = {};
let weaponSprites = {};

// ==================== ЗАГРУЗКА ЛОКАЛИЗАЦИИ ====================
async function loadLocale() {
    try {
        const response = await fetch('locale.json');
        localeData = await response.json();
        applyLanguage(settings.language);
    } catch (e) {
        console.error('Failed to load locale.json', e);
        // Fallback
        localeData = { ru: {} };
        applyLanguage('ru');
    }
}

function t(key) {
    const lang = localeData[currentLang] || localeData.ru || {};
    return lang[key] || key;
}

function applyLanguage(lang) {
    if (localeData[lang]) {
        currentLang = lang;
        settings.language = lang;
        updateAllUI();
    }
}

// ==================== ГЕНЕРАЦИЯ ТЕКСТУР ====================
function createWallTexture(type) {
    const size = 64;
    const texCanvas = document.createElement('canvas');
    texCanvas.width = size;
    texCanvas.height = size;
    const tctx = texCanvas.getContext('2d');

    switch(type) {
        case 1: // Кирпич
            tctx.fillStyle = '#8B4513';
            tctx.fillRect(0, 0, size, size);
            for (let i = 0; i < 8; i++) {
                for (let j = 0; j < 8; j++) {
                    const x = i * 8;
                    const y = j * 8;
                    tctx.fillStyle = (i + j) % 2 ? '#A0522D' : '#CD853F';
                    tctx.fillRect(x, y, 8, 8);
                    tctx.strokeStyle = '#333';
                    tctx.strokeRect(x, y, 8, 8);
                }
            }
            break;
        case 2: // Металл
            tctx.fillStyle = '#708090';
            tctx.fillRect(0, 0, size, size);
            for (let i = 0; i < size; i += 8) {
                tctx.fillStyle = '#778899';
                tctx.fillRect(i, 0, 2, size);
                tctx.fillRect(0, i, size, 2);
            }
            break;
        case 3: // Дерево
            tctx.fillStyle = '#8B5A2B';
            tctx.fillRect(0, 0, size, size);
            for (let i = 0; i < size; i += 4) {
                tctx.fillStyle = '#6B4226';
                tctx.fillRect(i, 0, 1, size);
                tctx.fillRect(0, i, size, 1);
            }
            break;
        case 4: // Бетон
            tctx.fillStyle = '#808080';
            tctx.fillRect(0, 0, size, size);
            for (let i = 0; i < size; i += 16) {
                tctx.fillStyle = '#696969';
                tctx.fillRect(i, 0, 1, size);
                tctx.fillRect(0, i, size, 1);
            }
            break;
        default:
            tctx.fillStyle = '#555';
            tctx.fillRect(0, 0, size, size);
    }
    return texCanvas;
}

function generateTextures() {
    for (let i = 1; i <= 4; i++) {
        wallTextures[i] = createWallTexture(i);
    }
    // Пол и потолок
    floorTexture = document.createElement('canvas');
    floorTexture.width = 64;
    floorTexture.height = 64;
    let fctx = floorTexture.getContext('2d');
    fctx.fillStyle = '#3a3a3a';
    fctx.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 64; i += 8) {
        fctx.strokeStyle = '#2a2a2a';
        fctx.strokeRect(i, i, 8, 8);
    }
    ceilingTexture = document.createElement('canvas');
    ceilingTexture.width = 64;
    ceilingTexture.height = 64;
    let cctx = ceilingTexture.getContext('2d');
    cctx.fillStyle = '#555';
    cctx.fillRect(0, 0, 64, 64);
}

function generateEnemySprite(type) {
    const spriteCanvas = document.createElement('canvas');
    spriteCanvas.width = 64;
    spriteCanvas.height = 64;
    const sctx = spriteCanvas.getContext('2d');
    // Базовая фигура
    sctx.fillStyle = '#000';
    sctx.beginPath();
    sctx.arc(32, 32, 25, 0, Math.PI * 2);
    sctx.fill();
    // Цвет по типу
    let color;
    switch(type) {
        case 'fsb': color = '#006600'; break;
        case 'gru': color = '#660000'; break;
        case 'fbi': color = '#000066'; break;
        case 'cia': color = '#666600'; break;
    }
    sctx.fillStyle = color;
    sctx.beginPath();
    sctx.arc(32, 32, 20, 0, Math.PI * 2);
    sctx.fill();
    // Глаза
    sctx.fillStyle = '#fff';
    sctx.beginPath();
    sctx.arc(24, 28, 5, 0, Math.PI * 2);
    sctx.arc(40, 28, 5, 0, Math.PI * 2);
    sctx.fill();
    sctx.fillStyle = '#000';
    sctx.beginPath();
    sctx.arc(24, 28, 2, 0, Math.PI * 2);
    sctx.arc(40, 28, 2, 0, Math.PI * 2);
    sctx.fill();
    // Рот
    sctx.strokeStyle = '#000';
    sctx.beginPath();
    sctx.moveTo(25, 38);
    sctx.lineTo(39, 38);
    sctx.stroke();
    return spriteCanvas;
}

function generatePickupSprite(type) {
    const spriteCanvas = document.createElement('canvas');
    spriteCanvas.width = 32;
    spriteCanvas.height = 32;
    const sctx = spriteCanvas.getContext('2d');
    switch(type) {
        case 'money':
            sctx.fillStyle = '#FFD700';
            sctx.beginPath();
            sctx.arc(16, 16, 10, 0, Math.PI * 2);
            sctx.fill();
            sctx.fillStyle = '#B8860B';
            sctx.font = 'bold 14px Arial';
            sctx.textAlign = 'center';
            sctx.fillText('$', 16, 21);
            break;
        case 'health':
            sctx.fillStyle = '#fff';
            sctx.fillRect(8, 8, 16, 16);
            sctx.fillStyle = '#f00';
            sctx.fillRect(10, 10, 12, 12);
            sctx.fillStyle = '#fff';
            sctx.fillRect(14, 8, 4, 16);
            sctx.fillRect(8, 14, 16, 4);
            break;
        case 'ammo':
            sctx.fillStyle = '#8B4513';
            sctx.fillRect(10, 10, 12, 12);
            sctx.fillStyle = '#FFD700';
            sctx.beginPath();
            sctx.arc(16, 16, 4, 0, Math.PI * 2);
            sctx.fill();
            break;
        case 'weapon':
            sctx.fillStyle = '#444';
            sctx.fillRect(5, 10, 22, 8);
            sctx.fillRect(10, 5, 6, 5);
            sctx.fillStyle = '#222';
            sctx.fillRect(3, 18, 26, 4);
            break;
    }
    return spriteCanvas;
}

// ==================== КАРТА ====================
function generateMap(width, height, complexity = 0.4) {
    let map = [];
    for (let y = 0; y < height; y++) {
        map[y] = [];
        for (let x = 0; x < width; x++) {
            if (x === 0 || y === 0 || x === width-1 || y === height-1) {
                map[y][x] = 1;
            } else {
                map[y][x] = Math.random() < complexity ? 1 + Math.floor(Math.random()*4) : 0;
            }
        }
    }
    // Гарантируем свободные зоны для игрока и врагов
    map[1][1] = 0;
    map[1][2] = 0;
    map[2][1] = 0;
    map[height-2][width-2] = 0;
    map[height-2][width-3] = 0;
    map[height-3][width-2] = 0;
    return map;
}

// ==================== ИГРОК ====================
function createPlayer() {
    return {
        x: 2,
        y: 2,
        angle: 0,
        health: 100,
        maxHealth: 100,
        armor: 0,
        money: 0,
        level: 1,
        xp: 0,
        xpToNext: 100,
        weapons: [
            { type: 'pistol', damage: 20, range: 10, accuracy: 0.9, ammo: 12, maxAmmo: 12, price: 0, owned: true }
        ],
        currentWeapon: 0,
        reloading: false,
        reloadTimer: 0,
        shootCooldown: 0,
        kills: 0
    };
}

function addWeaponToPlayer(type) {
    const weaponsCatalog = getWeaponsCatalog();
    const exists = player.weapons.find(w => w.type === type);
    if (exists) {
        // Пополнить патроны
        exists.ammo = exists.maxAmmo;
        return;
    }
    const template = weaponsCatalog[type];
    if (template) {
        player.weapons.push({ ...template, owned: true });
    }
}

function getWeaponsCatalog() {
    return {
        pistol: { type: 'pistol', damage: 20, range: 10, accuracy: 0.9, ammo: 12, maxAmmo: 12, price: 0 },
        shotgun: { type: 'shotgun', damage: 50, range: 6, accuracy: 0.7, ammo: 6, maxAmmo: 6, price: 500 },
        machinegun: { type: 'machinegun', damage: 15, range: 8, accuracy: 0.6, ammo: 30, maxAmmo: 30, price: 1000 },
        rifle: { type: 'rifle', damage: 80, range: 20, accuracy: 0.95, ammo: 5, maxAmmo: 5, price: 2000 }
    };
}

// ==================== ВРАГИ ====================
function createEnemy(type, x, y) {
    const stats = {
        fsb: { health: 50, damage: 5, speed: 1.5, xp: 10, money: 50 },
        gru: { health: 80, damage: 8, speed: 1.2, xp: 20, money: 100 },
        fbi: { health: 60, damage: 10, speed: 1.8, xp: 15, money: 80 },
        cia: { health: 100, damage: 15, speed: 1.0, xp: 30, money: 150 }
    };
    const s = stats[type] || stats.fsb;
    // Множитель сложности
    let diffMult = 1;
    if (settings.difficulty === 'easy') diffMult = 0.7;
    if (settings.difficulty === 'hard') diffMult = 1.5;
    return {
        type: type,
        x: x,
        y: y,
        health: s.health * diffMult,
        maxHealth: s.health * diffMult,
        damage: s.damage * diffMult,
        speed: s.speed,
        xp: s.xp,
        money: s.money,
        state: 'patrol',
        angle: Math.random() * Math.PI * 2,
        attackCooldown: 0,
        hitCooldown: 0,
        pathTimer: 0,
        sprite: enemySprites[type]
    };
}

// ==================== ПИКАПЫ ====================
function createPickup(type, x, y) {
    return {
        type: type,
        x: x,
        y: y,
        sprite: pickupSprites[type],
        amount: type === 'money' ? Math.floor(Math.random() * 100) + 50 : 1
    };
}

// ==================== ГЕНЕРАЦИЯ УРОВНЯ ====================
function startLevel(levelNum) {
    level = levelNum;
    map = generateMap(30 + level * 5, 30 + level * 5, 0.3 + level * 0.05);
    player.x = 2;
    player.y = 2;
    player.angle = 0;
    enemies = [];
    pickups = [];
    bullets = [];
    enemySpawnQueue = [];
    spawnTimer = 0;
    levelComplete = false;
    gameTime = 0;
    
    // Спавним врагов
    const enemyTypes = ['fsb', 'gru', 'fbi', 'cia'];
    const enemyCount = 5 + level * 2;
    for (let i = 0; i < enemyCount; i++) {
        let ex, ey;
        do {
            ex = Math.floor(Math.random() * (map[0].length - 2)) + 1;
            ey = Math.floor(Math.random() * (map.length - 2)) + 1;
        } while (map[ey][ex] !== 0 || (Math.abs(ex - player.x) < 3 && Math.abs(ey - player.y) < 3));
        const type = enemyTypes[Math.floor(Math.random() * enemyTypes.length)];
        enemies.push(createEnemy(type, ex, ey));
    }
    
    // Спавним немного пикапов
    for (let i = 0; i < 5; i++) {
        let px, py;
        do {
            px = Math.floor(Math.random() * (map[0].length - 2)) + 1;
            py = Math.floor(Math.random() * (map.length - 2)) + 1;
        } while (map[py][px] !== 0);
        const type = Math.random() < 0.4 ? 'money' : (Math.random() < 0.5 ? 'health' : 'ammo');
        pickups.push(createPickup(type, px, py));
    }
    
    gameState = 'playing';
    updateAllUI();
}

// ==================== ВВОД ====================
const keys = {};
let mouseDown = false;
let mouseMoveX = 0;

document.addEventListener('keydown', (e) => {
    keys[e.key.toLowerCase()] = true;
    if (e.key === 'Escape' && gameState === 'playing') {
        gameState = 'paused';
        showPauseMenu();
    } else if (e.key === 'e' || e.key === 'E') {
        interact();
    } else if (e.key === ' ' && gameState === 'playing') {
        shoot();
    } else if (e.key === 'r' || e.key === 'R') {
        reloadWeapon();
    }
});

document.addEventListener('keyup', (e) => {
    keys[e.key.toLowerCase()] = false;
});

canvas.addEventListener('mousedown', (e) => {
    if (gameState === 'playing' && e.button === 0) {
        mouseDown = true;
        shoot();
    }
});

canvas.addEventListener('mouseup', (e) => {
    if (e.button === 0) mouseDown = false;
});

canvas.addEventListener('mousemove', (e) => {
    if (gameState === 'playing' && document.pointerLockElement === canvas) {
        mouseMoveX = e.movementX || 0;
    }
});

canvas.addEventListener('click', () => {
    if (gameState === 'playing' && document.pointerLockElement !== canvas) {
        canvas.requestPointerLock();
    }
});

// ==================== СТРЕЛЬБА ====================
function shoot() {
    if (gameState !== 'playing' || player.reloading) return;
    const weapon = player.weapons[player.currentWeapon];
    if (!weapon || weapon.ammo <= 0) {
        showMessage(t('noAmmo'));
        return;
    }
    if (player.shootCooldown > 0) return;
    
    weapon.ammo--;
    player.shootCooldown = 0.2;
    
    // Трассировка луча
    const rayAngle = player.angle;
    const rayDirX = Math.cos(rayAngle);
    const rayDirY = Math.sin(rayAngle);
    let hitEnemy = null;
    let hitWall = false;
    let distance = 0;
    
    // Проверка врагов
    for (let enemy of enemies) {
        const dx = enemy.x - player.x;
        const dy = enemy.y - player.y;
        const dist = Math.sqrt(dx*dx + dy*dy);
        if (dist < weapon.range) {
            const angleToEnemy = Math.atan2(dy, dx);
            let angleDiff = angleToEnemy - rayAngle;
            while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
            while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
            if (Math.abs(angleDiff) < 0.15) { // попал
                hitEnemy = enemy;
                distance = dist;
                break;
            }
        }
    }
    
    if (hitEnemy) {
        // Урон с учётом точности
        const accuracyMod = Math.random() < weapon.accuracy ? 1 : 0.5;
        const damage = weapon.damage * accuracyMod;
        hitEnemy.health -= damage;
        hitEnemy.hitCooldown = 0.3;
        if (hitEnemy.health <= 0) {
            killEnemy(hitEnemy);
        }
    } else {
        // Проверка стены
        let rayX = player.x;
        let rayY = player.y;
        const step = 0.1;
        for (let d = 0; d < weapon.range; d += step) {
            rayX += rayDirX * step;
            rayY += rayDirY * step;
            const mapX = Math.floor(rayX);
            const mapY = Math.floor(rayY);
            if (mapY >= 0 && mapY < map.length && mapX >= 0 && mapX < map[0].length && map[mapY][mapX] > 0) {
                hitWall = true;
                break;
            }
        }
    }
    
    updateAmmoDisplay();
}

function reloadWeapon() {
    if (gameState !== 'playing' || player.reloading) return;
    const weapon = player.weapons[player.currentWeapon];
    if (!weapon || weapon.ammo === weapon.maxAmmo) return;
    player.reloading = true;
    player.reloadTimer = 1.5;
    showMessage(t('reloading'));
}

function killEnemy(enemy) {
    const index = enemies.indexOf(enemy);
    if (index > -1) enemies.splice(index, 1);
    player.kills++;
    player.money += enemy.money;
    player.xp += enemy.xp;
    checkLevelUp();
    // Дроп
    const dropType = Math.random() < 0.5 ? 'money' : (Math.random() < 0.3 ? 'health' : 'ammo');
    pickups.push(createPickup(dropType, enemy.x, enemy.y));
    showMessage(`${t(enemy.type)} ${t('kill')} +${enemy.money}$`);
    updateAllUI();
    if (enemies.length === 0) {
        levelComplete = true;
        showMessage(t('levelComplete'));
        setTimeout(() => startLevel(level + 1), 2000);
    }
}

function checkLevelUp() {
    while (player.xp >= player.xpToNext) {
        player.xp -= player.xpToNext;
        player.level++;
        player.xpToNext = Math.floor(player.xpToNext * 1.5);
        player.maxHealth += 10;
        player.health = player.maxHealth;
        showMessage(t('levelUp'));
    }
    updateAllUI();
}

// ==================== ВЗАИМОДЕЙСТВИЕ ====================
function interact() {
    // Подбор пикапов
    for (let i = pickups.length - 1; i >= 0; i--) {
        const p = pickups[i];
        const dx = p.x - player.x;
        const dy = p.y - player.y;
        if (Math.sqrt(dx*dx + dy*dy) < 0.5) {
            if (p.type === 'money') {
                player.money += p.amount;
                showMessage(`+${p.amount} $`);
            } else if (p.type === 'health') {
                if (player.health < player.maxHealth) {
                    player.health = Math.min(player.maxHealth, player.health + 25);
                    showMessage(t('pickupHealth'));
                } else {
                    showMessage(t('fullHealth'));
                    continue;
                }
            } else if (p.type === 'ammo') {
                const weapon = player.weapons[player.currentWeapon];
                weapon.ammo = weapon.maxAmmo;
                showMessage(t('pickupAmmo'));
            }
            pickups.splice(i, 1);
            updateAllUI();
            return;
        }
    }
}

// ==================== ОБНОВЛЕНИЕ ====================
function update(dt) {
    if (gameState !== 'playing') return;
    gameTime += dt;
    
    // Движение
    let moveSpeed = 2.5;
    let rotSpeed = 2.5 * settings.sensitivity;
    
    if (keys['w']) {
        const newX = player.x + Math.cos(player.angle) * moveSpeed * dt;
        const newY = player.y + Math.sin(player.angle) * moveSpeed * dt;
        if (map[Math.floor(newY)][Math.floor(player.x)] === 0) player.y = newY;
        if (map[Math.floor(player.y)][Math.floor(newX)] === 0) player.x = newX;
    }
    if (keys['s']) {
        const newX = player.x - Math.cos(player.angle) * moveSpeed * dt;
        const newY = player.y - Math.sin(player.angle) * moveSpeed * dt;
        if (map[Math.floor(newY)][Math.floor(player.x)] === 0) player.y = newY;
        if (map[Math.floor(player.y)][Math.floor(newX)] === 0) player.x = newX;
    }
    if (keys['a']) {
        const newX = player.x + Math.cos(player.angle + Math.PI/2) * moveSpeed * dt;
        const newY = player.y + Math.sin(player.angle + Math.PI/2) * moveSpeed * dt;
        if (map[Math.floor(newY)][Math.floor(player.x)] === 0) player.y = newY;
        if (map[Math.floor(player.y)][Math.floor(newX)] === 0) player.x = newX;
    }
    if (keys['d']) {
        const newX = player.x + Math.cos(player.angle - Math.PI/2) * moveSpeed * dt;
        const newY = player.y + Math.sin(player.angle - Math.PI/2) * moveSpeed * dt;
        if (map[Math.floor(newY)][Math.floor(player.x)] === 0) player.y = newY;
        if (map[Math.floor(player.y)][Math.floor(newX)] === 0) player.x = newX;
    }
    
    // Поворот от мыши
    player.angle += mouseMoveX * 0.002 * settings.sensitivity;
    mouseMoveX = 0;
    
    // Поворот стрелками
    if (keys['arrowleft']) player.angle -= rotSpeed * dt;
    if (keys['arrowright']) player.angle += rotSpeed * dt;
    
    // Перезарядка
    if (player.reloading) {
        player.reloadTimer -= dt;
        if (player.reloadTimer <= 0) {
            player.reloading = false;
            const weapon = player.weapons[player.currentWeapon];
            weapon.ammo = weapon.maxAmmo;
            updateAmmoDisplay();
        }
    }
    
    // Кулдаун выстрела
    if (player.shootCooldown > 0) player.shootCooldown -= dt;
    
    // Непрерывная стрельба при зажатой кнопке
    if (mouseDown && player.weapons[player.currentWeapon].type === 'machinegun') {
        shoot();
    }
    
    // Обновление врагов
    for (let enemy of enemies) {
        const dx = player.x - enemy.x;
        const dy = player.y - enemy.y;
        const dist = Math.sqrt(dx*dx + dy*dy);
        
        if (enemy.hitCooldown > 0) enemy.hitCooldown -= dt;
        if (enemy.attackCooldown > 0) enemy.attackCooldown -= dt;
        
        if (dist < 10) {
            // Враг видит игрока?
            let visible = true;
            // Простая проверка луча
            const step = 0.1;
            let rx = enemy.x, ry = enemy.y;
            const dxNorm = dx / dist, dyNorm = dy / dist;
            for (let d = 0; d < dist; d += step) {
                rx += dxNorm * step;
                ry += dyNorm * step;
                const mx = Math.floor(rx), my = Math.floor(ry);
                if (map[my] && map[my][mx] > 0) {
                    visible = false;
                    break;
                }
            }
            
            if (visible) {
                enemy.state = 'chase';
                // Движение к игроку
                const moveX = dxNorm * enemy.speed * dt;
                const moveY = dyNorm * enemy.speed * dt;
                const newX = enemy.x + moveX;
                const newY = enemy.y + moveY;
                if (map[Math.floor(newY)] && map[Math.floor(newY)][Math.floor(enemy.x)] === 0) enemy.y = newY;
                if (map[Math.floor(enemy.y)] && map[Math.floor(enemy.y)][Math.floor(newX)] === 0) enemy.x = newX;
                
                // Атака
                if (dist < 1.5 && enemy.attackCooldown <= 0) {
                    enemy.attackCooldown = 1;
                    player.health -= enemy.damage;
                    if (player.armor > 0) {
                        const absorbed = Math.min(player.armor, enemy.damage * 0.5);
                        player.armor -= absorbed;
                        player.health += absorbed; // компенсация
                    }
                    if (player.health <= 0) {
                        gameOver();
                    }
                    updateAllUI();
                }
            } else {
                enemy.state = 'patrol';
                // Случайное патрулирование
                enemy.pathTimer -= dt;
                if (enemy.pathTimer <= 0) {
                    enemy.pathTimer = Math.random() * 3 + 1;
                    enemy.angle = Math.random() * Math.PI * 2;
                }
                const moveX = Math.cos(enemy.angle) * enemy.speed * 0.5 * dt;
                const moveY = Math.sin(enemy.angle) * enemy.speed * 0.5 * dt;
                const newX = enemy.x + moveX;
                const newY = enemy.y + moveY;
                if (map[Math.floor(newY)] && map[Math.floor(newY)][Math.floor(enemy.x)] === 0) enemy.y = newY;
                if (map[Math.floor(enemy.y)] && map[Math.floor(enemy.y)][Math.floor(newX)] === 0) enemy.x = newX;
            }
        }
    }
    
    // Подбор пикапов при касании
    for (let i = pickups.length - 1; i >= 0; i--) {
        const p = pickups[i];
        const dx = p.x - player.x;
        const dy = p.y - player.y;
        if (Math.sqrt(dx*dx + dy*dy) < 0.3) {
            if (p.type === 'money') {
                player.money += p.amount;
            } else if (p.type === 'health') {
                if (player.health < player.maxHealth) {
                    player.health = Math.min(player.maxHealth, player.health + 25);
                }
            } else if (p.type === 'ammo') {
                const weapon = player.weapons[player.currentWeapon];
                weapon.ammo = weapon.maxAmmo;
            }
            pickups.splice(i, 1);
            updateAllUI();
        }
    }
}

function gameOver() {
    gameState = 'gameover';
    document.getElementById('final-stats').textContent = `${t('level')}: ${level}, ${t('money')}: ${player.money}, ${t('kill')}: ${player.kills}`;
    document.getElementById('game-over-menu').classList.remove('hidden');
    document.getElementById('menu-overlay').classList.remove('hidden');
}

// ==================== РЕНДЕРИНГ (РЕЙКАСТИНГ) ====================
function render() {
    // Очистка
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    
    // Пол и потолок (упрощённо)
    ctx.fillStyle = '#333';
    ctx.fillRect(0, H/2, W, H/2);
    ctx.fillStyle = '#555';
    ctx.fillRect(0, 0, W, H/2);
    
    if (gameState === 'playing' || gameState === 'paused' || gameState === 'gameover') {
        // Рейкастинг стен
        const fov = Math.PI / 3;
        const numRays = W;
        for (let i = 0; i < numRays; i++) {
            const rayAngle = player.angle - fov/2 + (i / numRays) * fov;
            const rayDirX = Math.cos(rayAngle);
            const rayDirY = Math.sin(rayAngle);
            
            let distance = 0;
            let hit = false;
            let mapX = Math.floor(player.x);
            let mapY = Math.floor(player.y);
            let side = 0;
            
            while (!hit && distance < 50) {
                distance += 0.05;
                const testX = player.x + rayDirX * distance;
                const testY = player.y + rayDirY * distance;
                mapX = Math.floor(testX);
                mapY = Math.floor(testY);
                if (mapY < 0 || mapY >= map.length || mapX < 0 || mapX >= map[0].length) {
                    hit = true;
                    distance = 50;
                } else if (map[mapY][mapX] > 0) {
                    hit = true;
                    // Определение стороны для текстуры
                    const wallX = testX - mapX;
                    const wallY = testY - mapY;
                    if (Math.abs(wallX) > Math.abs(wallY)) {
                        side = 0;
                    } else {
                        side = 1;
                    }
                }
            }
            
            // Коррекция рыбьего глаза
            const correctedDist = distance * Math.cos(rayAngle - player.angle);
            const lineHeight = (H / correctedDist) * 0.8;
            const drawStart = (H - lineHeight) / 2;
            const drawEnd = (H + lineHeight) / 2;
            
            // Выбор текстуры
            const texType = map[mapY] && map[mapX] ? map[mapY][mapX] : 1;
            const texture = wallTextures[texType] || wallTextures[1];
            
            // Вычисление координаты текстуры
            let wallX;
            if (side === 0) wallX = player.y + correctedDist * rayDirY;
            else wallX = player.x + correctedDist * rayDirX;
            wallX -= Math.floor(wallX);
            const texX = Math.floor(wallX * texture.width);
            
            // Рисование колонки
            const texHeight = texture.height;
            for (let y = drawStart; y < drawEnd; y++) {
                const texY = Math.floor(((y - drawStart) / lineHeight) * texHeight);
                const pixel = texture.getContext('2d').getImageData(texX, texY, 1, 1).data;
                ctx.fillStyle = `rgb(${pixel[0]},${pixel[1]},${pixel[2]})`;
                ctx.fillRect(i, y, 1, 1);
            }
        }
        
        // Спрайты (враги и пикапы)
        const sprites = [];
        for (let enemy of enemies) {
            sprites.push({ type: 'enemy', obj: enemy, sprite: enemy.sprite });
        }
        for (let pickup of pickups) {
            sprites.push({ type: 'pickup', obj: pickup, sprite: pickup.sprite });
        }
        // Сортировка по убыванию расстояния
        sprites.sort((a, b) => {
            const da = (a.obj.x - player.x)**2 + (a.obj.y - player.y)**2;
            const db = (b.obj.x - player.x)**2 + (b.obj.y - player.y)**2;
            return db - da;
        });
        
        for (let s of sprites) {
            const dx = s.obj.x - player.x;
            const dy = s.obj.y - player.y;
            const dist = Math.sqrt(dx*dx + dy*dy);
            if (dist < 0.1) continue;
            
            // Угол до спрайта
            const angle = Math.atan2(dy, dx);
            let angleDiff = angle - player.angle;
            while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
            while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
            
            if (Math.abs(angleDiff) > fov/2 + 0.2) continue;
            
            const screenX = (angleDiff / fov + 0.5) * W;
            const correctedDist = dist * Math.cos(angleDiff);
            const spriteHeight = (H / correctedDist) * 0.6;
            const spriteWidth = spriteHeight; // квадрат
            const drawStartY = (H - spriteHeight) / 2;
            const drawStartX = screenX - spriteWidth / 2;
            
            // Отрисовка спрайта
            if (s.sprite) {
                ctx.drawImage(s.sprite, drawStartX, drawStartY, spriteWidth, spriteHeight);
            }
        }
    }
    
    // Если меню, затемняем
    if (gameState !== 'playing') {
        // Рендер уже затемнён через overlay
    }
}

// ==================== UI ОБНОВЛЕНИЕ ====================
function updateAllUI() {
    document.getElementById('health-display').textContent = `${t('health')}: ${Math.round(player.health)}`;
    document.getElementById('armor-display').textContent = `${t('armor')}: ${Math.round(player.armor)}`;
    document.getElementById('money-display').textContent = `${t('money')}: ${player.money}`;
    document.getElementById('level-display').textContent = `${t('level')}: ${player.level}`;
    document.getElementById('xp-display').textContent = `${t('xp')}: ${player.xp}/${player.xpToNext}`;
    const weapon = player.weapons[player.currentWeapon];
    document.getElementById('ammo-display').textContent = `${t('ammo')}: ${weapon.ammo}/${weapon.maxAmmo}`;
    document.getElementById('weapon-display').textContent = t(weapon.type);
    document.getElementById('enemy-count').textContent = `${t('enemyRemaining')}: ${enemies.length}`;
    
    // Обновление кнопок меню
    document.getElementById('menu-title').textContent = t('gameTitle');
    document.getElementById('btn-start').textContent = t('startGame');
    document.getElementById('btn-continue').textContent = t('continueGame');
    document.getElementById('btn-settings').textContent = t('settings');
    document.getElementById('btn-shop').textContent = t('shop');
    document.getElementById('btn-reset').textContent = t('resetProgress');
    document.querySelector('#settings-menu h2').textContent = t('settings');
    document.querySelector('#shop-menu h2').textContent = t('shopTitle');
    document.querySelector('#pause-menu h2').textContent = t('pause');
    document.querySelector('#game-over-menu h2').textContent = t('gameOver');
    document.getElementById('btn-resume').textContent = t('resume');
    document.getElementById('btn-save').textContent = t('save');
    document.getElementById('btn-load').textContent = t('load');
    document.getElementById('btn-quit').textContent = t('quit');
    document.getElementById('btn-back-shop').textContent = t('back');
    document.getElementById('btn-back-settings').textContent = t('back');
    document.getElementById('btn-save-settings').textContent = t('save');
    document.getElementById('btn-restart').textContent = t('startGame');
    document.getElementById('btn-main-menu').textContent = t('back');
    
    // Обновление элементов магазина
    updateShop();
}

function updateShop() {
    const container = document.getElementById('shop-items');
    container.innerHTML = '';
    const catalog = getWeaponsCatalog();
    for (let key in catalog) {
        const w = catalog[key];
        const owned = player.weapons.some(pw => pw.type === w.type);
        const div = document.createElement('div');
        div.className = 'shop-item';
        div.innerHTML = `
            <div class="info">
                <strong>${t(w.type)}</strong><br>
                ${t('damage')}: ${w.damage} | ${t('range')}: ${w.range}<br>
                ${t('price')}: ${w.price}$
            </div>
        `;
        const btn = document.createElement('button');
        if (owned) {
            btn.textContent = '✓';
            btn.disabled = true;
        } else {
            btn.textContent = t('buy');
            btn.addEventListener('click', () => buyWeapon(w.type));
        }
        div.appendChild(btn);
        container.appendChild(div);
    }
}

function buyWeapon(type) {
    const catalog = getWeaponsCatalog();
    const w = catalog[type];
    if (player.money >= w.price) {
        player.money -= w.price;
        addWeaponToPlayer(type);
        updateAllUI();
    } else {
        showMessage(t('notEnoughMoney'));
    }
}

function showMessage(msg) {
    const el = document.getElementById('message');
    el.textContent = msg;
    el.style.display = 'block';
    clearTimeout(el._timeout);
    el._timeout = setTimeout(() => { el.style.display = 'none'; }, 2000);
}

// ==================== МЕНЮ ====================
function showMainMenu() {
    gameState = 'menu';
    document.getElementById('menu-overlay').classList.remove('hidden');
    document.getElementById('main-menu').classList.remove('hidden');
    document.getElementById('settings-menu').classList.add('hidden');
    document.getElementById('shop-menu').classList.add('hidden');
    document.getElementById('pause-menu').classList.add('hidden');
    document.getElementById('game-over-menu').classList.add('hidden');
}

function showSettingsMenu() {
    document.getElementById('main-menu').classList.add('hidden');
    document.getElementById('settings-menu').classList.remove('hidden');
}

function showShopMenu() {
    document.getElementById('main-menu').classList.add('hidden');
    document.getElementById('shop-menu').classList.remove('hidden');
    updateShop();
}

function showPauseMenu() {
    document.getElementById('menu-overlay').classList.remove('hidden');
    document.getElementById('pause-menu').classList.remove('hidden');
    document.getElementById('main-menu').classList.add('hidden');
    document.getElementById('settings-menu').classList.add('hidden');
    document.getElementById('shop-menu').classList.add('hidden');
    document.getElementById('game-over-menu').classList.add('hidden');
}

function hideAllMenus() {
    document.getElementById('menu-overlay').classList.add('hidden');
    document.getElementById('main-menu').classList.add('hidden');
    document.getElementById('settings-menu').classList.add('hidden');
    document.getElementById('shop-menu').classList.add('hidden');
    document.getElementById('pause-menu').classList.add('hidden');
    document.getElementById('game-over-menu').classList.add('hidden');
}

// ==================== СОХРАНЕНИЕ / ЗАГРУЗКА ====================
function saveGame() {
    const saveData = {
        player: player,
        level: level,
        enemies: enemies,
        pickups: pickups,
        map: map,
        gameTime: gameTime,
        settings: settings
    };
    localStorage.setItem('specops_hunter_save', JSON.stringify(saveData));
    showMessage(t('saved'));
}

function loadGame() {
    const data = localStorage.getItem('specops_hunter_save');
    if (data) {
        try {
            const parsed = JSON.parse(data);
            player = parsed.player;
            level = parsed.level;
            enemies = parsed.enemies;
            pickups = parsed.pickups;
            map = parsed.map;
            gameTime = parsed.gameTime;
            settings = parsed.settings || settings;
            applyLanguage(settings.language);
            updateAllUI();
            showMessage(t('loaded'));
            hideAllMenus();
            gameState = 'playing';
            return true;
        } catch (e) {
            console.error('Load failed', e);
        }
    }
    return false;
}

function resetProgress() {
    if (confirm(t('resetConfirm'))) {
        localStorage.removeItem('specops_hunter_save');
        player = createPlayer();
        level = 1;
        startLevel(1);
        updateAllUI();
    }
}

// ==================== ИНИЦИАЛИЗАЦИЯ ====================
async function init() {
    await loadLocale();
    generateTextures();
    enemySprites = {
        fsb: generateEnemySprite('fsb'),
        gru: generateEnemySprite('gru'),
        fbi: generateEnemySprite('fbi'),
        cia: generateEnemySprite('cia')
    };
    pickupSprites = {
        money: generatePickupSprite('money'),
        health: generatePickupSprite('health'),
        ammo: generatePickupSprite('ammo'),
        weapon: generatePickupSprite('weapon')
    };
    
    player = createPlayer();
    map = generateMap(30, 30);
    enemies = [];
    pickups = [];
    bullets = [];
    level = 1;
    gameTime = 0;
    
    // Обработчики кнопок
    document.getElementById('btn-start').addEventListener('click', () => {
        hideAllMenus();
        startLevel(1);
    });
    document.getElementById('btn-continue').addEventListener('click', () => {
        if (!loadGame()) {
            showMessage('No save found');
        }
    });
    document.getElementById('btn-settings').addEventListener('click', showSettingsMenu);
    document.getElementById('btn-shop').addEventListener('click', showShopMenu);
    document.getElementById('btn-reset').addEventListener('click', resetProgress);
    document.getElementById('btn-back-settings').addEventListener('click', showMainMenu);
    document.getElementById('btn-back-shop').addEventListener('click', showMainMenu);
    document.getElementById('btn-resume').addEventListener('click', () => {
        hideAllMenus();
        gameState = 'playing';
    });
    document.getElementById('btn-save').addEventListener('click', saveGame);
    document.getElementById('btn-load').addEventListener('click', () => {
        loadGame();
        hideAllMenus();
    });
    document.getElementById('btn-quit').addEventListener('click', showMainMenu);
    document.getElementById('btn-restart').addEventListener('click', () => {
        hideAllMenus();
        startLevel(1);
    });
    document.getElementById('btn-main-menu').addEventListener('click', showMainMenu);
    
    // Настройки
    document.getElementById('lang-select').addEventListener('change', (e) => {
        applyLanguage(e.target.value);
    });
    document.getElementById('sensitivity-slider').addEventListener('input', (e) => {
        settings.sensitivity = parseFloat(e.target.value);
    });
    document.getElementById('volume-slider').addEventListener('input', (e) => {
        settings.volume = parseFloat(e.target.value);
    });
    document.getElementById('difficulty-select').addEventListener('change', (e) => {
        settings.difficulty = e.target.value;
    });
    document.getElementById('btn-save-settings').addEventListener('click', () => {
        showMainMenu();
    });
    
    // Установить значения настроек в UI
    document.getElementById('lang-select').value = settings.language;
    document.getElementById('sensitivity-slider').value = settings.sensitivity;
    document.getElementById('volume-slider').value = settings.volume;
    document.getElementById('difficulty-select').value = settings.difficulty;
    
    showMainMenu();
    updateAllUI();
    
    // Игровой цикл
    lastTime = performance.now();
    function gameLoop(now) {
        const dt = Math.min((now - lastTime) / 1000, 0.1);
        lastTime = now;
        update(dt);
        render();
        requestAnimationFrame(gameLoop);
    }
    gameLoop(lastTime);
}

window.onload = init;