// Game Configuration
let GAME_WIDTH = 1200;
let GAME_HEIGHT = 800;
const PLAYER_SIZE = 20;
const PLAYER_SPEED = 5;
const TEAM_RED = 'red';
const TEAM_BLUE = 'blue';
const KILL_REWARD = 600;

// Weapon Types
const WEAPONS = {
    pistol: { name: 'Pistol', damage: 10, fireRate: 0.15, ammo: 30, maxAmmo: 30, cost: 0, speed: 8 },
    rifle: { name: 'Rifle', damage: 25, fireRate: 0.10, ammo: 30, maxAmmo: 30, cost: 2500, speed: 10 },
    smg: { name: 'SMG', damage: 12, fireRate: 0.08, ammo: 40, maxAmmo: 40, cost: 1500, speed: 9 },
    shotgun: { name: 'Shotgun', damage: 60, fireRate: 0.4, ammo: 8, maxAmmo: 8, cost: 1800, speed: 7 }
};

// Game State
const gameState = {
    players: [],
    bullets: [],
    particles: [],
    powerups: [],
    redScore: 0,
    blueScore: 0,
    gameOver: false,
    lastSpawnTime: 0
};

// Player Class
class Player {
    constructor(x, y, team) {
        this.x = x;
        this.y = y;
        this.team = team;
        this.vx = 0;
        this.vy = 0;
        this.width = PLAYER_SIZE;
        this.height = PLAYER_SIZE;
        this.angle = 0;
        this.hp = 100;
        this.maxHp = 100;
        this.money = 1000;
        this.weapon = 'pistol';
        this.ammo = WEAPONS.pistol.ammo;
        this.maxAmmo = WEAPONS.pistol.maxAmmo;
        this.lastShotTime = 0;
        this.isAlive = true;
        this.velocity = 0;
        this.isJumping = false;
        this.killCount = 0;
    }

    update(keys, mouseX, mouseY) {
        if (!this.isAlive) return;

        // Movement
        this.vx = 0;
        this.vy = 0;

        if (keys['w'] || keys['W']) this.vy -= PLAYER_SPEED;
        if (keys['s'] || keys['S']) this.vy += PLAYER_SPEED;
        if (keys['a'] || keys['A']) this.vx -= PLAYER_SPEED;
        if (keys['d'] || keys['D']) this.vx += PLAYER_SPEED;

        // Normalize diagonal movement
        const length = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
        if (length > 0) {
            this.vx = (this.vx / length) * PLAYER_SPEED;
            this.vy = (this.vy / length) * PLAYER_SPEED;
        }

        // Apply movement with collision
        const newX = this.x + this.vx;
        const newY = this.y + this.vy;

        if (newX > 0 && newX < GAME_WIDTH - this.width) this.x = newX;
        if (newY > 0 && newY < GAME_HEIGHT - this.height) this.y = newY;

        // Look at mouse
        this.angle = Math.atan2(mouseY - this.y, mouseX - this.x);
    }

    shoot() {
        if (!this.isAlive) return;

        const currentTime = Date.now();
        const fireRateMs = WEAPONS[this.weapon].fireRate * 1000;
        if (currentTime - this.lastShotTime < fireRateMs) return;

        this.lastShotTime = currentTime;
        const weaponData = WEAPONS[this.weapon];
        const speed = weaponData.speed;
        const bullet = new Bullet(
            this.x + Math.cos(this.angle) * 15,
            this.y + Math.sin(this.angle) * 15,
            Math.cos(this.angle) * speed,
            Math.sin(this.angle) * speed,
            this.team,
            weaponData.damage
        );
        bullet.shooter = this;
        gameState.bullets.push(bullet);
        // Infinite ammo - no decrement
        this.ammo = this.maxAmmo;

        // Muzzle flash
        createParticles(
            this.x + Math.cos(this.angle) * 15,
            this.y + Math.sin(this.angle) * 15,
            5,
            this.team === TEAM_RED ? '#ff6600' : '#6699ff'
        );
    }

    reload() {
        this.ammo = this.maxAmmo;
    }

    buyWeapon(weaponName) {
        if (!WEAPONS[weaponName]) return false;
        const cost = WEAPONS[weaponName].cost;
        if (this.money < cost) return false;
        
        this.money -= cost;
        this.weapon = weaponName;
        this.ammo = WEAPONS[weaponName].ammo;
        this.maxAmmo = WEAPONS[weaponName].maxAmmo;
        return true;
    }

    addMoney(amount) {
        this.money += amount;
    }

    takeDamage(damage) {
        this.hp -= damage;
        if (this.hp <= 0) {
            this.isAlive = false;
            createParticles(this.x, this.y, 15, this.getColor());
        }
    }

    kill(killer) {
        if (killer) {
            killer.killCount++;
            killer.addMoney(KILL_REWARD);
        }
        // Spawn powerups at death location
        spawnPowerup(this.x, this.y);
    }

    getColor() {
        return this.team === TEAM_RED ? '#ff4444' : '#4488ff';
    }

    draw(ctx) {
        if (!this.isAlive) return;

        const color = this.getColor();

        // Draw legs (2 legs)
        ctx.fillStyle = color;
        ctx.fillRect(this.x - 4, this.y + 6, 3, 9);  // Left leg
        ctx.fillRect(this.x + 1, this.y + 6, 3, 9);  // Right leg

        // Draw body (torso)
        ctx.fillStyle = color;
        ctx.fillRect(this.x - 6, this.y - 3, 12, 10);

        // Draw head
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(this.x, this.y - 10, 6, 0, Math.PI * 2);
        ctx.fill();

        // Draw eyes looking in direction
        ctx.fillStyle = '#000000';
        const eyeX = Math.cos(this.angle) * 2;
        const eyeY = Math.sin(this.angle) * 2;
        ctx.beginPath();
        ctx.arc(this.x - 2 + eyeX, this.y - 11 + eyeY, 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(this.x + 2 + eyeX, this.y - 11 + eyeY, 1.5, 0, Math.PI * 2);
        ctx.fill();

        // Draw left arm (resting)
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(this.x - 6, this.y - 1);
        ctx.lineTo(this.x - 11, this.y + 2);
        ctx.stroke();

        // Draw right arm (holding weapon, aiming)
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(this.x + 6, this.y - 1);
        ctx.lineTo(
            this.x + 6 + Math.cos(this.angle) * 12,
            this.y - 1 + Math.sin(this.angle) * 12
        );
        ctx.stroke();

        // Draw weapon (gun barrel)
        ctx.strokeStyle = '#333333';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(this.x + 6, this.y - 1);
        ctx.lineTo(
            this.x + 6 + Math.cos(this.angle) * 18,
            this.y - 1 + Math.sin(this.angle) * 18
        );
        ctx.stroke();

        // Draw HP bar
        ctx.fillStyle = '#333';
        ctx.fillRect(this.x - 15, this.y - 22, 30, 4);
        ctx.fillStyle = this.hp > 50 ? '#44ff44' : this.hp > 25 ? '#ffff44' : '#ff4444';
        ctx.fillRect(this.x - 15, this.y - 22, (this.hp / this.maxHp) * 30, 4);

        // Draw weapon name for current player
        if (this === currentPlayer) {
            ctx.fillStyle = '#ffff44';
            ctx.font = '12px Arial';
            ctx.textAlign = 'left';
            ctx.fillText(WEAPONS[this.weapon].name, this.x + 20, this.y - 5);
        }
    }
}

// Bullet Class
class Bullet {
    constructor(x, y, vx, vy, team, damage) {
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.team = team;
        this.radius = 3;
        this.damage = damage || 10;
        this.lifetime = 300; // frames
        this.shooter = null;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.lifetime--;

        // Check collisions with players
        for (let player of gameState.players) {
            if (!player.isAlive || player.team === this.team) continue;

            const dx = player.x - this.x;
            const dy = player.y - this.y;
            const dist = Math.sqrt(dx * dx + dy * dy);

            if (dist < player.width / 2 + this.radius) {
                // Don't take damage if shop is open
                if (player === currentPlayer && shopOpen) {
                    createParticles(this.x, this.y, 5, '#ffff00');
                    this.lifetime = 0;
                    return;
                }
                player.takeDamage(this.damage);
                if (!player.isAlive && this.shooter) {
                    this.shooter.kill(this.shooter);
                }
                createParticles(this.x, this.y, 5, '#ffff00');
                this.lifetime = 0;
                return;
            }
        }
    }

    isAlive() {
        return this.lifetime > 0 && this.x > 0 && this.x < GAME_WIDTH && this.y > 0 && this.y < GAME_HEIGHT;
    }

    draw(ctx) {
        ctx.fillStyle = this.team === TEAM_RED ? '#ff6600' : '#6699ff';
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
    }
}

// Particle Class
class Particle {
    constructor(x, y, vx, vy, color) {
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.color = color;
        this.lifetime = 30;
        this.gravity = 0.2;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.vy += this.gravity;
        this.lifetime--;
    }

    draw(ctx) {
        ctx.globalAlpha = this.lifetime / 30;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
    }
}

// Powerup Class
class Powerup {
    constructor(x, y, type) {
        this.x = x;
        this.y = y;
        this.type = type; // 'health', 'ammo', 'speed', 'damage'
        this.radius = 8;
        this.lifetime = 300; // 5 seconds at 60fps
        this.rotation = 0;
    }

    update() {
        this.lifetime--;
        this.rotation += 0.05;
    }

    apply(player) {
        switch(this.type) {
            case 'health':
                player.hp = Math.min(player.hp + 25, player.maxHp);
                break;
            case 'ammo':
                player.ammo = player.maxAmmo;
                break;
            case 'speed':
                // Temporary speed boost (would need timer implementation)
                player.speedBoostTime = 120; // 2 seconds
                break;
            case 'damage':
                // Temporary damage boost
                player.damageBoostTime = 120; // 2 seconds
                break;
        }
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.rotation);

        const colors = {
            health: '#00ff00',
            ammo: '#ffff00',
            speed: '#00ffff',
            damage: '#ff0000'
        };

        ctx.fillStyle = colors[this.type];
        ctx.globalAlpha = this.lifetime / 300; // Fade out
        ctx.fillRect(-this.radius, -this.radius, this.radius * 2, this.radius * 2);
        ctx.globalAlpha = 1;
        ctx.restore();
    }
}

// Spawn random powerup
function spawnPowerup(x, y) {
    const types = ['health', 'ammo', 'speed', 'damage'];
    const randomType = types[Math.floor(Math.random() * types.length)];
    gameState.powerups.push(new Powerup(x, y, randomType));
}

// Create particles
function createParticles(x, y, count, color) {
    for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count;
        const speed = 3 + Math.random() * 3;
        gameState.particles.push(new Particle(
            x,
            y,
            Math.cos(angle) * speed,
            Math.sin(angle) * speed,
            color
        ));
    }
}

// Spawn player
function spawnPlayer(team) {
    let x, y;
    if (team === TEAM_RED) {
        x = 100 + Math.random() * 200;
        y = 100 + Math.random() * 600;
    } else {
        x = GAME_WIDTH - 300 + Math.random() * 200;
        y = 100 + Math.random() * 600;
    }
    return new Player(x, y, team);
}

// Input handling
const keys = {};
let mouseX = GAME_WIDTH / 2;
let mouseY = GAME_HEIGHT / 2;
let playerTeam = TEAM_RED;
let currentPlayer = null;
let shopOpen = false;

document.addEventListener('keydown', (e) => {
    keys[e.key] = true;

    if (e.key.toLowerCase() === 'e') {
        if (currentPlayer) currentPlayer.reload();
    }

    if (e.key.toLowerCase() === 's') {
        toggleShop();
    }

    if (e.key.toLowerCase() === 'f') {
        toggleFullscreen();
    }

    if (e.key.toLowerCase() === 'r') {
        restartGame();
    }
});

document.addEventListener('keyup', (e) => {
    keys[e.key] = false;
});

document.addEventListener('mousemove', (e) => {
    const canvas = document.getElementById('gameCanvas');
    const rect = canvas.getBoundingClientRect();
    mouseX = (e.clientX - rect.left) * (canvas.width / rect.width);
    mouseY = (e.clientY - rect.top) * (canvas.height / rect.height);
});

document.addEventListener('click', () => {
    if (!shopOpen && currentPlayer && currentPlayer.isAlive) {
        currentPlayer.shoot();
    }
});

// Game initialization
function initGame() {
    gameState.players = [];
    gameState.bullets = [];
    gameState.particles = [];
    gameState.redScore = 0;
    gameState.blueScore = 0;
    gameState.gameOver = false;

    // Spawn initial players
    spawnTeam(TEAM_RED, 5);
    spawnTeam(TEAM_BLUE, 5);

    playerTeam = TEAM_RED;
    currentPlayer = gameState.players.find(p => p.team === TEAM_RED && p.isAlive);
    shopOpen = false;
    updateShopUI();
}

function toggleShop() {
    // Only allow opening the shop when the current player is inside their team's spawn
    if (!currentPlayer) return;
    if (!shopOpen) {
        if (!isInTeamSpawn(currentPlayer)) {
            return; // Do not open if not in spawn
        }
    }

    shopOpen = !shopOpen;
    updateShopUI();
}

// Return true if a player is within their team's spawn area
function isInTeamSpawn(player) {
    if (!player) return false;
    if (player.team === TEAM_RED) {
        return player.x < 250;
    } else if (player.team === TEAM_BLUE) {
        return player.x > GAME_WIDTH - 250;
    }
    return false;
}

function toggleFullscreen() {
    const container = document.getElementById('gameContainer');
    const btn = document.getElementById('fullscreenBtn');
    
    if (!document.fullscreenElement) {
        container.requestFullscreen().then(() => {
            container.classList.add('fullscreen');
            btn.textContent = 'Exit Fullscreen';
            handleResize();
        }).catch(err => {
            console.error('Fullscreen request failed:', err);
        });
    } else {
        document.exitFullscreen().then(() => {
            container.classList.remove('fullscreen');
            btn.textContent = 'Fullscreen';
            handleResize();
        });
    }
}

function handleResize() {
    const container = document.getElementById('gameContainer');
    const rect = container.getBoundingClientRect();
    canvas.width = rect.width;
    canvas.height = rect.height;
    GAME_WIDTH = rect.width;
    GAME_HEIGHT = rect.height;
}

function updateShopUI() {
    const shopDiv = document.getElementById('shop');
    const itemsDiv = document.getElementById('shopItems');
    
    if (!shopOpen) {
        shopDiv.style.display = 'none';
        return;
    }

    shopDiv.style.display = 'block';
    itemsDiv.innerHTML = '';

    for (const [key, weapon] of Object.entries(WEAPONS)) {
        const canBuy = currentPlayer && currentPlayer.money >= weapon.cost;
        const color = canBuy ? '#44ff44' : '#ff6666';
        const ownedClass = currentPlayer && currentPlayer.weapon === key ? ' [OWNED]' : '';
        
        const item = document.createElement('div');
        item.style.color = color;
        item.style.marginBottom = '5px';
        item.style.cursor = weapon.cost > 0 ? 'pointer' : 'default';
        item.innerHTML = `<span style="color: #cccccc;">[</span><span onclick="buyWeapon('${key}')" style="text-decoration: underline;">${weapon.name}</span><span style="color: #cccccc;">] $${weapon.cost}${ownedClass}</span>`;
        itemsDiv.appendChild(item);
    }
}

function buyWeapon(weaponName) {
    if (currentPlayer && currentPlayer.buyWeapon(weaponName)) {
        updateShopUI();
    }
}

function updateAI(player) {
    if (!player.isAlive) return;

    // Find enemies
    const enemies = gameState.players.filter(p => p.team !== player.team && p.isAlive);
    
    if (enemies.length === 0) {
        // Patrol if no enemies
        player.x += (Math.random() - 0.5) * 2;
        player.y += (Math.random() - 0.5) * 2;
        player.x = Math.max(0, Math.min(GAME_WIDTH - player.width, player.x));
        player.y = Math.max(0, Math.min(GAME_HEIGHT - player.height, player.y));
        return;
    }

    // Find nearest enemy
    let nearestEnemy = enemies[0];
    let nearestDist = Infinity;
    for (let enemy of enemies) {
        const dx = enemy.x - player.x;
        const dy = enemy.y - player.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < nearestDist) {
            nearestDist = dist;
            nearestEnemy = enemy;
        }
    }

    const dx = nearestEnemy.x - player.x;
    const dy = nearestEnemy.y - player.y;
    const distToEnemy = Math.sqrt(dx * dx + dy * dy);

    // Buy better weapons if enough money
    if (player.money >= 2500 && player.weapon === 'pistol') {
        player.buyWeapon('rifle');
    } else if (player.money >= 1500 && player.weapon === 'pistol' && Math.random() < 0.5) {
        player.buyWeapon('smg');
    }

    // Aim at enemy
    player.angle = Math.atan2(dy, dx);

    // Smart movement toward enemy
    const optimalDistance = 200;
    const moveForce = 1.5;

    if (distToEnemy < optimalDistance) {
        // Move away to maintain distance
        player.x -= (dx / distToEnemy) * moveForce;
        player.y -= (dy / distToEnemy) * moveForce;
    } else {
        // Move closer
        player.x += (dx / distToEnemy) * moveForce;
        player.y += (dy / distToEnemy) * moveForce;
    }

    // Strafe movement (side to side while fighting)
    if (distToEnemy < 400) {
        const strafeAmount = Math.sin(Date.now() / 300) * 2;
        const perpX = -dy / distToEnemy;
        const perpY = dx / distToEnemy;
        player.x += perpX * strafeAmount;
        player.y += perpY * strafeAmount;
    }

    // Keep in bounds
    player.x = Math.max(0, Math.min(GAME_WIDTH - player.width, player.x));
    player.y = Math.max(0, Math.min(GAME_HEIGHT - player.height, player.y));

    // Intelligent shooting
    if (distToEnemy < 500) {
        // Check if there's a clear line of sight
        const hasLineOfSight = !gameState.players.some(p => {
            if (p === player || p === nearestEnemy || !p.isAlive) return false;
            
            // Simple line of sight check
            const px = p.x - player.x;
            const py = p.y - player.y;
            const ex = nearestEnemy.x - player.x;
            const ey = nearestEnemy.y - player.y;
            
            const cross = Math.abs(px * ey - py * ex);
            const dist = Math.sqrt(ex * ex + ey * ey);
            return cross / dist < 20;
        });

        // Shoot more accurately at closer targets
        const accuracy = Math.max(0.2, 1 - (distToEnemy / 500));
        const shootChance = accuracy * 0.8;
        
        if (hasLineOfSight && Math.random() < shootChance) {
            player.shoot();
        }
    }

    // If taking damage, be more aggressive
    if (player.hp < 50) {
        // Move more aggressively
        if (distToEnemy > 100) {
            player.x += (dx / distToEnemy) * 2;
            player.y += (dy / distToEnemy) * 2;
        }
        // Shoot more
        if (distToEnemy < 400 && Math.random() < 0.6) {
            player.shoot();
        }
    }
}

function drawMinimap() {
    // Background
    minimapCtx.fillStyle = '#0a0a0a';
    minimapCtx.fillRect(0, 0, MINIMAP_WIDTH, MINIMAP_HEIGHT);

    // Grid
    minimapCtx.strokeStyle = '#333';
    minimapCtx.lineWidth = 1;
    const gridSize = 50;
    for (let x = 0; x <= MINIMAP_WIDTH; x += gridSize) {
        minimapCtx.beginPath();
        minimapCtx.moveTo(x, 0);
        minimapCtx.lineTo(x, MINIMAP_HEIGHT);
        minimapCtx.stroke();
    }
    for (let y = 0; y <= MINIMAP_HEIGHT; y += gridSize) {
        minimapCtx.beginPath();
        minimapCtx.moveTo(0, y);
        minimapCtx.lineTo(MINIMAP_WIDTH, y);
        minimapCtx.stroke();
    }

    // Border
    minimapCtx.strokeStyle = '#666';
    minimapCtx.lineWidth = 2;
    minimapCtx.strokeRect(0, 0, MINIMAP_WIDTH, MINIMAP_HEIGHT);

    // Calculate scale
    const scaleX = MINIMAP_WIDTH / GAME_WIDTH;
    const scaleY = MINIMAP_HEIGHT / GAME_HEIGHT;

    // Draw players
    for (let player of gameState.players) {
        if (!player.isAlive) continue;

        const mmX = player.x * scaleX;
        const mmY = player.y * scaleY;

        if (player === currentPlayer) {
            // Current player - yellow triangle
            minimapCtx.fillStyle = '#ffff44';
            minimapCtx.beginPath();
            minimapCtx.moveTo(mmX, mmY - 5);
            minimapCtx.lineTo(mmX - 4, mmY + 4);
            minimapCtx.lineTo(mmX + 4, mmY + 4);
            minimapCtx.closePath();
            minimapCtx.fill();
        } else {
            // Other players - circles
            minimapCtx.fillStyle = player.team === TEAM_RED ? '#ff4444' : '#4488ff';
            minimapCtx.beginPath();
            minimapCtx.arc(mmX, mmY, 3, 0, Math.PI * 2);
            minimapCtx.fill();
        }
    }
}


function spawnTeam(team, count) {
    for (let i = 0; i < count; i++) {
        gameState.players.push(spawnPlayer(team));
    }
}

function restartGame() {
    initGame();
}

// Respawn dead players
function respawnDeadPlayers() {
    const redCount = gameState.players.filter(p => p.team === TEAM_RED && p.isAlive).length;
    const blueCount = gameState.players.filter(p => p.team === TEAM_BLUE && p.isAlive).length;

    if (redCount === 0) gameState.redScore++;
    if (blueCount === 0) gameState.blueScore++;

    if (redCount === 0) spawnTeam(TEAM_RED, 5);
    if (blueCount === 0) spawnTeam(TEAM_BLUE, 5);
}

// Main game loop
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const minimapCanvas = document.getElementById('minimap');
const minimapCtx = minimapCanvas.getContext('2d');

const MINIMAP_WIDTH = 200;
const MINIMAP_HEIGHT = 150;

function gameLoop() {
    // Update
    if (!currentPlayer || !currentPlayer.isAlive) {
        currentPlayer = gameState.players.find(p => p.team === playerTeam && p.isAlive);
        if (currentPlayer) {
            updateShopUI();
        }
    }

    for (let player of gameState.players) {
        if (player === currentPlayer) {
            player.update(keys, mouseX, mouseY);
            // Track shooter for each bullet
            player.lastShotBulletCount = gameState.bullets.length;
        } else {
            // AI behavior
            updateAI(player);
        }
    }

    for (let bullet of gameState.bullets) {
        bullet.update();
    }
    gameState.bullets = gameState.bullets.filter(b => b.isAlive());

    for (let particle of gameState.particles) {
        particle.update();
    }
    gameState.particles = gameState.particles.filter(p => p.lifetime > 0);

    // Update powerups
    for (let powerup of gameState.powerups) {
        powerup.update();
    }
    gameState.powerups = gameState.powerups.filter(p => p.lifetime > 0);

    // Check powerup collisions
    if (currentPlayer && currentPlayer.isAlive) {
        for (let i = gameState.powerups.length - 1; i >= 0; i--) {
            const powerup = gameState.powerups[i];
            const dx = currentPlayer.x - powerup.x;
            const dy = currentPlayer.y - powerup.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < currentPlayer.width / 2 + powerup.radius) {
                powerup.apply(currentPlayer);
                createParticles(powerup.x, powerup.y, 10, '#ffff00');
                gameState.powerups.splice(i, 1);
            }
        }
    }

    respawnDeadPlayers();

    // Draw
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // Draw spawning zones
    ctx.fillStyle = 'rgba(255, 68, 68, 0.1)';
    ctx.fillRect(0, 0, 250, GAME_HEIGHT);
    ctx.fillStyle = 'rgba(68, 136, 255, 0.1)';
    ctx.fillRect(GAME_WIDTH - 250, 0, 250, GAME_HEIGHT);

    // Draw players
    for (let player of gameState.players) {
        player.draw(ctx);
    }

    // Draw bullets
    for (let bullet of gameState.bullets) {
        bullet.draw(ctx);
    }

    // Draw particles
    for (let particle of gameState.particles) {
        particle.draw(ctx);
    }

    // Draw powerups
    for (let powerup of gameState.powerups) {
        powerup.draw(ctx);
    }

    // Draw minimap
    drawMinimap();

    // Update UI
    document.getElementById('redScore').textContent = gameState.redScore;
    document.getElementById('blueScore').textContent = gameState.blueScore;

    if (currentPlayer) {
        document.getElementById('playerHp').textContent = Math.max(0, currentPlayer.hp);
        document.getElementById('playerTeam').textContent = currentPlayer.team.toUpperCase();
        document.getElementById('playerTeam').className = currentPlayer.team === TEAM_RED ? 'team-red' : 'team-blue';
        document.getElementById('ammoCount').textContent = '∞';
        document.getElementById('weaponName').textContent = WEAPONS[currentPlayer.weapon].name;
        document.getElementById('money').textContent = currentPlayer.money;
    }

    requestAnimationFrame(gameLoop);
}

// Start game
document.getElementById('fullscreenBtn').addEventListener('click', toggleFullscreen);
window.addEventListener('fullscreenchange', () => {
    const container = document.getElementById('gameContainer');
    if (!document.fullscreenElement && container.classList.contains('fullscreen')) {
        container.classList.remove('fullscreen');
        document.getElementById('fullscreenBtn').textContent = 'Fullscreen';
        handleResize();
    }
});
initGame();
gameLoop();
