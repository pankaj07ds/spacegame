document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');

    // Set canvas dimensions
    canvas.width = 800;
    canvas.height = 600;

    console.log("Game initialized");

    // High score management
    let highScore = localStorage.getItem('spaceShooterHighScore') || 0;
    highScore = parseInt(highScore, 10);
    
    // Function to update high score
    function updateHighScore() {
        if (score > highScore) {
            highScore = score;
            localStorage.setItem('spaceShooterHighScore', highScore);
            return true; // New high score achieved
        }
        return false;
    }

    // Sound effects
    const sounds = {
        shoot: new Audio('https://assets.mixkit.co/active_storage/sfx/2004/2004-preview.mp3'),
        explosion: new Audio('https://assets.mixkit.co/active_storage/sfx/270/270-preview.mp3'),
        gameOver: new Audio('https://assets.mixkit.co/active_storage/sfx/566/566-preview.mp3'),
        gameStart: new Audio('https://assets.mixkit.co/active_storage/sfx/1184/1184-preview.mp3'),
        enemyAppear: new Audio('https://assets.mixkit.co/active_storage/sfx/1204/1204-preview.mp3'),
        bgTransition: new Audio('https://assets.mixkit.co/active_storage/sfx/209/209-preview.mp3'),
        backgroundMusic: new Audio('https://assets.mixkit.co/active_storage/sfx/956/956-preview.mp3'),
        grenade: new Audio('https://assets.mixkit.co/active_storage/sfx/1673/1673-preview.mp3'),
        laser: new Audio('https://assets.mixkit.co/active_storage/sfx/2568/2568-preview.mp3'),
        rapidFire: new Audio('https://assets.mixkit.co/active_storage/sfx/464/464-preview.mp3')
    };

    // Set sound properties
    sounds.backgroundMusic.loop = true;
    sounds.backgroundMusic.volume = 0.3;
    sounds.shoot.volume = 0.4;
    sounds.explosion.volume = 0.6;
    
    // Function to play sound with prevention of overlapping instances
    function playSound(sound) {
        // For background music, just play directly
        if (sound === sounds.backgroundMusic) {
            sound.play().catch(e => console.log("Audio play failed:", e));
            return;
        }
        
        // Clone the sound to allow multiple instances
        const soundClone = sound.cloneNode();
        soundClone.volume = sound.volume;
        soundClone.play().catch(e => console.log("Audio play failed:", e));
    }

    // Background images
    const backgrounds = [
        'https://i.redd.it/g4crddfnmt9a1.jpg',
        'https://i.pinimg.com/originals/a1/2f/22/a12f22645d60639d5b17745854d5d9f9.jpg',
        'https://www.wallpaperflare.com/static/310/762/497/landscape-planet-science-fiction-fantasy-art-wallpaper.jpg'
    ];
    const backgroundImages = [];
    let currentBackgroundIndex = 0;
    let nextBackgroundIndex = 1;
    let lastBackgroundChange = 0;
    const backgroundChangeInterval = 15000; // 15 seconds
    let isTransitioning = false;
    let transitionAlpha = 0; // 0 = current image, 1 = next image
    const transitionDuration = 1000; // Transition over 1 second
    let transitionStartTime = 0;
    
    // Background parallax variables
    let backgroundX = 0;
    let backgroundY = 0;
    const parallaxFactor = 0.05; // How much the background shifts relative to ship movement
    
    // Stars for parallax effect
    const stars = [];
    const numStars = 100;
    
    // Generate stars
    function generateStars() {
        for (let i = 0; i < numStars; i++) {
            stars.push({
                x: Math.random() * canvas.width,
                y: Math.random() * canvas.height,
                size: Math.random() * 2 + 0.5,
                speed: Math.random() * 0.5 + 0.2,
                depth: Math.random() * 3 + 1 // Depth for parallax effect (1-4)
            });
        }
    }

    // Preload background images
    function preloadBackgrounds() {
        backgrounds.forEach((src, index) => {
            backgroundImages[index] = new Image();
            backgroundImages[index].src = src;
            backgroundImages[index].onload = () => {
                console.log(`Background ${index + 1} loaded`);
            };
        });
    }
    preloadBackgrounds();

    // Game variables
    let score = 0;
    let missedObjects = 0;
    const maxMissedObjects = 10;
    let gameOver = false;
    let gameStarted = false;
    let gamePaused = false;
    
    // Animation variables
    const explosions = [];
    const muzzleFlashes = [];
    
    // Grenade system variables
    let grenades = 3;
    let grenadeRechargeTime = 15000; // 15 seconds to recharge a grenade (faster than before)
    let lastGrenadeTime = 0;
    const grenadeEffects = [];
    
    // Laser system variables
    let lasers = 3;
    let laserRechargeTime = 20000; // 20 seconds to recharge laser
    let lastLaserTime = 0;
    let laserActive = false;
    let laserActivationTime = 0;
    const laserDuration = 3000; // 3 seconds of laser
    let laserAngle = 0; // Current angle of rotation
    const laserRotationSpeed = 2 * Math.PI; // Complete rotation per second
    const laserHits = []; // Track laser hit effects
    
    // Rapid fire system variables
    let rapidFireCharges = 6;
    let rapidFireRechargeTime = 15000; // 15 seconds to recharge a charge
    let lastRapidFireTime = 0;
    let rapidFireActive = false;
    let rapidFireActivationTime = 0;
    const rapidFireDuration = 5000; // 5 seconds of rapid fire
    const normalBulletCooldown = 128; // Decreased from 160 to 128 (1.25x faster firing rate)
    const rapidFireBulletCooldown = 22; // Decreased from 27 to 22 for consistent scaling
    
    // Difficulty progression variables
    let gameTime = 0;
    let difficultyLevel = 1;
    let lastDifficultyIncrease = 0;
    const difficultyIncreaseInterval = 20000; // 20 seconds between difficulty increases
    const maxDifficultyLevel = 5;

    // Base properties
    const base = {
        x: canvas.width / 2,
        y: canvas.height - 30,
        width: 100,
        height: 20,
        color: '#3498db',
        baseSpeed: 10, // Increased from 8 to 10 (25% faster)
        speed: 10,
        movingLeft: false,
        movingRight: false
    };

    // Bullets array
    const bullets = [];
    const baseBulletSpeed = 15.625; // Increased from 12.5 to 15.625 (25% faster)
    let bulletSpeed = baseBulletSpeed;
    let isFiring = false;
    let lastBulletTime = 0;
    const bulletCooldown = 160; // Reduced from 200 to 160 (25% faster firing rate)

    // Falling objects array
    const objects = [];
    let lastObjectTime = 0;
    let baseObjectSpawnRate = 1000; // Original spawn rate in milliseconds
    let objectSpawnRate = baseObjectSpawnRate;

    // Control handlers
    const keys = {};

    // Event listeners for keyboard controls
    window.addEventListener('keydown', (e) => {
        console.log("Key pressed:", e.key);
        keys[e.key] = true;
        
        // Start the game with any key press if not started
        if (!gameStarted) {
            gameStarted = true;
            gameTime = Date.now(); // Initialize game time when game starts
            console.log("Game started");
            
            // Play game start sound and background music
            playSound(sounds.gameStart);
            playSound(sounds.backgroundMusic);
            return;
        }

        // Restart the game with Enter key if game over
        if (gameOver && e.key === 'Enter') {
            resetGame();
            console.log("Game restarted");
            
            // Play game start sound and make sure background music is playing
            playSound(sounds.gameStart);
            playSound(sounds.backgroundMusic);
            return;
        }

        // P key for pause toggle
        if (e.key === 'p' || e.key === 'P') {
            togglePause();
            return;
        }
        
        // If game is paused, don't process other gameplay controls
        if (gamePaused) return;
        
        // H key for throwing grenade (changed from G)
        if (e.key === 'h' || e.key === 'H') {
            throwGrenade();
        }
        
        // L key for 360 laser
        if (e.key === 'l' || e.key === 'L') {
            activateLaser();
        }
        
        // R key for rapid fire
        if (e.key === 'r' || e.key === 'R') {
            activateRapidFire();
        }
        
        // Tab key or Space bar for firing
        if (e.key === 'Tab' || e.key === ' ') {
            e.preventDefault(); // Prevent tab from changing focus
            isFiring = true;
            console.log("Firing started");
        }
        
        // Arrow keys for movement
        if (e.key === 'ArrowLeft') {
            base.movingLeft = true;
            console.log("Moving left");
        }
        if (e.key === 'ArrowRight') {
            base.movingRight = true;
            console.log("Moving right");
        }
    });

    window.addEventListener('keyup', (e) => {
        keys[e.key] = false;
        
        if (e.key === 'Tab' || e.key === ' ') {
            isFiring = false;
        }
        
        if (e.key === 'ArrowLeft') {
            base.movingLeft = false;
        }
        if (e.key === 'ArrowRight') {
            base.movingRight = false;
        }
    });

    // Function to generate a random RGB color
    function getRandomRGBColor() {
        const r = Math.floor(Math.random() * 256);
        const g = Math.floor(Math.random() * 256);
        const b = Math.floor(Math.random() * 256);
        return `rgb(${r}, ${g}, ${b})`;
    }

    // Function to update difficulty level based on game time
    function updateDifficulty() {
        if (!gameStarted || gameOver) return;
        
        const currentTime = Date.now();
        const elapsedTime = currentTime - gameTime;
        
        // Increase difficulty every set interval
        if (currentTime - lastDifficultyIncrease > difficultyIncreaseInterval && difficultyLevel < maxDifficultyLevel) {
            difficultyLevel++;
            lastDifficultyIncrease = currentTime;
            
            // Update game parameters based on difficulty
            // 1. Decrease spawn rate (objects spawn faster)
            objectSpawnRate = baseObjectSpawnRate * (1 - (difficultyLevel - 1) * 0.15);
            
            // 2. Increase base movement speed
            base.speed = base.baseSpeed * (1 + (difficultyLevel - 1) * 0.1);
            
            // 3. Increase bullet speed
            bulletSpeed = baseBulletSpeed * (1 + (difficultyLevel - 1) * 0.1);
            
            console.log(`Difficulty increased to level ${difficultyLevel}`);
            console.log(`Object spawn rate: ${objectSpawnRate}ms, Base speed: ${base.speed}, Bullet speed: ${bulletSpeed}`);
        }
    }

    // Function to create a new bullet
    function createBullet() {
        const now = Date.now();
        const currentBulletCooldown = rapidFireActive ? rapidFireBulletCooldown : normalBulletCooldown;
        
        if (now - lastBulletTime > currentBulletCooldown) {
            // Left bullet
            bullets.push({
                x: base.x - 15,
                y: base.y - 15,
                width: 3,
                height: 12,
                color: rapidFireActive ? '#FF6600' : '#FFFF00'
            });
            
            // Center bullet
            bullets.push({
                x: base.x,
                y: base.y - 20,
                width: 4,
                height: 15,
                color: rapidFireActive ? '#FF6600' : '#FFFF00'
            });
            
            // Right bullet
            bullets.push({
                x: base.x + 15,
                y: base.y - 15,
                width: 3,
                height: 12,
                color: rapidFireActive ? '#FF6600' : '#FFFF00'
            });
            
            // Create muzzle flashes
            muzzleFlashes.push({
                x: base.x - 15,
                y: base.y - 15,
                size: rapidFireActive ? 12 : 8,
                alpha: 1,
                duration: 10
            });
            
            muzzleFlashes.push({
                x: base.x,
                y: base.y - 20,
                size: rapidFireActive ? 15 : 10,
                alpha: 1,
                duration: 10
            });
            
            muzzleFlashes.push({
                x: base.x + 15,
                y: base.y - 15,
                size: rapidFireActive ? 12 : 8,
                alpha: 1,
                duration: 10
            });
            
            lastBulletTime = now;
            
            // Play shooting sound - with pitch variation for more dynamic sound
            const shootSound = sounds.shoot.cloneNode();
            shootSound.volume = sounds.shoot.volume;
            
            if (rapidFireActive) {
                shootSound.playbackRate = 1.2 + Math.random() * 0.2; // Higher pitch for rapid fire
                shootSound.volume = sounds.shoot.volume * 0.7; // Lower volume to avoid overwhelming
            } else {
                shootSound.playbackRate = 0.9 + Math.random() * 0.2; // Random pitch between 0.9 and 1.1
            }
            
            shootSound.play().catch(e => console.log("Audio play failed:", e));
            
            // Debug info - remove in production
            console.log("Triple bullets fired");
        }
    }

    // Function to create a new falling object
    function createObject() {
        const now = Date.now();
        if (now - lastObjectTime > objectSpawnRate) {
            const size = Math.random() * 30 + 20; // Random size between 20 and 50
            
            // Random ship type (0, 1, or 2)
            const shipType = Math.floor(Math.random() * 3);
            
            // Different speeds and behaviors based on ship type
            let baseSpeed, movementType;
            
            switch(shipType) {
                case 0: // Saucer - slower but zigzags
                    baseSpeed = Math.random() * 1.5 + 1.5;
                    movementType = 'zigzag';
                    break;
                case 1: // Fighter - fastest and moves straight
                    baseSpeed = Math.random() * 2 + 3;
                    movementType = 'straight';
                    break;
                case 2: // Battleship - slowest but toughest
                    baseSpeed = Math.random() * 1 + 1;
                    movementType = 'straight';
                    break;
            }
            
            // Apply difficulty multiplier to speed
            const speedMultiplier = 1 + (difficultyLevel - 1) * 0.15;
            const adjustedSpeed = baseSpeed * speedMultiplier;
            
            objects.push({
                x: Math.random() * (canvas.width - size),
                y: 0,
                width: size,
                height: shipType === 0 ? size * 0.6 : (shipType === 1 ? size : size * 0.8),
                color: getRandomRGBColor(),
                speed: adjustedSpeed,
                shipType: shipType,
                movementType: movementType,
                angle: 0,
                amplitude: Math.random() * 2 + 1, // For zigzag movement
                direction: Math.random() > 0.5 ? 1 : -1, // For zigzag movement
                health: shipType === 2 ? 2 : 1 // Battleships take 2 hits
            });
            
            // Play enemy appear sound randomly to avoid too many sounds
            if (Math.random() < 0.3) {
                playSound(sounds.enemyAppear);
            }
            
            lastObjectTime = now;
        }
    }

    // Function to update base position
    function updateBase() {
        if (base.movingLeft && base.x - base.width/2 > 0) {
            base.x -= base.speed;
        }
        if (base.movingRight && base.x + base.width/2 < canvas.width) {
            base.x += base.speed;
        }
    }

    // Function to update bullets
    function updateBullets() {
        if (isFiring) {
            createBullet();
        }

        // Move bullets upward
        for (let i = bullets.length - 1; i >= 0; i--) {
            if (bullets[i]) {
                bullets[i].y -= bulletSpeed;
                
                // Remove bullets that are off-screen
                if (bullets[i].y < 0) {
                    bullets.splice(i, 1);
                }
            }
        }
    }

    // Function to update falling objects
    function updateObjects() {
        createObject();
        
        // Move objects downward
        for (let i = objects.length - 1; i >= 0; i--) {
            // Move down based on speed
            objects[i].y += objects[i].speed;
            
            // Apply different movement patterns
            if (objects[i].movementType === 'zigzag') {
                // Update angle for smooth zigzag
                objects[i].angle += 0.05;
                
                // Apply horizontal zigzag motion
                objects[i].x += Math.sin(objects[i].angle) * objects[i].amplitude * objects[i].direction;
                
                // Make sure the object stays within bounds
                if (objects[i].x < 0) {
                    objects[i].x = 0;
                    objects[i].direction *= -1;
                } else if (objects[i].x + objects[i].width > canvas.width) {
                    objects[i].x = canvas.width - objects[i].width;
                    objects[i].direction *= -1;
                }
            }
            
            // Remove objects that are off-screen
            if (objects[i].y > canvas.height) {
                objects.splice(i, 1);
                missedObjects++;
                console.log("Object missed. Total missed:", missedObjects);
                
                // Game over if too many objects missed
                if (missedObjects >= maxMissedObjects && !gameOver) {
                    gameOver = true;
                    console.log("Game over - too many objects missed!");
                    
                    // Check for high score
                    const isNewHighScore = updateHighScore();
                    if (isNewHighScore) {
                        console.log("New high score achieved:", highScore);
                    }
                    
                    // Play game over sound and pause background music
                    playSound(sounds.gameOver);
                    playSound(sounds.backgroundMusic);
                }
            }
        }
    }

    // Function to check for collisions
    function checkCollisions() {
        // Check for bullet-object collisions
        for (let i = bullets.length - 1; i >= 0; i--) {
            for (let j = objects.length - 1; j >= 0; j--) {
                if (
                    bullets[i] && objects[j] && // Check if objects still exist
                    bullets[i].x < objects[j].x + objects[j].width &&
                    bullets[i].x + bullets[i].width > objects[j].x &&
                    bullets[i].y < objects[j].y + objects[j].height &&
                    bullets[i].y + bullets[i].height > objects[j].y
                ) {
                    // Create explosion at bullet position
                    const bulletX = bullets[i].x;
                    const bulletY = bullets[i].y;
                    const enemyX = objects[j].x + objects[j].width / 2;
                    const enemyY = objects[j].y + objects[j].height / 2;
                    
                    // Collision detected
                    bullets.splice(i, 1);
                    
                    // Reduce health of the ship
                    objects[j].health--;
                    
                    // Create small hit explosion
                    createExplosion(bulletX, bulletY, 20, 0.8, 15, '#FFAA00');
                    
                    // If health is 0, remove the ship and add score
                    if (objects[j].health <= 0) {
                        // Different score based on ship type
                        const pointValue = objects[j].shipType === 0 ? 10 : 
                                          objects[j].shipType === 1 ? 15 : 
                                          20; // Battleships worth more
                        
                        score += pointValue;
                        console.log("Hit! Score:", score);
                        
                        // Create bigger explosion when ship is destroyed
                        createExplosion(enemyX, enemyY, objects[j].width, 1, 30, objects[j].color);
                        
                        // Play explosion sound with random pitch for variety
                        const explosionSound = sounds.explosion.cloneNode();
                        explosionSound.volume = sounds.explosion.volume;
                        // Bigger ships have deeper explosion sounds
                        const pitchFactor = objects[j].shipType === 2 ? 0.8 : (objects[j].shipType === 1 ? 0.9 : 1.0);
                        explosionSound.playbackRate = pitchFactor * (0.9 + Math.random() * 0.2);
                        explosionSound.play().catch(e => console.log("Audio play failed:", e));
                        
                        objects.splice(j, 1);
                    } else {
                        // Ship is damaged but not destroyed
                        console.log("Ship damaged!");
                    }
                    break;
                }
            }
        }
    }

    // Function to create explosion
    function createExplosion(x, y, size, initialAlpha, duration, color) {
        explosions.push({
            x: x,
            y: y,
            size: size,
            maxSize: size * 1.5,
            alpha: initialAlpha,
            duration: duration,
            frame: 0,
            color: color
        });
    }
    
    // Function to update and remove explosions
    function updateExplosions() {
        for (let i = explosions.length - 1; i >= 0; i--) {
            // Update explosion frame
            explosions[i].frame++;
            
            // Calculate size and alpha based on frame
            const progress = explosions[i].frame / explosions[i].duration;
            explosions[i].size = explosions[i].size + (explosions[i].maxSize - explosions[i].size) * progress;
            explosions[i].alpha = explosions[i].alpha * (1 - progress);
            
            // Remove completed explosions
            if (explosions[i].frame >= explosions[i].duration) {
                explosions.splice(i, 1);
            }
        }
    }
    
    // Function to draw explosions
    function drawExplosions() {
        explosions.forEach(explosion => {
            // Draw outer glow
            const gradient = ctx.createRadialGradient(
                explosion.x, explosion.y, explosion.size * 0.2,
                explosion.x, explosion.y, explosion.size
            );
            
            gradient.addColorStop(0, `rgba(255, 255, 200, ${explosion.alpha})`);
            gradient.addColorStop(0.4, `rgba(255, 100, 50, ${explosion.alpha * 0.8})`);
            gradient.addColorStop(1, `rgba(255, 50, 0, 0)`);
            
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(explosion.x, explosion.y, explosion.size, 0, Math.PI * 2);
            ctx.fill();
            
            // Draw inner explosion
            const innerSize = explosion.size * 0.6;
            const innerGradient = ctx.createRadialGradient(
                explosion.x, explosion.y, innerSize * 0.2,
                explosion.x, explosion.y, innerSize
            );
            
            innerGradient.addColorStop(0, `rgba(255, 255, 255, ${explosion.alpha})`);
            innerGradient.addColorStop(0.5, `rgba(255, 200, 50, ${explosion.alpha * 0.8})`);
            innerGradient.addColorStop(1, `rgba(255, 100, 0, 0)`);
            
            ctx.fillStyle = innerGradient;
            ctx.beginPath();
            ctx.arc(explosion.x, explosion.y, innerSize, 0, Math.PI * 2);
            ctx.fill();
        });
    }
    
    // Function to update muzzle flashes
    function updateMuzzleFlashes() {
        for (let i = muzzleFlashes.length - 1; i >= 0; i--) {
            // Update muzzle flash
            muzzleFlashes[i].duration--;
            muzzleFlashes[i].alpha = muzzleFlashes[i].duration / 10;
            
            // Remove completed flashes
            if (muzzleFlashes[i].duration <= 0) {
                muzzleFlashes.splice(i, 1);
            }
        }
    }
    
    // Function to draw muzzle flashes
    function drawMuzzleFlashes() {
        muzzleFlashes.forEach(flash => {
            // Draw muzzle flash
            const gradient = ctx.createRadialGradient(
                flash.x, flash.y, 0,
                flash.x, flash.y, flash.size
            );
            
            gradient.addColorStop(0, `rgba(255, 255, 200, ${flash.alpha})`);
            gradient.addColorStop(0.5, `rgba(255, 200, 100, ${flash.alpha * 0.7})`);
            gradient.addColorStop(1, `rgba(255, 100, 50, 0)`);
            
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(flash.x, flash.y, flash.size, 0, Math.PI * 2);
            ctx.fill();
        });
    }

    // Function to draw the base
    function drawBase() {
        // Draw spaceship
        ctx.fillStyle = '#3498db';
        
        // Main body
        ctx.beginPath();
        ctx.moveTo(base.x, base.y - 20);
        ctx.lineTo(base.x - base.width / 2, base.y + 10);
        ctx.lineTo(base.x - base.width / 3, base.y);
        ctx.lineTo(base.x - base.width / 4, base.y + 15);
        ctx.lineTo(base.x + base.width / 4, base.y + 15);
        ctx.lineTo(base.x + base.width / 3, base.y);
        ctx.lineTo(base.x + base.width / 2, base.y + 10);
        ctx.closePath();
        ctx.fill();
        
        // Engine glow
        ctx.fillStyle = '#e74c3c';
        ctx.beginPath();
        ctx.moveTo(base.x - base.width / 4, base.y + 15);
        ctx.lineTo(base.x - base.width / 6, base.y + 20);
        ctx.lineTo(base.x + base.width / 6, base.y + 20);
        ctx.lineTo(base.x + base.width / 4, base.y + 15);
        ctx.closePath();
        ctx.fill();
        
        // Cockpit
        ctx.fillStyle = '#1c6ea4';
        ctx.beginPath();
        ctx.arc(base.x, base.y - 5, 10, 0, Math.PI * 2);
        ctx.fill();
        
        // Gun mounts
        ctx.fillStyle = '#7f8c8d';
        // Left gun
        ctx.fillRect(base.x - 15 - 2, base.y - 10, 4, 8);
        // Center gun
        ctx.fillRect(base.x - 2, base.y - 20, 4, 10);
        // Right gun
        ctx.fillRect(base.x + 15 - 2, base.y - 10, 4, 8);
        
        // Highlight
        ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.beginPath();
        ctx.moveTo(base.x - 20, base.y);
        ctx.lineTo(base.x, base.y - 15);
        ctx.lineTo(base.x - 15, base.y - 5);
        ctx.closePath();
        ctx.fill();
    }

    // Function to draw bullets
    function drawBullets() {
        bullets.forEach(bullet => {
            if (bullet) {
                ctx.fillStyle = bullet.color;
                // Draw bullet as a rectangle
                ctx.fillRect(bullet.x - bullet.width/2, bullet.y, bullet.width, bullet.height);
                
                // Debug - add a visible outline to bullets
                ctx.strokeStyle = 'red';
                ctx.lineWidth = 1;
                ctx.strokeRect(bullet.x - bullet.width/2, bullet.y, bullet.width, bullet.height);
            }
        });
    }

    // Function to draw falling objects
    function drawObjects() {
        objects.forEach(obj => {
            // Draw enemy spaceship
            const centerX = obj.x + obj.width / 2;
            const centerY = obj.y + obj.height / 2;
            
            // Main body color from random RGB
            ctx.fillStyle = obj.color;
            
            // Choose ship design based on shipType
            if (obj.shipType === 0) {
                // Saucer type
                // Main body (saucer shape)
                ctx.beginPath();
                ctx.ellipse(centerX, centerY, obj.width / 2, obj.height / 3, 0, 0, Math.PI * 2);
                ctx.fill();
                
                // Top part (cockpit)
                ctx.beginPath();
                ctx.ellipse(centerX, centerY - obj.height / 6, obj.width / 3, obj.height / 4, 0, 0, Math.PI);
                ctx.fill();
                
                // Cockpit window
                ctx.fillStyle = 'rgba(200, 230, 255, 0.8)';
                ctx.beginPath();
                ctx.ellipse(centerX, centerY - obj.height / 10, obj.width / 5, obj.height / 6, 0, 0, Math.PI);
                ctx.fill();
                
                // Engine glow
                ctx.fillStyle = 'rgba(255, 100, 50, 0.7)';
                ctx.beginPath();
                ctx.ellipse(centerX, centerY + obj.height / 4, obj.width / 4, obj.height / 10, 0, 0, Math.PI * 2);
                ctx.fill();
                
                // Add lights (small circles along the edge)
                const numLights = 5;
                const lightRadius = obj.width / 20;
                
                for (let i = 0; i < numLights; i++) {
                    const angle = (Math.PI * i) / (numLights - 1);
                    const lightX = centerX - (obj.width / 2 - lightRadius) * Math.cos(angle);
                    const lightY = centerY + (obj.height / 6) * Math.sin(angle);
                    
                    // Alternate light colors
                    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 0, 0.8)' : 'rgba(255, 0, 0, 0.8)';
                    ctx.beginPath();
                    ctx.arc(lightX, lightY, lightRadius, 0, Math.PI * 2);
                    ctx.fill();
                }
            } else if (obj.shipType === 1) {
                // Triangle fighter type
                ctx.beginPath();
                ctx.moveTo(centerX, centerY - obj.height / 2); // Top point
                ctx.lineTo(centerX - obj.width / 2, centerY + obj.height / 3); // Bottom left
                ctx.lineTo(centerX + obj.width / 2, centerY + obj.height / 3); // Bottom right
                ctx.closePath();
                ctx.fill();
                
                // Cockpit
                ctx.fillStyle = 'rgba(200, 230, 255, 0.8)';
                ctx.beginPath();
                ctx.arc(centerX, centerY - obj.height / 6, obj.width / 6, 0, Math.PI * 2);
                ctx.fill();
                
                // Wings
                ctx.fillStyle = obj.color;
                // Left wing
                ctx.beginPath();
                ctx.moveTo(centerX - obj.width / 4, centerY);
                ctx.lineTo(centerX - obj.width * 0.7, centerY);
                ctx.lineTo(centerX - obj.width / 3, centerY + obj.height / 3);
                ctx.closePath();
                ctx.fill();
                
                // Right wing
                ctx.beginPath();
                ctx.moveTo(centerX + obj.width / 4, centerY);
                ctx.lineTo(centerX + obj.width * 0.7, centerY);
                ctx.lineTo(centerX + obj.width / 3, centerY + obj.height / 3);
                ctx.closePath();
                ctx.fill();
                
                // Engine glow
                ctx.fillStyle = 'rgba(255, 50, 50, 0.7)';
                ctx.beginPath();
                ctx.rect(centerX - obj.width / 6, centerY + obj.height / 3, obj.width / 3, obj.height / 10);
                ctx.fill();
            } else {
                // Rectangular battleship type
                // Main body
                ctx.fillRect(centerX - obj.width / 2, centerY - obj.height / 3, obj.width, obj.height / 1.5);
                
                // Top command bridge
                ctx.beginPath();
                ctx.rect(centerX - obj.width / 4, centerY - obj.height / 2, obj.width / 2, obj.height / 6);
                ctx.fill();
                
                // Windows
                const windowWidth = obj.width / 12;
                const windowHeight = obj.height / 10;
                ctx.fillStyle = 'rgba(200, 230, 255, 0.8)';
                
                // Row of windows
                for (let i = 0; i < 4; i++) {
                    ctx.fillRect(
                        centerX - obj.width / 3 + i * windowWidth * 2, 
                        centerY - obj.height / 5,
                        windowWidth,
                        windowHeight
                    );
                }
                
                // Cannons
                ctx.fillStyle = '#555555';
                ctx.fillRect(centerX - obj.width / 3, centerY + obj.height / 6, obj.width / 8, obj.height / 4);
                ctx.fillRect(centerX + obj.width / 3 - obj.width / 8, centerY + obj.height / 6, obj.width / 8, obj.height / 4);
                
                // Engine glow
                ctx.fillStyle = 'rgba(255, 100, 50, 0.7)';
                ctx.fillRect(centerX - obj.width / 4, centerY + obj.height / 3, obj.width / 2, obj.height / 10);
            }
        });
    }

    // Function to draw start screen
    function drawStartScreen() {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        ctx.globalAlpha = 0.8;
        
        // Game title with tech glow effect
        const titleGlow = Math.sin(Date.now() / 800) * 4 + 11;
        ctx.shadowColor = '#4c6bff';
        ctx.shadowBlur = titleGlow;
        
        // Title gradient
        const titleGradient = ctx.createLinearGradient(
            canvas.width / 2 - 200, canvas.height / 2 - 100,
            canvas.width / 2 + 200, canvas.height / 2 - 100
        );
        titleGradient.addColorStop(0, '#4c6bff');
        titleGradient.addColorStop(0.5, '#81d4fa');
        titleGradient.addColorStop(1, '#4c6bff');
        
        ctx.fillStyle = titleGradient;
        ctx.font = 'bold 48px "Arial", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('SPACE SHOOTER', canvas.width / 2, canvas.height / 2 - 100);
        ctx.shadowBlur = 0;
        
        // Display high score with cyan glow instead of green
        ctx.shadowColor = '#00d2ff';
        ctx.shadowBlur = 5;
        ctx.fillStyle = '#00d2ff';
        ctx.font = '24px "Arial", sans-serif';
        ctx.fillText(`HIGH SCORE: ${highScore}`, canvas.width / 2, canvas.height / 2 - 50);
        ctx.shadowBlur = 0;
        
        // Start instruction with pulsing effect
        const pulse = Math.sin(Date.now() / 300) * 0.2 + 0.8;
        ctx.fillStyle = `rgba(255, 255, 255, ${pulse})`;
        ctx.font = 'bold 22px "Arial", sans-serif';
        ctx.fillText('PRESS ANY KEY TO START', canvas.width / 2, canvas.height / 2 - 10);
        
        // Controls header
        ctx.fillStyle = '#f39c12';
        ctx.font = 'bold 22px "Arial", sans-serif';
        ctx.fillText('CONTROLS:', canvas.width / 2, canvas.height / 2 + 30);
        
        // Controls text
        ctx.fillStyle = '#ecf0f1';
        ctx.font = '20px "Arial", sans-serif';
        ctx.fillText('← → Arrow keys to move', canvas.width / 2, canvas.height / 2 + 60);
        ctx.fillText('Tab or Space to fire', canvas.width / 2, canvas.height / 2 + 90);
        ctx.fillText('H to throw Haaki (destroys all ships)', canvas.width / 2, canvas.height / 2 + 120);
        ctx.fillText('L for 360° Laser (3 sec attack)', canvas.width / 2, canvas.height / 2 + 150);
        ctx.fillText('R for Rapid Fire (5 sec boost)', canvas.width / 2, canvas.height / 2 + 180);
        ctx.fillText('P to pause game', canvas.width / 2, canvas.height / 2 + 210);
        ctx.fillText('M to mute/unmute sound', canvas.width / 2, canvas.height / 2 + 240);
        
        // Sound status indicator with tech colors
        ctx.fillStyle = isMuted ? '#e74c3c' : '#00d2ff';
        ctx.fillText(`Sound: ${isMuted ? 'OFF' : 'ON'}`, canvas.width / 2, canvas.height / 2 + 280);
        ctx.globalAlpha = 1.0;
    }

    // Function to draw game over screen
    function drawGameOver() {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // Check for new high score
        const isNewHighScore = updateHighScore();
        
        ctx.globalAlpha = 0.8;
        
        // Game Over text with red glow effect
        const gameOverGlow = Math.sin(Date.now() / 600) * 5 + 10;
        ctx.shadowColor = '#e74c3c';
        ctx.shadowBlur = gameOverGlow;
        ctx.fillStyle = '#e74c3c';
        ctx.font = 'bold 48px "Arial", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('GAME OVER', canvas.width / 2, canvas.height / 2 - 100);
        ctx.shadowBlur = 0;
        
        // Score display with tech gradient
        const scoreGradient = ctx.createLinearGradient(
            canvas.width / 2 - 150, canvas.height / 2 - 50,
            canvas.width / 2 + 150, canvas.height / 2 - 50
        );
        scoreGradient.addColorStop(0, '#4c6bff');
        scoreGradient.addColorStop(1, '#00d2ff');
        
        ctx.fillStyle = scoreGradient;
        ctx.font = 'bold 28px "Arial", sans-serif';
        ctx.fillText(`FINAL SCORE: ${score}`, canvas.width / 2, canvas.height / 2 - 50);
        ctx.fillText(`HIGH SCORE: ${highScore}`, canvas.width / 2, canvas.height / 2 - 15);
        
        // Display new high score message if achieved
        if (isNewHighScore) {
            const highScoreGlow = Math.sin(Date.now() / 400) * 5 + 5;
            ctx.shadowColor = '#f1c40f';
            ctx.shadowBlur = highScoreGlow;
            ctx.fillStyle = '#f1c40f';
            ctx.font = 'bold 32px "Arial", sans-serif';
            ctx.fillText('NEW HIGH SCORE!', canvas.width / 2, canvas.height / 2 + 20);
            ctx.shadowBlur = 0;
        }
        
        // Stats with tech colors
        ctx.fillStyle = '#a0a0ff';
        ctx.font = '22px "Arial", sans-serif';
        ctx.fillText(`Objects Hit: ${Math.round(score / 10)}`, canvas.width / 2, canvas.height / 2 + 55);
        ctx.fillText(`Objects Missed: ${missedObjects}`, canvas.width / 2, canvas.height / 2 + 85);
        
        // Restart instruction with pulsing effect
        const pulse = Math.sin(Date.now() / 300) * 0.2 + 0.8;
        const shift = Math.sin(Date.now() / 1000) * 10;
        ctx.fillStyle = `rgba(255, 255, 255, ${pulse})`;
        ctx.font = 'bold 24px "Arial", sans-serif';
        ctx.fillText('PRESS ENTER TO PLAY AGAIN', canvas.width / 2 + shift, canvas.height / 2 + 130);
        ctx.globalAlpha = 1.0;
    }

    // Function to draw score and lives bar
    function drawScoreBar() {
        // Draw score with dynamic glow
        ctx.globalAlpha = 0.8;
        const scoreGlow = Math.sin(Date.now() / 500) * 3 + 2;
        ctx.shadowColor = '#4c6bff';
        ctx.shadowBlur = scoreGlow;
        ctx.fillStyle = '#4c6bff';
        ctx.font = 'bold 20px "Arial", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`SCORE: ${score}`, 10, 30);
        ctx.shadowBlur = 0;
        
        // Draw high score with cyan instead of green
        ctx.fillStyle = '#00d2ff';
        ctx.fillText(`HIGH SCORE: ${highScore}`, 10, 150);
        
        // Draw remaining lives/misses
        ctx.shadowColor = '#e74c3c';
        ctx.shadowBlur = 3;
        ctx.fillStyle = '#e74c3c';
        ctx.fillText(`LIVES: ${maxMissedObjects - missedObjects}`, 10, 60);
        ctx.shadowBlur = 0;
        
        // Draw visual progress bar for lives
        const barWidth = 200;
        const barHeight = 15;
        const barX = 10;
        const barY = 70;
        
        // Draw empty bar with more opacity
        ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.fillRect(barX, barY, barWidth, barHeight);
        
        // Draw filled portion based on remaining lives with tech colors
        const fillWidth = barWidth * ((maxMissedObjects - missedObjects) / maxMissedObjects);
        ctx.fillStyle = missedObjects < maxMissedObjects * 0.7 ? '#00d2ff' : 
                        missedObjects < maxMissedObjects * 0.9 ? '#f39c12' : '#e74c3c';
        ctx.fillRect(barX, barY, fillWidth, barHeight);
        
        // Draw border with glow effect
        ctx.shadowColor = '#ffffff';
        ctx.shadowBlur = 2;
        ctx.strokeStyle = 'white';
        ctx.lineWidth = 2;
        ctx.strokeRect(barX, barY, barWidth, barHeight);
        ctx.shadowBlur = 0;
        
        // Draw difficulty level with tech colors for levels
        const difficultyColor = difficultyLevel <= 2 ? '#00d2ff' : 
                               difficultyLevel <= 4 ? '#f39c12' : '#e74c3c';
        ctx.fillStyle = difficultyColor;
        ctx.fillText(`DIFFICULTY: ${difficultyLevel}/${maxDifficultyLevel}`, 10, 110);
        
        // Draw grenade count
        drawGrenadeCount();
        
        // Draw laser count
        drawLaserCount();
        
        // Draw rapid fire count
        drawRapidFireCount();
        
        // Draw sound status in top right corner with tech colors
        ctx.textAlign = 'right';
        ctx.fillStyle = isMuted ? '#e74c3c' : '#00d2ff';
        ctx.fillText(`SOUND: ${isMuted ? 'OFF' : 'ON'} (M)`, canvas.width - 10, 30);
        ctx.textAlign = 'left'; // Reset text alignment
        ctx.globalAlpha = 1.0;
    }

    // Function to reset the game
    function resetGame() {
        score = 0;
        missedObjects = 0;
        gameOver = false;
        gamePaused = false;
        base.x = canvas.width / 2;
        bullets.length = 0;
        objects.length = 0;
        explosions.length = 0;
        muzzleFlashes.length = 0;
        grenadeEffects.length = 0;
        laserHits.length = 0;
        grenades = 3; // Reset grenades
        lasers = 3; // Reset lasers
        rapidFireCharges = 6; // Reset rapid fire charges
        laserActive = false;
        rapidFireActive = false;
        
        // Clear any active laser sound
        if (window.activeLaserSound) {
            window.activeLaserSound.pause();
            window.activeLaserSound.currentTime = 0;
            window.activeLaserSound = null;
        }
        
        // Reset difficulty variables
        difficultyLevel = 1;
        gameTime = Date.now();
        lastDifficultyIncrease = 0;
        objectSpawnRate = baseObjectSpawnRate;
        base.speed = base.baseSpeed;
        bulletSpeed = baseBulletSpeed;
        
        lastObjectTime = Date.now();
        lastBulletTime = Date.now();
        lastGrenadeTime = Date.now();
        lastLaserTime = Date.now();
        lastRapidFireTime = Date.now();
    }

    // Function to update the background
    function updateBackground() {
        const currentTime = Date.now();
        
        // Update parallax based on ship movement
        if (base.movingLeft) {
            backgroundX += parallaxFactor * base.speed;
            if (backgroundX > 20) backgroundX = 20; // Limit the shift
        } else if (base.movingRight) {
            backgroundX -= parallaxFactor * base.speed;
            if (backgroundX < -20) backgroundX = -20; // Limit the shift
        } else {
            // Gradually return to center when not moving
            if (backgroundX > 0) {
                backgroundX -= 0.5;
                if (backgroundX < 0) backgroundX = 0;
            } else if (backgroundX < 0) {
                backgroundX += 0.5;
                if (backgroundX > 0) backgroundX = 0;
            }
        }
        
        // Update stars with parallax effect
        for (let i = 0; i < stars.length; i++) {
            // Move stars based on their depth (parallax)
            if (base.movingLeft) {
                stars[i].x += stars[i].speed * (5 / stars[i].depth);
            } else if (base.movingRight) {
                stars[i].x -= stars[i].speed * (5 / stars[i].depth);
            }
            
            // Move stars downward to create a feeling of forward movement
            stars[i].y += stars[i].speed;
            
            // Reset star position when it goes off screen
            if (stars[i].y > canvas.height) {
                stars[i].y = 0;
                stars[i].x = Math.random() * canvas.width;
            }
            
            // Wrap stars horizontally
            if (stars[i].x > canvas.width) {
                stars[i].x = 0;
            } else if (stars[i].x < 0) {
                stars[i].x = canvas.width;
            }
        }
        
        if (!isTransitioning && currentTime - lastBackgroundChange > backgroundChangeInterval) {
            // Start transition
            isTransitioning = true;
            transitionAlpha = 0;
            transitionStartTime = currentTime;
            nextBackgroundIndex = (currentBackgroundIndex + 1) % backgroundImages.length;
            console.log(`Background transition started from ${currentBackgroundIndex + 1} to ${nextBackgroundIndex + 1}`);
            playSound(sounds.bgTransition);
        }
        
        // Update transition alpha if in transition
        if (isTransitioning) {
            // Calculate progress of transition (0 to 1)
            const elapsed = currentTime - transitionStartTime;
            transitionAlpha = Math.min(elapsed / transitionDuration, 1);
            
            // If transition complete
            if (transitionAlpha >= 1) {
                isTransitioning = false;
                currentBackgroundIndex = nextBackgroundIndex;
                lastBackgroundChange = currentTime;
                console.log(`Background changed to ${currentBackgroundIndex + 1}`);
            }
        }
    }
    
    // Function to draw the background
    function drawBackground() {
        // Clear first
        ctx.fillStyle = 'black';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // Make sure images are loaded
        if (backgroundImages[currentBackgroundIndex] && backgroundImages[currentBackgroundIndex].complete) {
            // Draw current background with parallax effect
            if (isTransitioning) {
                const currentScale = 1 + (0.05 * (1 - transitionAlpha)); // Starts at 1.05, goes to 1
                const scaledWidth = canvas.width * currentScale;
                const scaledHeight = canvas.height * currentScale;
                const offsetX = (scaledWidth - canvas.width) / 2;
                const offsetY = (scaledHeight - canvas.height) / 2;
                
                ctx.drawImage(
                    backgroundImages[currentBackgroundIndex], 
                    -offsetX + backgroundX * 0.5, -offsetY, 
                    scaledWidth, scaledHeight
                );
            } else {
                // Apply parallax effect to main background
                ctx.drawImage(
                    backgroundImages[currentBackgroundIndex], 
                    backgroundX * 0.5, 0, 
                    canvas.width, canvas.height
                );
            }
            
            // If transitioning, draw next background with appropriate alpha and zoom in
            if (isTransitioning && backgroundImages[nextBackgroundIndex] && backgroundImages[nextBackgroundIndex].complete) {
                ctx.globalAlpha = transitionAlpha;
                
                const nextScale = 1 + (0.05 * (1 - transitionAlpha)); // Starts at 1.05, goes to 1
                const scaledWidth = canvas.width * nextScale;
                const scaledHeight = canvas.height * nextScale;
                const offsetX = (scaledWidth - canvas.width) / 2;
                const offsetY = (scaledHeight - canvas.height) / 2;
                
                ctx.drawImage(
                    backgroundImages[nextBackgroundIndex], 
                    -offsetX + backgroundX * 0.5, -offsetY, 
                    scaledWidth, scaledHeight
                );
                
                // Add a flash effect at the middle of the transition
                const flashIntensity = Math.sin(transitionAlpha * Math.PI) * 0.15; // Peak at transitionAlpha = 0.5
                
                if (flashIntensity > 0.01) {
                    ctx.globalAlpha = flashIntensity;
                    ctx.fillStyle = 'white';
                    ctx.fillRect(0, 0, canvas.width, canvas.height);
                }
                
                ctx.globalAlpha = 1; // Reset alpha
            }
        } else {
            // Fallback to a color if image not loaded
            ctx.fillStyle = 'black';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        
        // Draw stars with parallax effect
        drawStars();
    }
    
    // Function to draw stars with parallax effect
    function drawStars() {
        for (let i = 0; i < stars.length; i++) {
            const star = stars[i];
            
            // Smaller stars appear dimmer and move slower (deeper in space)
            const brightness = 0.4 + 0.6 * (1 / star.depth);
            
            // Add a subtle twinkle effect
            const twinkle = 0.7 + Math.sin(Date.now() / 200 + i) * 0.3;
            
            ctx.fillStyle = `rgba(255, 255, 255, ${brightness * twinkle})`;
            ctx.beginPath();
            ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // Function to draw stars
    function drawStars() {
        for (let i = 0; i < stars.length; i++) {
            const star = stars[i];
            // Add a subtle twinkle effect
            const twinkle = 0.7 + Math.sin(Date.now() / 200 + i) * 0.3;
            
            ctx.fillStyle = `rgba(255, 255, 255, ${star.brightness * twinkle})`;
            ctx.beginPath();
            ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // Add mute functionality
    let isMuted = false;
    
    // Function to mute/unmute all sounds
    function toggleMute() {
        isMuted = !isMuted;
        
        Object.values(sounds).forEach(sound => {
            sound.muted = isMuted;
        });
        
        console.log(isMuted ? "Sound muted" : "Sound unmuted");
    }
    
    // Add key listener for muting (M key)
    window.addEventListener('keydown', (e) => {
        if (e.key === 'm' || e.key === 'M') {
            toggleMute();
        }
    });

    // Function to throw a grenade (destroys all enemies)
    function throwGrenade() {
        const now = Date.now();
        
        // Only throw if player has grenades
        if (grenades > 0) {
            grenades--;
            lastGrenadeTime = now;
            
            // Create a grenade effect - expanding circle from base
            grenadeEffects.push({
                x: base.x,
                y: base.y,
                radius: 0,
                maxRadius: Math.max(canvas.width, canvas.height),
                alpha: 0.8,
                duration: 45, // Increased duration for slower expansion
                frame: 0,
                destroyedShips: [] // Track which ships have been destroyed by this wave
            });
            
            // Play grenade sound with a deeper pitch
            const grenadeSound = sounds.grenade.cloneNode();
            grenadeSound.volume = 0.6;
            grenadeSound.playbackRate = 0.8;
            grenadeSound.play().catch(e => console.log("Audio play failed:", e));
            
            console.log(`Haaki used! ${grenades} Haaki remaining.`);
        } else {
            console.log("No Haaki left!");
        }
    }
    
    // Function to update grenade effects
    function updateGrenadeEffects() {
        // Recharge grenades over time
        const now = Date.now();
        if (grenades < 3 && now - lastGrenadeTime > grenadeRechargeTime) {
            grenades++;
            lastGrenadeTime = now;
            console.log(`Haaki recharged! Now have ${grenades} Haaki.`);
        }
        
        // Update grenade visual effects
        for (let i = grenadeEffects.length - 1; i >= 0; i--) {
            // Update grenade effect frame
            grenadeEffects[i].frame++;
            
            // Calculate radius and alpha based on frame
            const progress = grenadeEffects[i].frame / grenadeEffects[i].duration;
            grenadeEffects[i].radius = grenadeEffects[i].maxRadius * progress;
            grenadeEffects[i].alpha = 0.8 * (1 - progress);
            
            // Check for collisions with enemy ships
            checkGrenadeCollisions(grenadeEffects[i]);
            
            // Remove completed grenade effects
            if (grenadeEffects[i].frame >= grenadeEffects[i].duration) {
                grenadeEffects.splice(i, 1);
            }
        }
    }
    
    // Function to check if grenade wave hits any ships
    function checkGrenadeCollisions(grenadeEffect) {
        for (let j = objects.length - 1; j >= 0; j--) {
            // Skip if this ship was already destroyed by this wave
            if (grenadeEffect.destroyedShips.includes(j)) {
                continue;
            }
            
            // Calculate distance from grenade center to ship center
            const shipCenterX = objects[j].x + objects[j].width / 2;
            const shipCenterY = objects[j].y + objects[j].height / 2;
            
            // Calculate distance using Pythagorean theorem
            const dx = grenadeEffect.x - shipCenterX;
            const dy = grenadeEffect.y - shipCenterY;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            // Check if wave front has reached the ship (with small tolerance)
            const waveThickness = 20; // Thickness of the wave front
            const waveFrontInner = grenadeEffect.radius - waveThickness;
            const waveFrontOuter = grenadeEffect.radius;
            
            // Ship is hit by wave front if it's within the wave thickness
            if (distance >= waveFrontInner && distance <= waveFrontOuter) {
                // Add to destroyed ships list to prevent multiple hits
                grenadeEffect.destroyedShips.push(j);
                
                const enemyX = shipCenterX;
                const enemyY = shipCenterY;
                
                // Add score for each destroyed ship
                const pointValue = objects[j].shipType === 0 ? 10 : 
                                  objects[j].shipType === 1 ? 15 : 
                                  20;
                score += pointValue;
                
                // Create explosion for the ship
                createExplosion(enemyX, enemyY, objects[j].width, 1, 30, objects[j].color);
                
                // Play explosion sound with random pitch for variety
                const explosionSound = sounds.explosion.cloneNode();
                explosionSound.volume = sounds.explosion.volume * 0.7;
                const pitchFactor = objects[j].shipType === 2 ? 0.8 : (objects[j].shipType === 1 ? 0.9 : 1.0);
                explosionSound.playbackRate = pitchFactor * (0.9 + Math.random() * 0.2);
                explosionSound.play().catch(e => console.log("Audio play failed:", e));
                
                // Remove the ship from the game
                objects.splice(j, 1);
            }
        }
    }
    
    // Function to draw grenade effects
    function drawGrenadeEffects() {
        grenadeEffects.forEach(effect => {
            // Draw expanding shockwave
            const gradient = ctx.createRadialGradient(
                effect.x, effect.y, 0,
                effect.x, effect.y, effect.radius
            );
            
            gradient.addColorStop(0, `rgba(255, 0, 0, 0)`);
            gradient.addColorStop(0.5, `rgba(255, 0, 0, ${effect.alpha * 0.3})`);
            gradient.addColorStop(0.8, `rgba(200, 0, 0, ${effect.alpha})`);
            gradient.addColorStop(0.9, `rgba(150, 0, 0, ${effect.alpha})`);
            gradient.addColorStop(1, `rgba(100, 0, 0, 0)`);
            
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(effect.x, effect.y, effect.radius, 0, Math.PI * 2);
            ctx.fill();
        });
    }
    
    // Function to draw a single skill indicator with circular charging animation
    function drawSkillIndicator(x, y, radius, chargeProgress, charges, maxCharges, baseColor, iconType, skillName, shortcut) {
        // Draw background circle with improved gradient
        const bgGradient = ctx.createRadialGradient(
            x, y, radius * 0.3,
            x, y, radius
        );
        bgGradient.addColorStop(0, 'rgba(60, 60, 60, 0.8)');
        bgGradient.addColorStop(1, 'rgba(30, 30, 30, 0.7)');
        
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fillStyle = bgGradient;
        ctx.fill();
        
        // Add subtle border
        ctx.strokeStyle = charges > 0 ? baseColor : 'rgba(100, 100, 100, 0.5)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        
        // Draw skill icon in center with appropriate color based on availability
        drawSkillIcon(x, y, radius * 0.5, iconType, charges > 0 ? 'white' : 'rgba(150, 150, 150, 0.5)');
        
        // Draw charges number with better visibility
        ctx.globalAlpha = 0.8;
        ctx.fillStyle = charges > 0 ? 'white' : 'rgba(200, 200, 200, 0.6)';
        ctx.font = 'bold 16px "Arial", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${charges}/${maxCharges}`, x, y + radius * 0.75);
        
        // Draw skill name with subtle glow
        if (charges > 0) {
            ctx.shadowColor = baseColor;
            ctx.shadowBlur = 3;
        }
        ctx.font = 'bold 14px "Arial", sans-serif';
        ctx.fillText(skillName, x, y - radius - 10);
        ctx.shadowBlur = 0;
        
        // Draw key shortcut in a small circle with better contrast
        const shortcutRadius = radius * 0.3;
        ctx.beginPath();
        ctx.arc(x + radius * 0.8, y - radius * 0.8, shortcutRadius, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
        ctx.fill();
        ctx.strokeStyle = baseColor;
        ctx.lineWidth = 2;
        ctx.stroke();
        
        ctx.fillStyle = 'white';
        ctx.font = 'bold 14px "Arial", sans-serif';
        ctx.fillText(shortcut, x + radius * 0.8, y - radius * 0.8);
        ctx.globalAlpha = 1.0;
        
        // Draw charging progress as circular arc with improved visual effects
        if (chargeProgress > 0 && chargeProgress < 1) {
            // Draw charging circle around the skill
            const startAngle = -Math.PI / 2; // Start from top
            const endAngle = startAngle + (Math.PI * 2 * chargeProgress);
            
            // Create circular gradient for water-like effect
            const time = Date.now() / 1000;
            
            // Extract RGB components from baseColor
            let r = parseInt(baseColor.substring(1, 3), 16);
            let g = parseInt(baseColor.substring(3, 5), 16);
            let b = parseInt(baseColor.substring(5, 7), 16);
            
            // Draw the charging arc
            ctx.beginPath();
            ctx.arc(x, y, radius + 3, startAngle, endAngle);
            ctx.lineWidth = 5;
            ctx.lineCap = 'round';
            
            // Create wave effect in the stroke with more vibrant colors
            const gradient = ctx.createLinearGradient(
                x - radius, y - radius,
                x + radius, y + radius
            );
            
            // Add pulsing effect with time
            const pulse = Math.sin(time * 3) * 0.1 + 0.9;
            gradient.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${0.8 * pulse})`);
            gradient.addColorStop(0.5, `rgba(${r + 50}, ${g + 50}, ${b + 50}, ${0.9 * pulse})`);
            gradient.addColorStop(1, `rgba(${r}, ${g}, ${b}, ${0.8 * pulse})`);
            
            ctx.strokeStyle = gradient;
            ctx.stroke();
            
            // Add wave effect along the arc with more pronounced waves
            ctx.beginPath();
            ctx.lineWidth = 1.5;
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
            
            for (let angle = startAngle; angle <= endAngle; angle += 0.05) {
                const waveAmplitude = 2.5; // Size of waves (increased)
                const waveFrequency = 15; // Frequency of waves
                const waveOffset = Math.sin(angle * waveFrequency + time * 5) * waveAmplitude;
                
                const innerRadius = radius + 1 + waveOffset;
                const outerRadius = radius + 5 - waveOffset;
                
                const x1 = x + Math.cos(angle) * innerRadius;
                const y1 = y + Math.sin(angle) * innerRadius;
                const x2 = x + Math.cos(angle) * outerRadius;
                const y2 = y + Math.sin(angle) * outerRadius;
                
                ctx.moveTo(x1, y1);
                ctx.lineTo(x2, y2);
            }
            ctx.stroke();
        }
        
        // Add enhanced glow effect for ready skills
        if (charges > 0) {
            const pulse = Math.sin(Date.now() / 200) * 0.2 + 0.8;
            ctx.beginPath();
            ctx.arc(x, y, radius + 3, 0, Math.PI * 2);
            ctx.lineWidth = 2;
            ctx.strokeStyle = `rgba(${parseInt(baseColor.substring(1, 3), 16)}, 
                               ${parseInt(baseColor.substring(3, 5), 16)}, 
                               ${parseInt(baseColor.substring(5, 7), 16)}, ${0.5 * pulse})`;
            ctx.stroke();
            
            // Add extra glow for fully charged skills with pulsing effect
            if (charges === maxCharges) {
                ctx.shadowColor = baseColor;
                ctx.shadowBlur = 15 * pulse; // Pulsing glow intensity
                ctx.beginPath();
                ctx.arc(x, y, radius + 5, 0, Math.PI * 2);
                ctx.lineWidth = 1.5;
                ctx.stroke();
                ctx.shadowBlur = 0;
            }
        }
    }
    
    // Function to draw skill icons inside circles
    function drawSkillIcon(x, y, size, type, color) {
        ctx.fillStyle = color;
        ctx.strokeStyle = color;
        ctx.lineWidth = size / 10;
        
        switch(type) {
            case 'grenade':
                // Draw grenade icon
                const grenadeSize = size * 0.6;
                // Grenade body
                ctx.beginPath();
                ctx.arc(x, y + size * 0.1, grenadeSize, 0, Math.PI * 2);
                ctx.fill();
                // Grenade top
                ctx.beginPath();
                ctx.moveTo(x - grenadeSize * 0.3, y - size * 0.1);
                ctx.lineTo(x, y - size * 0.4);
                ctx.lineTo(x + grenadeSize * 0.3, y - size * 0.1);
                ctx.closePath();
                ctx.fill();
                break;
                
            case 'laser':
                // Draw laser icon
                // Beam
                ctx.beginPath();
                ctx.moveTo(x, y - size * 0.6);
                ctx.lineTo(x, y + size * 0.6);
                ctx.stroke();
                
                // Diagonal beams
                ctx.beginPath();
                ctx.moveTo(x - size * 0.4, y - size * 0.4);
                ctx.lineTo(x + size * 0.4, y + size * 0.4);
                ctx.stroke();
                
                ctx.beginPath();
                ctx.moveTo(x + size * 0.4, y - size * 0.4);
                ctx.lineTo(x - size * 0.4, y + size * 0.4);
                ctx.stroke();
                
                // Central dot
                ctx.beginPath();
                ctx.arc(x, y, size * 0.2, 0, Math.PI * 2);
                ctx.fill();
                break;
                
            case 'rapidfire':
                // Draw rapid fire icon
                // Bullets in motion
                for (let i = -2; i <= 2; i++) {
                    if (i === 0) continue; // Skip center
                    
                    // Bullet
                    ctx.beginPath();
                    ctx.moveTo(x + i * (size * 0.15), y - size * 0.4);
                    ctx.lineTo(x + i * (size * 0.15), y - size * 0.1);
                    ctx.lineWidth = size / 15;
                    ctx.stroke();
                    
                    // Bullet head
                    ctx.beginPath();
                    ctx.arc(x + i * (size * 0.15), y - size * 0.4, size / 20, 0, Math.PI * 2);
                    ctx.fill();
                }
                
                // Gun barrel
                ctx.beginPath();
                ctx.moveTo(x - size * 0.3, y + size * 0.3);
                ctx.lineTo(x + size * 0.3, y + size * 0.3);
                ctx.lineTo(x + size * 0.3, y + size * 0.1);
                ctx.lineTo(x - size * 0.3, y + size * 0.1);
                ctx.closePath();
                ctx.fill();
                
                // Gun grip
                ctx.beginPath();
                ctx.moveTo(x - size * 0.1, y + size * 0.3);
                ctx.lineTo(x + size * 0.1, y + size * 0.3);
                ctx.lineTo(x + size * 0.1, y + size * 0.5);
                ctx.lineTo(x - size * 0.1, y + size * 0.5);
                ctx.closePath();
                ctx.fill();
                break;
        }
    }
    
    // Function to draw grenade count in the UI
    function drawGrenadeCount() {
        const grenadeX = canvas.width - 70;
        const grenadeY = 120; // Moved higher up (was 170)
        const radius = 30 * 0.75;
        
        // Calculate recharge progress
        const now = Date.now();
        const rechargeProgress = grenades < 3 ? 
            Math.min((now - lastGrenadeTime) / grenadeRechargeTime, 1) : 0;
            
        // Draw grenade skill indicator
        drawSkillIndicator(
            grenadeX, grenadeY, radius, 
            rechargeProgress, 
            grenades, 3, 
            '#FF0000', 'grenade',
            'Haaki', 'H'
        );
    }

    // Function to draw laser count in the UI
    function drawLaserCount() {
        const laserX = canvas.width - 70;
        const laserY = 220; // Moved higher up (was 270)
        const radius = 30 * 0.75;
        
        // Calculate progress - either active countdown or recharge
        let progress = 0;
        
        if (laserActive) {
            const now = Date.now();
            const elapsed = now - laserActivationTime;
            const remainingTime = Math.max(0, laserDuration - elapsed);
            progress = remainingTime / laserDuration;
        } else if (lasers < 3) {
            const now = Date.now();
            progress = Math.min((now - lastLaserTime) / laserRechargeTime, 1);
        }
        
        // Draw laser skill indicator
        drawSkillIndicator(
            laserX, laserY, radius, 
            progress, 
            lasers, 3, 
            '#00CCFF', 'laser',
            'Laser', 'L'
        );
    }

    // Function to draw rapid fire count in the UI
    function drawRapidFireCount() {
        const rapidFireX = canvas.width - 70;
        const rapidFireY = 320; // Moved higher up (was 370)
        const radius = 30 * 0.75;
        
        // Calculate progress - either active countdown or recharge
        let progress = 0;
        
        if (rapidFireActive) {
            const now = Date.now();
            const elapsed = now - rapidFireActivationTime;
            const remainingTime = Math.max(0, rapidFireDuration - elapsed);
            progress = remainingTime / rapidFireDuration;
        } else if (rapidFireCharges < 6) {
            const now = Date.now();
            progress = Math.min((now - lastRapidFireTime) / rapidFireRechargeTime, 1);
        }
        
        // Draw rapid fire skill indicator
        drawSkillIndicator(
            rapidFireX, rapidFireY, radius, 
            progress, 
            rapidFireCharges, 6, 
            '#FF6600', 'rapidfire',
            'Rapid Fire', 'R'
        );
    }

    // Function to activate laser
    function activateLaser() {
        const now = Date.now();
        
        // Only activate if player has lasers and laser is not already active
        if (lasers > 0 && !laserActive) {
            lasers--;
            lastLaserTime = now;
            laserActive = true;
            laserActivationTime = now;
            laserAngle = 0; // Reset angle
            
            // Play laser activation sound
            const laserSound = sounds.laser.cloneNode();
            laserSound.volume = 0.5;
            laserSound.loop = true; // Loop during laser duration
            laserSound.play().catch(e => console.log("Audio play failed:", e));
            
            // Store the sound to stop it later
            window.activeLaserSound = laserSound;
            
            console.log(`Laser activated! ${lasers} lasers remaining.`);
        } else if (laserActive) {
            console.log("Laser already active!");
        } else {
            console.log("No lasers left!");
        }
    }
    
    // Function to update laser status
    function updateLaser() {
        const now = Date.now();
        
        // Recharge lasers over time
        if (lasers < 3 && now - lastLaserTime > laserRechargeTime) {
            lasers++;
            lastLaserTime = now;
            console.log(`Laser recharged! Now have ${lasers} lasers.`);
        }
        
        // Update laser if active
        if (laserActive) {
            // Update rotation angle for laser
            const elapsed = now - laserActivationTime;
            laserAngle = (elapsed / 1000) * laserRotationSpeed;
            
            // Check for collisions with enemies
            checkLaserCollisions();
            
            // Check if laser should expire
            if (now - laserActivationTime > laserDuration) {
                laserActive = false;
                console.log("Laser deactivated!");
                
                // Stop the laser sound
                if (window.activeLaserSound) {
                    window.activeLaserSound.pause();
                    window.activeLaserSound.currentTime = 0;
                    window.activeLaserSound = null;
                }
            }
        }
        
        // Update laser hit effects
        for (let i = laserHits.length - 1; i >= 0; i--) {
            laserHits[i].duration--;
            if (laserHits[i].duration <= 0) {
                laserHits.splice(i, 1);
            }
        }
    }
    
    // Function to check laser collisions with enemies
    function checkLaserCollisions() {
        if (!laserActive) return;
        
        // Define laser parameters
        const laserLength = Math.max(canvas.width, canvas.height); // Long enough to reach edges
        const laserWidth = 3; // Width of laser beam
        
        // Calculate end points of laser beam
        const startX = base.x;
        const startY = base.y - 10;
        const endX = startX + Math.cos(laserAngle) * laserLength;
        const endY = startY + Math.sin(laserAngle) * laserLength;
        
        // Check each object for collision with laser
        for (let i = objects.length - 1; i >= 0; i--) {
            const obj = objects[i];
            
            // Calculate object center
            const objCenterX = obj.x + obj.width / 2;
            const objCenterY = obj.y + obj.height / 2;
            
            // Calculate distance from line segment to point
            // (Using line-point distance formula)
            const lineLength = Math.sqrt((endX - startX) ** 2 + (endY - startY) ** 2);
            const distance = Math.abs(
                (endY - startY) * objCenterX - (endX - startX) * objCenterY + endX * startY - endY * startX
            ) / lineLength;
            
            // Check if the distance is less than half the object's width/height
            // (Simplification: using average of width and height as collision radius)
            const collisionRadius = (obj.width + obj.height) / 4;
            
            if (distance < collisionRadius + laserWidth / 2) {
                // Check if the object is within the beam length
                // Calculate projection of object center onto the beam line
                const t = ((objCenterX - startX) * (endX - startX) + (objCenterY - startY) * (endY - startY)) / 
                         ((endX - startX) ** 2 + (endY - startY) ** 2);
                
                if (t >= 0 && t <= 1) {
                    // Different score based on ship type
                    const pointValue = obj.shipType === 0 ? 10 : 
                                      obj.shipType === 1 ? 15 : 
                                      20; // Battleships worth more
                    
                    score += pointValue;
                    
                    // Create explosion
                    createExplosion(objCenterX, objCenterY, obj.width, 1, 20, obj.color);
                    
                    // Add hit effect at the point of impact
                    laserHits.push({
                        x: objCenterX,
                        y: objCenterY,
                        size: obj.width / 2,
                        duration: 10
                    });
                    
                    // Play explosion sound
                    const explosionSound = sounds.explosion.cloneNode();
                    explosionSound.volume = sounds.explosion.volume * 0.3; // Lower volume for laser hits
                    explosionSound.play().catch(e => console.log("Audio play failed:", e));
                    
                    // Remove the object
                    objects.splice(i, 1);
                }
            }
        }
    }
    
    // Function to draw the laser
    function drawLaser() {
        if (!laserActive) return;
        
        const now = Date.now();
        const elapsed = now - laserActivationTime;
        const remainingTime = laserDuration - elapsed;
        const pulseRate = Math.sin(elapsed / 50) * 0.2 + 0.8; // Pulsing effect
        
        // Define laser parameters
        const laserLength = Math.max(canvas.width, canvas.height); // Long enough to reach edges
        
        // Calculate end point of laser beam
        const startX = base.x;
        const startY = base.y - 10;
        const endX = startX + Math.cos(laserAngle) * laserLength;
        const endY = startY + Math.sin(laserAngle) * laserLength;
        
        // Draw main laser beam
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(endX, endY);
        ctx.strokeStyle = `rgba(0, 200, 255, ${0.8 * pulseRate})`;
        ctx.lineWidth = 3;
        ctx.stroke();
        
        // Draw outer glow
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(endX, endY);
        ctx.strokeStyle = `rgba(100, 220, 255, ${0.4 * pulseRate})`;
        ctx.lineWidth = 8;
        ctx.stroke();
        
        // Draw core
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(endX, endY);
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.9 * pulseRate})`;
        ctx.lineWidth = 1;
        ctx.stroke();
        
        // Draw base flare
        ctx.beginPath();
        ctx.arc(startX, startY, 15 * pulseRate, 0, Math.PI * 2);
        const flareGradient = ctx.createRadialGradient(startX, startY, 0, startX, startY, 15 * pulseRate);
        flareGradient.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
        flareGradient.addColorStop(0.3, 'rgba(50, 200, 255, 0.7)');
        flareGradient.addColorStop(1, 'rgba(50, 150, 255, 0)');
        ctx.fillStyle = flareGradient;
        ctx.fill();
        
        // Draw hit effects
        laserHits.forEach(hit => {
            ctx.beginPath();
            ctx.arc(hit.x, hit.y, hit.size, 0, Math.PI * 2);
            const hitGradient = ctx.createRadialGradient(hit.x, hit.y, 0, hit.x, hit.y, hit.size);
            hitGradient.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
            hitGradient.addColorStop(0.5, 'rgba(50, 200, 255, 0.7)');
            hitGradient.addColorStop(1, 'rgba(50, 150, 255, 0)');
            ctx.fillStyle = hitGradient;
            ctx.fill();
        });
        
        // Draw timer ring around ship
        const timerProgress = remainingTime / laserDuration;
        ctx.beginPath();
        ctx.arc(base.x, base.y, base.width / 2 + 10, 0, Math.PI * 2 * timerProgress);
        ctx.strokeStyle = `rgba(0, 200, 255, ${0.7 * pulseRate})`;
        ctx.lineWidth = 2;
        ctx.stroke();
    }
    
    // Function to activate rapid fire
    function activateRapidFire() {
        const now = Date.now();
        
        // Only activate if player has rapid fire charges and rapid fire is not already active
        if (rapidFireCharges > 0 && !rapidFireActive) {
            rapidFireCharges--;
            lastRapidFireTime = now;
            rapidFireActive = true;
            rapidFireActivationTime = now;
            
            // Play rapid fire activation sound
            playSound(sounds.rapidFire);
            
            console.log(`Rapid fire activated! ${rapidFireCharges} charges remaining.`);
        } else if (rapidFireActive) {
            console.log("Rapid fire already active!");
        } else {
            console.log("No rapid fire charges left!");
        }
    }
    
    // Function to update rapid fire status
    function updateRapidFire() {
        const now = Date.now();
        
        // Recharge rapid fire over time
        if (rapidFireCharges < 6 && now - lastRapidFireTime > rapidFireRechargeTime) {
            rapidFireCharges++;
            lastRapidFireTime = now;
            console.log(`Rapid fire recharged! Now have ${rapidFireCharges} charges.`);
        }
        
        // Update rapid fire if active
        if (rapidFireActive) {
            // Check if rapid fire should expire
            if (now - rapidFireActivationTime > rapidFireDuration) {
                rapidFireActive = false;
                console.log("Rapid fire deactivated!");
            }
        }
    }
    
    // Function to draw rapid fire effects around the player
    function drawRapidFireEffects() {
        if (!rapidFireActive) return;
        
        const now = Date.now();
        const elapsed = now - rapidFireActivationTime;
        const remainingTime = rapidFireDuration - elapsed;
        const pulseRate = Math.sin(elapsed / 50) * 0.2 + 0.8; // Pulsing effect
        
        // Draw fire effect around ship
        ctx.beginPath();
        const fireRadius = base.width / 2 + 5 + Math.random() * 3;
        ctx.arc(base.x, base.y, fireRadius, 0, Math.PI * 2);
        
        // Create fire gradient
        const fireGradient = ctx.createRadialGradient(
            base.x, base.y, fireRadius * 0.3,
            base.x, base.y, fireRadius
        );
        
        fireGradient.addColorStop(0, `rgba(255, 255, 200, ${0.5 * pulseRate})`);
        fireGradient.addColorStop(0.5, `rgba(255, 150, 50, ${0.3 * pulseRate})`);
        fireGradient.addColorStop(1, `rgba(255, 50, 0, 0)`);
        
        ctx.fillStyle = fireGradient;
        ctx.fill();
        
        // Draw timer ring around ship
        const timerProgress = remainingTime / rapidFireDuration;
        ctx.beginPath();
        ctx.arc(base.x, base.y, base.width / 2 + 15, 0, Math.PI * 2 * timerProgress);
        ctx.strokeStyle = `rgba(255, 100, 0, ${0.7 * pulseRate})`;
        ctx.lineWidth = 2;
        ctx.stroke();
        
        // Draw additional particles for a more dynamic effect
        const numParticles = 3;
        for (let i = 0; i < numParticles; i++) {
            const angle = Math.random() * Math.PI * 2;
            const distance = (base.width / 2) * (0.6 + Math.random() * 0.4);
            const particleX = base.x + Math.cos(angle) * distance;
            const particleY = base.y + Math.sin(angle) * distance;
            const particleSize = 3 + Math.random() * 3;
            
            ctx.beginPath();
            ctx.arc(particleX, particleY, particleSize, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255, ${100 + Math.random() * 155}, 0, ${0.7 * pulseRate})`;
            ctx.fill();
        }
    }

    // Function to toggle pause state
    function togglePause() {
        gamePaused = !gamePaused;
        console.log(gamePaused ? "Game paused" : "Game resumed");
        
        // Pause or resume background music
        if (gamePaused) {
            sounds.backgroundMusic.pause();
        } else {
            sounds.backgroundMusic.play();
        }
    }
    
    // Function to draw pause screen
    function drawPauseScreen() {
        // Semi-transparent overlay
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // Pause text with dynamic effects
        ctx.globalAlpha = 0.8;
        
        const pauseGlow = Math.sin(Date.now() / 500) * 5 + 10;
        ctx.shadowColor = '#4c6bff';
        ctx.shadowBlur = pauseGlow;
        
        // Tech gradient for pause text
        const pauseGradient = ctx.createLinearGradient(
            canvas.width / 2 - 150, canvas.height / 2 - 50,
            canvas.width / 2 + 150, canvas.height / 2 - 50
        );
        pauseGradient.addColorStop(0, '#4c6bff');
        pauseGradient.addColorStop(0.5, '#00d2ff');
        pauseGradient.addColorStop(1, '#4c6bff');
        
        ctx.fillStyle = pauseGradient;
        ctx.font = 'bold 48px "Arial", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('GAME PAUSED', canvas.width / 2, canvas.height / 2 - 50);
        ctx.shadowBlur = 0;
        
        // Instructions with pulsing and motion effect
        const pulse = Math.sin(Date.now() / 300) * 0.2 + 0.8;
        const shift = Math.sin(Date.now() / 800) * 5;
        ctx.fillStyle = `rgba(255, 255, 255, ${pulse})`;
        ctx.font = 'bold 24px "Arial", sans-serif';
        ctx.fillText('PRESS P TO RESUME', canvas.width / 2 + shift, canvas.height / 2 + 20);
        
        // Additional information with tech colors
        ctx.fillStyle = '#a0a0ff';
        ctx.font = '20px "Arial", sans-serif';
        ctx.fillText(`SCORE: ${score}`, canvas.width / 2, canvas.height / 2 + 70);
        ctx.fillText(`HIGH SCORE: ${highScore}`, canvas.width / 2, canvas.height / 2 + 100);
        
        // Difficulty with tech colors based on level
        const difficultyColor = difficultyLevel <= 2 ? '#00d2ff' : 
                               difficultyLevel <= 4 ? '#f39c12' : '#e74c3c';
        ctx.fillStyle = difficultyColor;
        ctx.fillText(`DIFFICULTY: ${difficultyLevel}/${maxDifficultyLevel}`, canvas.width / 2, canvas.height / 2 + 130);
        ctx.globalAlpha = 1.0;
    }

    // Game loop
    function gameLoop() {
        // Update background
        updateBackground();
        
        // Clear canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        // Draw background
        drawBackground();

        if (!gameStarted) {
            drawStartScreen();
        } else if (gameOver) {
            drawGameOver();
        } else if (gamePaused) {
            drawPauseScreen();
        } else {
            // Update difficulty
            updateDifficulty();
            
            // Update game state
            updateBase();
            updateBullets();
            updateObjects();
            updateExplosions();
            updateMuzzleFlashes();
            updateGrenadeEffects();
            updateLaser();
            updateRapidFire();
            checkCollisions();
            
            // Draw game elements
            drawBase();
            drawBullets();
            drawMuzzleFlashes();
            drawObjects();
            drawExplosions();
            drawGrenadeEffects();
            drawLaser();
            drawRapidFireEffects();
            drawScoreBar();
        }
        
        requestAnimationFrame(gameLoop);
    }

    // Start the game loop
    lastBackgroundChange = Date.now();
    generateStars(); // Initialize stars for parallax effect
    gameLoop();
}); 