import { useEffect, useRef, useState, useCallback } from 'react';

// ==================== TYPES ====================
interface Player {
  x: number;
  y: number;
  width: number;
  height: number;
  speed: number;
  hp: number;
  maxHp: number;
  invincible: number;
  lives: number;
  bombs: number;
}

interface Bullet {
  x: number;
  y: number;
  speed?: number;
  vx?: number;
  vy?: number;
}

interface Enemy {
  x: number;
  y: number;
  width: number;
  height: number;
  hp: number;
  maxHp?: number;
  speed: number;
  points: number;
  type: string;
  pattern: string;
  flashTimer: number;
  shootTimer?: number;
  waveOffset?: number;
  waveAmp?: number;
  startX?: number;
}

interface Boss {
  x: number;
  y: number;
  width: number;
  height: number;
  hp: number;
  maxHp: number;
  speed: number;
  phase: string;
  moveTimer: number;
  shootTimer: number;
  flashTimer: number;
  targetX: number;
  targetY: number;
  level: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface BombEffect {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
}

interface Cloud {
  x: number;
  y: number;
  width: number;
  height: number;
  speed: number;
  opacity: number;
  layer: number;
}

interface Star {
  x: number;
  y: number;
  size: number;
  speed: number;
  brightness: number;
}

interface Powerup {
  x: number;
  y: number;
  type: string;
  width: number;
  height: number;
  speed: number;
  timer: number;
}

// ==================== DIFFICULTY SETTINGS ====================
interface DifficultySettings {
  name: string;
  enemySpeedMult: number;
  enemyFireRateMult: number;
  enemyHpMult: number;
  playerSpeed: number;
  bossHpMult: number;
  scoreMultiplier: number;
}

const DIFFICULTIES: Record<string, DifficultySettings> = {
  easy: { name: 'EASY', enemySpeedMult: 0.7, enemyFireRateMult: 1.5, enemyHpMult: 0.8, playerSpeed: 6, bossHpMult: 0.7, scoreMultiplier: 0.8 },
  medium: { name: 'MEDIUM', enemySpeedMult: 1.0, enemyFireRateMult: 1.0, enemyHpMult: 1.0, playerSpeed: 5, bossHpMult: 1.0, scoreMultiplier: 1.0 },
  hard: { name: 'HARD', enemySpeedMult: 1.4, enemyFireRateMult: 0.6, enemyHpMult: 1.3, playerSpeed: 4.5, bossHpMult: 1.5, scoreMultiplier: 1.5 },
};

// ==================== AUDIO ENGINE ====================
let audioCtx: AudioContext | null = null;

function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
}

function playSound(type: string) {
  if (!audioCtx) return;
  try {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    const now = audioCtx.currentTime;

    switch (type) {
      case 'shoot':
        osc.type = 'square';
        osc.frequency.setValueAtTime(880, now);
        osc.frequency.exponentialRampToValueAtTime(440, now + 0.08);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        osc.start(now);
        osc.stop(now + 0.08);
        break;
      case 'explosion':
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(200, now);
        osc.frequency.exponentialRampToValueAtTime(30, now + 0.4);
        gain.gain.setValueAtTime(0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
        osc.start(now);
        osc.stop(now + 0.4);
        break;
      case 'hit':
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.exponentialRampToValueAtTime(100, now + 0.1);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        osc.start(now);
        osc.stop(now + 0.1);
        break;
      case 'powerup':
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523, now);
        osc.frequency.setValueAtTime(659, now + 0.08);
        osc.frequency.setValueAtTime(784, now + 0.16);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        osc.start(now);
        osc.stop(now + 0.3);
        break;
      case 'levelup':
        osc.type = 'sine';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.setValueAtTime(554, now + 0.1);
        osc.frequency.setValueAtTime(659, now + 0.2);
        osc.frequency.setValueAtTime(880, now + 0.3);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
        osc.start(now);
        osc.stop(now + 0.5);
        break;
      case 'boss':
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(80, now);
        osc.frequency.setValueAtTime(60, now + 0.2);
        osc.frequency.setValueAtTime(80, now + 0.4);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
        osc.start(now);
        osc.stop(now + 0.6);
        break;
      case 'victory':
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523, now);
        osc.frequency.setValueAtTime(659, now + 0.15);
        osc.frequency.setValueAtTime(784, now + 0.3);
        osc.frequency.setValueAtTime(1047, now + 0.45);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
        osc.start(now);
        osc.stop(now + 0.8);
        break;
      case 'damage':
        osc.type = 'square';
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.exponentialRampToValueAtTime(50, now + 0.15);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        osc.start(now);
        osc.stop(now + 0.15);
        break;
      case 'bomb':
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(60, now);
        osc.frequency.exponentialRampToValueAtTime(20, now + 0.8);
        gain.gain.setValueAtTime(0.35, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
        osc.start(now);
        osc.stop(now + 0.8);
        break;
      case 'levelcomplete':
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523, now);
        osc.frequency.setValueAtTime(659, now + 0.12);
        osc.frequency.setValueAtTime(784, now + 0.24);
        osc.frequency.setValueAtTime(1047, now + 0.36);
        osc.frequency.setValueAtTime(1319, now + 0.48);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 1.0);
        osc.start(now);
        osc.stop(now + 1.0);
        break;
    }
  } catch (e) { /* ignore */ }
}

// ==================== MUSIC ENGINE ====================
let musicOscillators: OscillatorNode[] = [];
let musicGain: GainNode | null = null;
let currentMusicLevel = 0;

function stopMusic() {
  musicOscillators.forEach(o => { try { o.stop(); } catch(e) {} });
  musicOscillators = [];
  musicGain = null;
}

function playLevelMusic(level: number) {
  if (!audioCtx) return;
  stopMusic();
  currentMusicLevel = level;

  musicGain = audioCtx.createGain();
  musicGain.gain.setValueAtTime(0.06, audioCtx.currentTime);
  musicGain.connect(audioCtx.destination);

  // Different music patterns per level
  const patterns: Record<number, number[]> = {
    1: [262, 330, 392, 330, 262, 392, 330, 262], // C major simple
    2: [330, 392, 440, 523, 440, 392, 330, 294], // D minor feel
    3: [392, 466, 523, 587, 523, 466, 392, 349], // Intense
    4: [440, 523, 587, 659, 698, 659, 587, 523], // Epic
    5: [523, 622, 698, 784, 880, 784, 698, 622], // Final boss
  };

  const pattern = patterns[level] || patterns[1];
  const tempo = level >= 4 ? 0.2 : 0.25;

  function playNote(freq: number, startTime: number, duration: number) {
    if (!audioCtx || !musicGain) return;
    const osc = audioCtx.createOscillator();
    const noteGain = audioCtx.createGain();
    osc.connect(noteGain);
    noteGain.connect(musicGain!);
    
    osc.type = level >= 4 ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(freq, startTime);
    noteGain.gain.setValueAtTime(0.3, startTime);
    noteGain.gain.exponentialRampToValueAtTime(0.01, startTime + duration * 0.9);
    osc.start(startTime);
    osc.stop(startTime + duration);
    musicOscillators.push(osc);
  }

  function scheduleLoop() {
    if (!audioCtx || currentMusicLevel !== level) return;
    const now = audioCtx.currentTime;
    pattern.forEach((freq, i) => {
      playNote(freq, now + i * tempo, tempo * 0.9);
      // Bass note
      playNote(freq / 2, now + i * tempo, tempo * 0.9);
    });
    setTimeout(scheduleLoop, pattern.length * tempo * 1000);
  }

  scheduleLoop();
}

// ==================== APP COMPONENT ====================
export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameState, setGameState] = useState<string>('start');
  const [autoFire, setAutoFire] = useState(false);
  const [difficulty, setDifficulty] = useState<string>('medium');
  const [finalScore, setFinalScore] = useState(0);
  const [isNewHighScore, setIsNewHighScore] = useState(false);
  const [completedLevel, setCompletedLevel] = useState(0);

  const gameRef = useRef({
    state: 'start' as string,
    score: 0,
    highScore: parseInt(localStorage.getItem('skyStrikerHighScore') || '0') || 0,
    currentLevel: 1,
    autoFire: false,
    rapidFireTimer: 0,
    screenShake: { x: 0, y: 0, intensity: 0 },
    levelBanner: { text: '', timer: 0 },
    bossSpawned: false,
    bossDefeated: false,
    player: null as Player | null,
    playerBullets: [] as Bullet[],
    enemyBullets: [] as Bullet[],
    enemies: [] as Enemy[],
    particles: [] as Particle[],
    clouds: [] as Cloud[],
    stars: [] as Star[],
    powerups: [] as Powerup[],
    bombEffects: [] as BombEffect[],
    boss: null as Boss | null,
    keys: {} as Record<string, boolean>,
    touchActive: false,
    touchX: 0,
    touchY: 0,
    lastShot: 0,
    enemySpawnTimer: 0,
    frameCount: 0,
    animFrameId: 0,
    difficulty: 'medium' as string,
    diffSettings: DIFFICULTIES.medium,
    // Level thresholds (score needed to trigger boss)
    levelBossThresholds: [800, 1800, 3000, 4500, 6000],
    levelScoreThresholds: [0, 1000, 2500, 4500, 7000],
    bossActive: false,
    levelTransition: false,
    levelTransitionTimer: 0,
    enemiesKilledThisLevel: 0,
    enemiesNeededForBoss: 15,
  });

  const resizeCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const container = canvas.parentElement;
    if (!container) return;
    canvas.width = container.clientWidth;
    canvas.height = container.clientHeight;
  }, []);

  const initClouds = useCallback(() => {
    const g = gameRef.current;
    const canvas = canvasRef.current;
    if (!canvas) return;
    g.clouds = [];
    for (let i = 0; i < 10; i++) {
      g.clouds.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        width: 60 + Math.random() * 100,
        height: 30 + Math.random() * 40,
        speed: 0.3 + Math.random() * 0.7,
        opacity: 0.1 + Math.random() * 0.2,
        layer: Math.random() < 0.5 ? 0 : 1
      });
    }
  }, []);

  const initStars = useCallback(() => {
    const g = gameRef.current;
    const canvas = canvasRef.current;
    if (!canvas) return;
    g.stars = [];
    for (let i = 0; i < 50; i++) {
      g.stars.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        size: 0.5 + Math.random() * 1.5,
        speed: 0.5 + Math.random() * 1,
        brightness: 0.3 + Math.random() * 0.7
      });
    }
  }, []);

  const createExplosion = useCallback((x: number, y: number, count: number, colors: string[]) => {
    const g = gameRef.current;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1 + Math.random() * 5;
      g.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 30 + Math.random() * 25,
        maxLife: 30 + Math.random() * 25,
        size: 2 + Math.random() * 5,
        color: colors[Math.floor(Math.random() * colors.length)]
      });
    }
  }, []);

  const createEngineTrail = useCallback((x: number, y: number) => {
    const g = gameRef.current;
    g.particles.push({
      x: x + (Math.random() - 0.5) * 6,
      y,
      vx: (Math.random() - 0.5) * 0.5,
      vy: 1 + Math.random() * 2,
      life: 12 + Math.random() * 10,
      maxLife: 18,
      size: 2 + Math.random() * 3,
      color: Math.random() < 0.3 ? '#ff4400' : Math.random() < 0.6 ? '#ff8800' : '#ffcc00'
    });
  }, []);

  const spawnEnemy = useCallback((type: string) => {
    const g = gameRef.current;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ds = g.diffSettings;
    const x = 40 + Math.random() * (canvas.width - 80);
    const enemy: Enemy = { x, y: -40, type, flashTimer: 0, width: 0, height: 0, hp: 0, speed: 0, points: 0, pattern: 'straight' };

    switch (type) {
      case 'scout':
        enemy.width = 28; enemy.height = 32; enemy.hp = Math.ceil(1 * ds.enemyHpMult);
        enemy.speed = (2 + Math.random()) * ds.enemySpeedMult; enemy.points = 50; enemy.pattern = 'straight';
        enemy.shootTimer = Math.floor((120 + Math.random() * 60) * ds.enemyFireRateMult);
        break;
      case 'interceptor':
        enemy.width = 30; enemy.height = 36; enemy.hp = Math.ceil(2 * ds.enemyHpMult);
        enemy.speed = (2.5 + Math.random() * 1.5) * ds.enemySpeedMult; enemy.points = 100;
        enemy.pattern = 'wave'; enemy.shootTimer = Math.floor((50 + Math.random() * 40) * ds.enemyFireRateMult);
        enemy.waveOffset = Math.random() * Math.PI * 2;
        enemy.waveAmp = 40 + Math.random() * 30; enemy.startX = x;
        break;
      case 'bomber':
        enemy.width = 40; enemy.height = 48; enemy.hp = Math.ceil(3 * ds.enemyHpMult); enemy.maxHp = Math.ceil(3 * ds.enemyHpMult);
        enemy.speed = (1.5 + Math.random()) * ds.enemySpeedMult; enemy.points = 200;
        enemy.pattern = 'straight'; enemy.shootTimer = Math.floor((70 + Math.random() * 30) * ds.enemyFireRateMult);
        break;
      case 'elite':
        enemy.width = 34; enemy.height = 40; enemy.hp = Math.ceil(4 * ds.enemyHpMult); enemy.maxHp = Math.ceil(4 * ds.enemyHpMult);
        enemy.speed = (3 + Math.random()) * ds.enemySpeedMult; enemy.points = 300;
        enemy.pattern = 'wave'; enemy.shootTimer = Math.floor((40 + Math.random() * 30) * ds.enemyFireRateMult);
        enemy.waveOffset = Math.random() * Math.PI * 2;
        enemy.waveAmp = 50 + Math.random() * 40; enemy.startX = x;
        break;
    }
    g.enemies.push(enemy);
  }, []);

  const spawnPowerup = useCallback((x: number, y: number) => {
    const g = gameRef.current;
    const r = Math.random();
    let type = 'health';
    if (r < 0.3) type = 'health';
    else if (r < 0.55) type = 'rapidfire';
    else if (r < 0.75) type = 'bomb';
    else type = 'life';
    g.powerups.push({ x, y, type, width: 20, height: 20, speed: 2, timer: 0 });
  }, []);

  const spawnBoss = useCallback((level: number) => {
    const g = gameRef.current;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ds = g.diffSettings;
    
    const bossHp = Math.floor([30, 50, 70, 90, 120][level - 1] * ds.bossHpMult);
    
    g.boss = {
      x: canvas.width / 2, y: -80,
      width: 70 + level * 10, height: 55 + level * 8,
      hp: bossHp, maxHp: bossHp, speed: 1,
      phase: 'entering', moveTimer: 0, shootTimer: 0, flashTimer: 0,
      targetX: canvas.width / 2, targetY: 80 + level * 5,
      level
    };
    g.bossSpawned = true;
    g.bossActive = true;
    playSound('boss');
  }, []);

  const useBomb = useCallback(() => {
    const g = gameRef.current;
    if (!g.player || g.player.bombs <= 0) return;
    
    g.player.bombs--;
    playSound('bomb');
    g.screenShake.intensity = 12;
    
    // Create bomb effect
    g.bombEffects.push({
      x: g.player.x,
      y: g.player.y,
      radius: 0,
      maxRadius: Math.max(canvasRef.current!.width, canvasRef.current!.height),
      life: 40
    });
    
    // Destroy all enemy bullets
    g.enemyBullets = [];
    
    // Damage all enemies
    for (let i = g.enemies.length - 1; i >= 0; i--) {
      const e = g.enemies[i];
      e.hp -= 3;
      if (e.hp <= 0) {
        createExplosion(e.x, e.y, 15, ['#ff4400', '#ff8800', '#ffcc00', '#ffffff']);
        g.score += e.points;
        g.enemies.splice(i, 1);
      } else {
        e.flashTimer = 10;
      }
    }
    
    // Damage boss
    if (g.boss) {
      g.boss.hp -= 10;
      g.boss.flashTimer = 15;
      if (g.boss.hp <= 0) {
        createExplosion(g.boss.x, g.boss.y, 60, ['#ff0000', '#ff6600', '#ffaa00', '#ffffff', '#ffff00']);
        playSound('explosion');
        playSound('victory');
        g.screenShake.intensity = 20;
        g.score += 1000 * g.currentLevel;
        g.boss = null;
        g.bossDefeated = true;
        g.bossActive = false;
      }
    }
    
    createExplosion(g.player.x, g.player.y, 30, ['#ffffff', '#ffff00', '#ff8800']);
  }, [createExplosion]);

  const startGame = useCallback((diff: string) => {
    initAudio();
    const g = gameRef.current;
    const canvas = canvasRef.current;
    if (!canvas) return;

    g.difficulty = diff;
    g.diffSettings = DIFFICULTIES[diff];
    g.state = 'playing';
    g.score = 0;
    g.currentLevel = 1;
    g.rapidFireTimer = 0;
    g.bossSpawned = false;
    g.bossDefeated = false;
    g.boss = null;
    g.bossActive = false;
    g.levelTransition = false;
    g.enemiesKilledThisLevel = 0;
    g.player = {
      x: canvas.width / 2, y: canvas.height - 80,
      width: 40, height: 48, speed: g.diffSettings.playerSpeed,
      hp: 100, maxHp: 100, invincible: 0,
      lives: 3, bombs: 3
    };
    g.playerBullets = [];
    g.enemyBullets = [];
    g.enemies = [];
    g.particles = [];
    g.powerups = [];
    g.bombEffects = [];
    g.levelBanner = { text: 'LEVEL 1 - SCOUT PATROL', timer: 150 };
    g.screenShake = { x: 0, y: 0, intensity: 0 };
    g.enemySpawnTimer = 0;
    g.lastShot = 0;

    initClouds();
    initStars();
    setGameState('playing');
    setDifficulty(diff);
    playSound('levelup');
    playLevelMusic(1);
  }, [initClouds, initStars]);

  const togglePause = useCallback(() => {
    const g = gameRef.current;
    if (g.state === 'playing') {
      g.state = 'paused';
      setGameState('paused');
      stopMusic();
    } else if (g.state === 'paused') {
      g.state = 'playing';
      setGameState('playing');
      playLevelMusic(g.currentLevel);
    }
  }, []);

  // ==================== DRAWING FUNCTIONS ====================
  const drawPlayer = useCallback((ctx: CanvasRenderingContext2D, p: Player, frameCount: number) => {
    if (p.invincible > 0 && Math.floor(p.invincible / 3) % 2 === 0) return;
    ctx.save();
    ctx.translate(p.x, p.y);

    // Dual engine exhaust
    const exLen = 12 + Math.random() * 10;
    for (let ex = -1; ex <= 1; ex += 2) {
      const grad = ctx.createLinearGradient(ex * 8, p.height / 2, ex * 8, p.height / 2 + exLen);
      grad.addColorStop(0, 'rgba(255, 220, 80, 0.95)');
      grad.addColorStop(0.3, 'rgba(255, 120, 20, 0.7)');
      grad.addColorStop(0.7, 'rgba(255, 50, 0, 0.4)');
      grad.addColorStop(1, 'rgba(255, 20, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(ex * 8 - 4, p.height / 2 - 2);
      ctx.lineTo(ex * 8 + 4, p.height / 2 - 2);
      ctx.lineTo(ex * 8 + 1, p.height / 2 + exLen);
      ctx.lineTo(ex * 8 - 1, p.height / 2 + exLen);
      ctx.closePath();
      ctx.fill();
    }

    // Main fuselage - sleek design
    const bodyGrad = ctx.createLinearGradient(-12, 0, 12, 0);
    bodyGrad.addColorStop(0, '#1a4a8a');
    bodyGrad.addColorStop(0.3, '#3a8ae5');
    bodyGrad.addColorStop(0.5, '#5aafff');
    bodyGrad.addColorStop(0.7, '#3a8ae5');
    bodyGrad.addColorStop(1, '#1a4a8a');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(0, -p.height / 2);
    ctx.bezierCurveTo(-4, -p.height / 2 + 8, -8, -p.height / 2 + 16, -10, -4);
    ctx.lineTo(-12, p.height / 2 - 10);
    ctx.lineTo(-8, p.height / 2);
    ctx.lineTo(8, p.height / 2);
    ctx.lineTo(12, p.height / 2 - 10);
    ctx.lineTo(10, -4);
    ctx.bezierCurveTo(8, -p.height / 2 + 16, 4, -p.height / 2 + 8, 0, -p.height / 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#7ac0ff';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // Delta wings
    const wingGrad = ctx.createLinearGradient(0, 0, -p.width / 2, 10);
    wingGrad.addColorStop(0, '#2a6ab5');
    wingGrad.addColorStop(1, '#1a3a6a');
    ctx.fillStyle = wingGrad;
    // Left wing
    ctx.beginPath();
    ctx.moveTo(-8, -2);
    ctx.lineTo(-p.width / 2 - 4, 14);
    ctx.lineTo(-p.width / 2, 18);
    ctx.lineTo(-10, 16);
    ctx.lineTo(-8, 10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5a9ae5';
    ctx.stroke();
    // Right wing
    ctx.beginPath();
    ctx.moveTo(8, -2);
    ctx.lineTo(p.width / 2 + 4, 14);
    ctx.lineTo(p.width / 2, 18);
    ctx.lineTo(10, 16);
    ctx.lineTo(8, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Canards (front small wings)
    ctx.fillStyle = '#2a5fa5';
    ctx.beginPath();
    ctx.moveTo(-5, -p.height / 2 + 12);
    ctx.lineTo(-14, -p.height / 2 + 18);
    ctx.lineTo(-5, -p.height / 2 + 16);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(5, -p.height / 2 + 12);
    ctx.lineTo(14, -p.height / 2 + 18);
    ctx.lineTo(5, -p.height / 2 + 16);
    ctx.closePath();
    ctx.fill();

    // Cockpit with visor
    const cockpitGrad = ctx.createRadialGradient(0, -10, 2, 0, -10, 9);
    cockpitGrad.addColorStop(0, '#c0f0ff');
    cockpitGrad.addColorStop(0.5, '#60c0e0');
    cockpitGrad.addColorStop(1, '#2060a0');
    ctx.fillStyle = cockpitGrad;
    ctx.beginPath();
    ctx.ellipse(0, -10, 5, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#a0e0ff';
    ctx.lineWidth = 0.5;
    ctx.stroke();

    // Tail fins - swept
    ctx.fillStyle = '#1a3a6a';
    ctx.beginPath();
    ctx.moveTo(-5, p.height / 2 - 6);
    ctx.lineTo(-14, p.height / 2 + 4);
    ctx.lineTo(-6, p.height / 2);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(5, p.height / 2 - 6);
    ctx.lineTo(14, p.height / 2 + 4);
    ctx.lineTo(6, p.height / 2);
    ctx.closePath();
    ctx.fill();

    // Wing tip lights
    const lightPulse = Math.sin(frameCount * 0.15) * 0.5 + 0.5;
    ctx.fillStyle = `rgba(255, 50, 50, ${lightPulse})`;
    ctx.beginPath();
    ctx.arc(-p.width / 2 - 2, 15, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(50, 255, 50, ${lightPulse})`;
    ctx.beginPath();
    ctx.arc(p.width / 2 + 2, 15, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }, []);

  const drawEnemy = useCallback((ctx: CanvasRenderingContext2D, e: Enemy) => {
    ctx.save();
    ctx.translate(e.x, e.y);
    const flash = e.flashTimer > 0;

    switch (e.type) {
      case 'scout':
        ctx.fillStyle = flash ? '#ffffff' : '#cc4444';
        ctx.beginPath();
        ctx.moveTo(0, -e.height / 2);
        ctx.lineTo(-e.width / 2, e.height / 2 - 6);
        ctx.lineTo(-e.width / 2 + 6, e.height / 2);
        ctx.lineTo(e.width / 2 - 6, e.height / 2);
        ctx.lineTo(e.width / 2, e.height / 2 - 6);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = flash ? '#ffffff' : '#ff6666';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = flash ? '#ffffff' : '#ff8888';
        ctx.beginPath();
        ctx.ellipse(0, 0, 4, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'interceptor':
        ctx.fillStyle = flash ? '#ffffff' : '#cc8800';
        ctx.beginPath();
        ctx.moveTo(0, -e.height / 2);
        ctx.lineTo(-6, -e.height / 2 + 10);
        ctx.lineTo(-e.width / 2, 4);
        ctx.lineTo(-e.width / 2 + 4, e.height / 2);
        ctx.lineTo(-4, e.height / 2 - 4);
        ctx.lineTo(0, e.height / 2);
        ctx.lineTo(4, e.height / 2 - 4);
        ctx.lineTo(e.width / 2 - 4, e.height / 2);
        ctx.lineTo(e.width / 2, 4);
        ctx.lineTo(6, -e.height / 2 + 10);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = flash ? '#ffffff' : '#ffaa00';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = flash ? '#ffffff' : '#ffcc44';
        ctx.beginPath();
        ctx.ellipse(0, -4, 4, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'bomber':
        ctx.fillStyle = flash ? '#ffffff' : '#664488';
        ctx.beginPath();
        ctx.moveTo(0, -e.height / 2);
        ctx.lineTo(-10, -e.height / 2 + 12);
        ctx.lineTo(-e.width / 2, -4);
        ctx.lineTo(-e.width / 2, e.height / 2 - 10);
        ctx.lineTo(-e.width / 2 + 8, e.height / 2);
        ctx.lineTo(e.width / 2 - 8, e.height / 2);
        ctx.lineTo(e.width / 2, e.height / 2 - 10);
        ctx.lineTo(e.width / 2, -4);
        ctx.lineTo(10, -e.height / 2 + 12);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = flash ? '#ffffff' : '#8866aa';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = flash ? '#ffffff' : '#553377';
        ctx.fillRect(-e.width / 2 - 6, -2, 12, 14);
        ctx.fillRect(e.width / 2 - 6, -2, 12, 14);
        ctx.fillStyle = flash ? '#ffffff' : '#aa88cc';
        ctx.beginPath();
        ctx.ellipse(0, -6, 6, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'elite':
        ctx.fillStyle = flash ? '#ffffff' : '#226644';
        ctx.beginPath();
        ctx.moveTo(0, -e.height / 2);
        ctx.lineTo(-8, -e.height / 2 + 8);
        ctx.lineTo(-e.width / 2 - 4, 0);
        ctx.lineTo(-e.width / 2, e.height / 2 - 8);
        ctx.lineTo(-6, e.height / 2);
        ctx.lineTo(0, e.height / 2 - 4);
        ctx.lineTo(6, e.height / 2);
        ctx.lineTo(e.width / 2, e.height / 2 - 8);
        ctx.lineTo(e.width / 2 + 4, 0);
        ctx.lineTo(8, -e.height / 2 + 8);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = flash ? '#ffffff' : '#44aa66';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = flash ? '#ffffff' : '#66dd88';
        ctx.beginPath();
        ctx.ellipse(0, -4, 5, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
    }
    ctx.restore();
  }, []);

  const drawBoss = useCallback((ctx: CanvasRenderingContext2D, b: Boss) => {
    ctx.save();
    ctx.translate(b.x, b.y);
    const flash = b.flashTimer > 0;
    const lvl = b.level;

    // Boss colors per level
    const colors = ['#8b0000', '#4a0066', '#004400', '#444400', '#220044'];
    const accentColors = ['#cc2222', '#8800aa', '#00aa00', '#aaaa00', '#6600aa'];
    const baseColor = flash ? '#ffffff' : colors[lvl - 1] || colors[0];
    const accentColor = flash ? '#ffffff' : accentColors[lvl - 1] || accentColors[0];

    // Main body
    ctx.fillStyle = baseColor;
    ctx.beginPath();
    ctx.moveTo(0, -b.height / 2);
    ctx.lineTo(-b.width / 4, -b.height / 2 + 15);
    ctx.lineTo(-b.width / 2, 0);
    ctx.lineTo(-b.width / 2 + 5, b.height / 2 - 10);
    ctx.lineTo(-b.width / 2 + 20, b.height / 2);
    ctx.lineTo(b.width / 2 - 20, b.height / 2);
    ctx.lineTo(b.width / 2 - 5, b.height / 2 - 10);
    ctx.lineTo(b.width / 2, 0);
    ctx.lineTo(b.width / 4, -b.height / 2 + 15);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Wings
    ctx.fillStyle = flash ? '#ffffff' : (colors[lvl - 1] || '#440000');
    ctx.beginPath();
    ctx.moveTo(-b.width / 2 + 5, -5);
    ctx.lineTo(-b.width / 2 - 15 - lvl * 3, 10);
    ctx.lineTo(-b.width / 2 - 10 - lvl * 2, 25);
    ctx.lineTo(-b.width / 2 + 5, 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(b.width / 2 - 5, -5);
    ctx.lineTo(b.width / 2 + 15 + lvl * 3, 10);
    ctx.lineTo(b.width / 2 + 10 + lvl * 2, 25);
    ctx.lineTo(b.width / 2 - 5, 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cockpit
    const cockpitGrad = ctx.createRadialGradient(0, -10, 3, 0, -10, 14 + lvl * 2);
    cockpitGrad.addColorStop(0, flash ? '#ffffff' : '#ff6666');
    cockpitGrad.addColorStop(1, flash ? '#ffffff' : '#440000');
    ctx.fillStyle = cockpitGrad;
    ctx.beginPath();
    ctx.ellipse(0, -10, 12 + lvl, 14 + lvl, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = flash ? '#ffffff' : '#ff4444';
    ctx.stroke();

    // Engine glows
    const numEngines = Math.min(lvl + 1, 4);
    for (let i = 0; i < numEngines; i++) {
      const ex = -((numEngines - 1) * 8) / 2 + i * 8;
      ctx.fillStyle = `rgba(255, ${80 + Math.random() * 80}, 0, 0.8)`;
      ctx.beginPath();
      ctx.ellipse(ex, b.height / 2 + 3, 5 + lvl, 4 + Math.random() * 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Health bar
    const barWidth = 140;
    const barHeight = 10;
    const barX = b.x - barWidth / 2;
    const barY = b.y - b.height / 2 - 22;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(barX - 2, barY - 2, barWidth + 4, barHeight + 4);
    ctx.fillStyle = '#333';
    ctx.fillRect(barX, barY, barWidth, barHeight);
    const hpRatio = b.hp / b.maxHp;
    const hpColor = hpRatio > 0.5 ? '#44ff44' : hpRatio > 0.25 ? '#ffaa00' : '#ff4444';
    ctx.fillStyle = hpColor;
    ctx.fillRect(barX, barY, barWidth * hpRatio, barHeight);
    ctx.strokeStyle = '#aaa';
    ctx.lineWidth = 1;
    ctx.strokeRect(barX, barY, barWidth, barHeight);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`BOSS LV.${lvl}`, b.x, barY - 4);
  }, []);

  const drawCloud = useCallback((ctx: CanvasRenderingContext2D, c: Cloud) => {
    ctx.save();
    ctx.globalAlpha = c.opacity;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, c.width * 0.4, c.height * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(c.x - c.width * 0.25, c.y + c.height * 0.1, c.width * 0.25, c.height * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(c.x + c.width * 0.25, c.y + c.height * 0.05, c.width * 0.3, c.height * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(c.x + c.width * 0.1, c.y - c.height * 0.15, c.width * 0.2, c.height * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }, []);

  const drawPowerup = useCallback((ctx: CanvasRenderingContext2D, p: Powerup) => {
    ctx.save();
    ctx.translate(p.x, p.y);
    p.timer++;
    const pulse = 1 + Math.sin(p.timer * 0.1) * 0.15;
    ctx.scale(pulse, pulse);

    const colors: Record<string, string[]> = {
      health: ['#44ff44', '#88ff88'],
      rapidfire: ['#4488ff', '#88bbff'],
      bomb: ['#ff8800', '#ffcc00'],
      life: ['#ff44aa', '#ff88cc']
    };
    const [main, light] = colors[p.type] || colors.health;

    ctx.fillStyle = main;
    ctx.shadowColor = main;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const icons: Record<string, string> = { health: '+', rapidfire: '⚡', bomb: '💣', life: '♥' };
    ctx.fillText(icons[p.type] || '?', 0, 1);

    ctx.restore();
  }, []);

  // ==================== GAME LOOP ====================
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const g = gameRef.current;

    resizeCanvas();
    initClouds();
    initStars();

    const handleResize = () => resizeCanvas();
    window.addEventListener('resize', handleResize);

    const handleKeyDown = (e: KeyboardEvent) => {
      g.keys[e.code] = true;
      if (e.code === 'KeyP' && (g.state === 'playing' || g.state === 'paused')) {
        togglePause();
      }
      if (e.code === 'KeyB' && g.state === 'playing') {
        useBomb();
      }
      if (e.code === 'Space') e.preventDefault();
    };
    const handleKeyUp = (e: KeyboardEvent) => { g.keys[e.code] = false; };

    const handleTouchStart = (e: TouchEvent) => {
      e.preventDefault();
      initAudio();
      g.touchActive = true;
      const touch = e.touches[0];
      const rect = canvas.getBoundingClientRect();
      g.touchX = touch.clientX - rect.left;
      g.touchY = touch.clientY - rect.top;
    };
    const handleTouchMove = (e: TouchEvent) => {
      e.preventDefault();
      const touch = e.touches[0];
      const rect = canvas.getBoundingClientRect();
      g.touchX = touch.clientX - rect.left;
      g.touchY = touch.clientY - rect.top;
    };
    const handleTouchEnd = (e: TouchEvent) => { e.preventDefault(); g.touchActive = false; };

    canvas.addEventListener('touchstart', handleTouchStart, { passive: false });
    canvas.addEventListener('touchmove', handleTouchMove, { passive: false });
    canvas.addEventListener('touchend', handleTouchEnd, { passive: false });
    canvas.addEventListener('touchcancel', handleTouchEnd, { passive: false });
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('keyup', handleKeyUp);

    function gameLoop() {
      g.frameCount++;
      const cw = canvas!.width;
      const ch = canvas!.height;

      if (g.state === 'playing' && g.player && !g.levelTransition) {
        // Player movement
        let dx = 0, dy = 0;
        if (g.touchActive) {
          const diffX = g.touchX - g.player.x;
          const diffY = g.touchY - g.player.y;
          const dist = Math.sqrt(diffX * diffX + diffY * diffY);
          if (dist > 3) {
            dx = (diffX / dist) * Math.min(g.player.speed + 2, dist * 0.15);
            dy = (diffY / dist) * Math.min(g.player.speed + 2, dist * 0.15);
          }
        } else {
          if (g.keys['ArrowLeft'] || g.keys['KeyA']) dx = -g.player.speed;
          if (g.keys['ArrowRight'] || g.keys['KeyD']) dx = g.player.speed;
          if (g.keys['ArrowUp'] || g.keys['KeyW']) dy = -g.player.speed;
          if (g.keys['ArrowDown'] || g.keys['KeyS']) dy = g.player.speed;
        }
        g.player.x += dx;
        g.player.y += dy;
        g.player.x = Math.max(g.player.width / 2 + 5, Math.min(cw - g.player.width / 2 - 5, g.player.x));
        g.player.y = Math.max(g.player.height / 2 + 60, Math.min(ch - g.player.height / 2 - 5, g.player.y));
        if (g.player.invincible > 0) g.player.invincible--;

        if (g.frameCount % 2 === 0) createEngineTrail(g.player.x, g.player.y + g.player.height / 2);

        // Shooting
        const shootInterval = g.rapidFireTimer > 0 ? 5 : 10;
        const shouldShoot = g.keys['Space'] || g.autoFire || g.touchActive;
        if (shouldShoot && g.frameCount - g.lastShot >= shootInterval) {
          g.playerBullets.push({ x: g.player.x - 8, y: g.player.y - g.player.height / 2, speed: 9 });
          g.playerBullets.push({ x: g.player.x + 8, y: g.player.y - g.player.height / 2, speed: 9 });
          if (g.rapidFireTimer > 0) {
            g.playerBullets.push({ x: g.player.x - 14, y: g.player.y - g.player.height / 2 + 5, speed: 8.5 });
            g.playerBullets.push({ x: g.player.x + 14, y: g.player.y - g.player.height / 2 + 5, speed: 8.5 });
          }
          g.lastShot = g.frameCount;
          playSound('shoot');
        }
        if (g.rapidFireTimer > 0) g.rapidFireTimer--;

        // Enemy spawning (not during boss fight)
        if (!g.bossActive) {
          g.enemySpawnTimer++;
          const ds = g.diffSettings;
          const baseRate = Math.max(20, 60 - g.currentLevel * 8);
          
          if (g.enemySpawnTimer >= baseRate) {
            g.enemySpawnTimer = 0;
            
            if (g.currentLevel === 1) {
              spawnEnemy('scout');
            } else if (g.currentLevel === 2) {
              spawnEnemy(Math.random() < 0.6 ? 'interceptor' : 'scout');
            } else if (g.currentLevel === 3) {
              const r = Math.random();
              if (r < 0.3) spawnEnemy('bomber');
              else if (r < 0.7) spawnEnemy('interceptor');
              else spawnEnemy('scout');
            } else if (g.currentLevel === 4) {
              const r = Math.random();
              if (r < 0.25) spawnEnemy('elite');
              else if (r < 0.5) spawnEnemy('bomber');
              else spawnEnemy('interceptor');
            } else if (g.currentLevel === 5) {
              const r = Math.random();
              if (r < 0.35) spawnEnemy('elite');
              else if (r < 0.6) spawnEnemy('bomber');
              else spawnEnemy('interceptor');
            }
          }
        }

        // Update enemies
        for (let i = g.enemies.length - 1; i >= 0; i--) {
          const e = g.enemies[i];
          if (e.pattern === 'wave') {
            e.y += e.speed;
            e.x = (e.startX || e.x) + Math.sin((e.y * 0.03) + (e.waveOffset || 0)) * (e.waveAmp || 40);
          } else {
            e.y += e.speed;
          }
          if (e.flashTimer > 0) e.flashTimer--;
          if (e.shootTimer !== undefined) {
            e.shootTimer--;
            if (e.shootTimer <= 0) {
              const ds = g.diffSettings;
              g.enemyBullets.push({ x: e.x, y: e.y + e.height / 2, vx: 0, vy: 4 * ds.enemySpeedMult });
              // Elite enemies shoot spread
              if (e.type === 'elite') {
                g.enemyBullets.push({ x: e.x - 10, y: e.y + e.height / 2, vx: -1, vy: 3.5 * ds.enemySpeedMult });
                g.enemyBullets.push({ x: e.x + 10, y: e.y + e.height / 2, vx: 1, vy: 3.5 * ds.enemySpeedMult });
              }
              const baseFireRate = e.type === 'bomber' ? 50 : e.type === 'elite' ? 35 : e.type === 'interceptor' ? 60 : 90;
              e.shootTimer = Math.floor((baseFireRate + Math.random() * 30) * ds.enemyFireRateMult);
            }
          }
          if (e.y > ch + 50) g.enemies.splice(i, 1);
        }

        // Update boss
        if (g.boss) {
          const b = g.boss;
          if (b.phase === 'entering') {
            b.y += 1.5;
            if (b.y >= b.targetY) b.phase = 'fighting';
          } else if (b.phase === 'fighting') {
            b.moveTimer++;
            const moveSpeed = 1.5 + b.level * 0.5;
            b.x += Math.sin(b.moveTimer * 0.02) * moveSpeed;
            b.y = b.targetY + Math.sin(b.moveTimer * 0.015) * (15 + b.level * 5);
            b.x = Math.max(b.width / 2 + 20, Math.min(cw - b.width / 2 - 20, b.x));
            b.shootTimer++;
            
            const shootRate = Math.max(10, 25 - b.level * 3);
            if (b.shootTimer >= shootRate) {
              b.shootTimer = 0;
              const ds = g.diffSettings;
              // More bullets at higher levels
              const numBullets = Math.min(3 + b.level, 9);
              const spread = 0.15 + b.level * 0.05;
              for (let i = 0; i < numBullets; i++) {
                const angle = -spread * (numBullets - 1) / 2 + i * spread;
                g.enemyBullets.push({
                  x: b.x, y: b.y + b.height / 2,
                  vx: Math.sin(angle) * 3 * ds.enemySpeedMult,
                  vy: Math.cos(angle) * (3 + b.level * 0.5) * ds.enemySpeedMult
                });
              }
              // Boss level 3+ shoots aimed bullets at player
              if (b.level >= 3 && g.player) {
                const aimAngle = Math.atan2(g.player.y - b.y, g.player.x - b.x);
                g.enemyBullets.push({
                  x: b.x, y: b.y + b.height / 2,
                  vx: Math.cos(aimAngle) * 4 * ds.enemySpeedMult,
                  vy: Math.sin(aimAngle) * 4 * ds.enemySpeedMult
                });
              }
            }
          }
          if (b.flashTimer > 0) b.flashTimer--;
        }

        // Update bullets
        for (let i = g.playerBullets.length - 1; i >= 0; i--) {
          g.playerBullets[i].y! -= g.playerBullets[i].speed || 8;
          if (g.playerBullets[i].y! < -20) g.playerBullets.splice(i, 1);
        }
        for (let i = g.enemyBullets.length - 1; i >= 0; i--) {
          const b = g.enemyBullets[i];
          b.x += b.vx || 0;
          b.y! += b.vy || 4;
          if (b.y! > ch + 20 || b.x < -20 || b.x > cw + 20) g.enemyBullets.splice(i, 1);
        }

        // Update particles
        for (let i = g.particles.length - 1; i >= 0; i--) {
          const p = g.particles[i];
          p.x += p.vx; p.y += p.vy;
          p.life--; p.vx *= 0.96; p.vy *= 0.96;
          if (p.life <= 0) g.particles.splice(i, 1);
        }

        // Update bomb effects
        for (let i = g.bombEffects.length - 1; i >= 0; i--) {
          const be = g.bombEffects[i];
          be.radius += (be.maxRadius - be.radius) * 0.1;
          be.life--;
          if (be.life <= 0) g.bombEffects.splice(i, 1);
        }

        // Update clouds
        g.clouds.forEach(c => {
          c.y += c.speed * (c.layer === 0 ? 0.5 : 1);
          if (c.y > ch + c.height) { c.y = -c.height; c.x = Math.random() * cw; }
        });
        g.stars.forEach(s => {
          s.y += s.speed;
          if (s.y > ch) { s.y = 0; s.x = Math.random() * cw; }
        });

        // Update powerups
        for (let i = g.powerups.length - 1; i >= 0; i--) {
          g.powerups[i].y += g.powerups[i].speed;
          if (g.powerups[i].y > ch + 30) g.powerups.splice(i, 1);
        }

        // Screen shake
        if (g.screenShake.intensity > 0) {
          g.screenShake.x = (Math.random() - 0.5) * g.screenShake.intensity;
          g.screenShake.y = (Math.random() - 0.5) * g.screenShake.intensity;
          g.screenShake.intensity *= 0.9;
          if (g.screenShake.intensity < 0.5) { g.screenShake.intensity = 0; g.screenShake.x = 0; g.screenShake.y = 0; }
        }

        // ---- COLLISIONS ----
        for (let i = g.playerBullets.length - 1; i >= 0; i--) {
          const b = g.playerBullets[i];
          if (!b) continue;

          if (g.boss && g.boss.phase === 'fighting') {
            if (Math.abs(b.x - g.boss.x) < g.boss.width / 2 && Math.abs(b.y - g.boss.y) < g.boss.height / 2) {
              g.boss.hp--;
              g.boss.flashTimer = 4;
              g.playerBullets.splice(i, 1);
              playSound('hit');
              createExplosion(b.x, b.y, 3, ['#ffaa00', '#ff6600']);
              if (g.boss.hp <= 0) {
                createExplosion(g.boss.x, g.boss.y, 60, ['#ff0000', '#ff6600', '#ffaa00', '#ffffff', '#ffff00']);
                playSound('explosion');
                g.screenShake.intensity = 20;
                const bossScore = 1000 * g.boss.level;
                g.score += Math.floor(bossScore * g.diffSettings.scoreMultiplier);
                g.bossDefeated = true;
                g.bossActive = false;
                const bossLevel = g.boss.level;
                g.boss = null;
                
                // Level complete or victory
                if (bossLevel >= 5) {
                  playSound('victory');
                  setTimeout(() => {
                    g.state = 'victory';
                    setFinalScore(g.score);
                    if (g.score > g.highScore) {
                      g.highScore = g.score;
                      localStorage.setItem('skyStrikerHighScore', String(g.highScore));
                      setIsNewHighScore(true);
                    } else {
                      setIsNewHighScore(false);
                    }
                    setGameState('victory');
                    stopMusic();
                  }, 1500);
                } else {
                  playSound('levelcomplete');
                  g.levelTransition = true;
                  g.levelTransitionTimer = 180;
                  setCompletedLevel(bossLevel);
                  setTimeout(() => {
                    // Advance to next level
                    g.currentLevel++;
                    g.bossSpawned = false;
                    g.bossDefeated = false;
                    g.enemiesKilledThisLevel = 0;
                    g.enemies = [];
                    g.enemyBullets = [];
                    g.levelTransition = false;
                    g.levelBanner = { text: `LEVEL ${g.currentLevel} - ${getLevelName(g.currentLevel)}`, timer: 150 };
                    playSound('levelup');
                    playLevelMusic(g.currentLevel);
                  }, 3000);
                }
              }
              continue;
            }
          }

          let hit = false;
          for (let j = g.enemies.length - 1; j >= 0; j--) {
            const e = g.enemies[j];
            if (Math.abs(b.x - e.x) < e.width / 2 + 4 && Math.abs(b.y - e.y) < e.height / 2 + 4) {
              e.hp--;
              e.flashTimer = 5;
              g.playerBullets.splice(i, 1);
              playSound('hit');
              createExplosion(b.x, b.y, 4, ['#ffaa00', '#ff6600']);
              if (e.hp <= 0) {
                createExplosion(e.x, e.y, 20, ['#ff4400', '#ff8800', '#ffcc00', '#ffffff']);
                playSound('explosion');
                g.score += Math.floor(e.points * g.diffSettings.scoreMultiplier);
                g.enemiesKilledThisLevel++;
                if (e.type !== 'scout' && Math.random() < 0.25) spawnPowerup(e.x, e.y);
                g.enemies.splice(j, 1);
              }
              hit = true;
              break;
            }
          }
          if (hit) continue;
        }

        // Enemy bullets vs player
        if (g.player && g.player.invincible <= 0) {
          for (let i = g.enemyBullets.length - 1; i >= 0; i--) {
            const b = g.enemyBullets[i];
            if (Math.abs(b.x - g.player.x) < g.player.width / 2 && Math.abs(b.y - g.player.y) < g.player.height / 2) {
              g.player.hp -= 15;
              g.player.invincible = 45;
              g.enemyBullets.splice(i, 1);
              g.screenShake.intensity = 6;
              playSound('damage');
              createExplosion(g.player.x, g.player.y, 8, ['#ff4444', '#ff8844']);
              if (g.player.hp <= 0) {
                playerDeath();
              }
            }
          }

          for (let i = g.enemies.length - 1; i >= 0; i--) {
            const e = g.enemies[i];
            if (g.player && Math.abs(e.x - g.player.x) < (e.width + g.player.width) / 2 - 4 &&
              Math.abs(e.y - g.player.y) < (e.height + g.player.height) / 2 - 4) {
              g.player.hp -= 25;
              g.player.invincible = 60;
              g.screenShake.intensity = 10;
              playSound('damage');
              createExplosion(g.player.x, g.player.y, 12, ['#ff4444', '#ff8844']);
              createExplosion(e.x, e.y, 15, ['#ff4400', '#ff8800', '#ffcc00']);
              g.score += Math.floor(e.points / 2);
              g.enemies.splice(i, 1);
              if (g.player.hp <= 0) {
                playerDeath();
              }
            }
          }

          if (g.boss && g.boss.phase === 'fighting' && g.player) {
            if (Math.abs(g.boss.x - g.player.x) < (g.boss.width + g.player.width) / 2 - 8 &&
              Math.abs(g.boss.y - g.player.y) < (g.boss.height + g.player.height) / 2 - 8) {
              g.player.hp -= 35;
              g.player.invincible = 60;
              g.screenShake.intensity = 12;
              playSound('damage');
              if (g.player.hp <= 0) {
                playerDeath();
              }
            }
          }
        }

        // Powerup collection
        if (g.player) {
          for (let i = g.powerups.length - 1; i >= 0; i--) {
            const p = g.powerups[i];
            if (Math.abs(p.x - g.player.x) < (p.width + g.player.width) / 2 &&
              Math.abs(p.y - g.player.y) < (p.height + g.player.height) / 2) {
              if (p.type === 'health') g.player.hp = Math.min(g.player.maxHp, g.player.hp + 25);
              else if (p.type === 'rapidfire') g.rapidFireTimer = 360;
              else if (p.type === 'bomb') g.player.bombs = Math.min(5, g.player.bombs + 1);
              else if (p.type === 'life') g.player.lives = Math.min(5, g.player.lives + 1);
              playSound('powerup');
              createExplosion(p.x, p.y, 10, ['#44ff44', '#88ff88', '#ffffff']);
              g.powerups.splice(i, 1);
            }
          }
        }

        // Check if boss should spawn (after enough enemies killed)
        if (!g.bossActive && !g.bossSpawned && g.enemiesKilledThisLevel >= g.enemiesNeededForBoss) {
          spawnBoss(g.currentLevel);
          g.levelBanner = { text: `⚠ BOSS LV.${g.currentLevel} APPROACHING ⚠`, timer: 150 };
        }

        if (g.levelBanner.timer > 0) g.levelBanner.timer--;
      } else if (g.state === 'gameover') {
        for (let i = g.particles.length - 1; i >= 0; i--) {
          const p = g.particles[i];
          p.x += p.vx; p.y += p.vy; p.life--; p.vx *= 0.96; p.vy *= 0.96;
          if (p.life <= 0) g.particles.splice(i, 1);
        }
        g.clouds.forEach(c => { c.y += c.speed * (c.layer === 0 ? 0.5 : 1); if (c.y > ch + c.height) { c.y = -c.height; c.x = Math.random() * cw; } });
        if (g.screenShake.intensity > 0) {
          g.screenShake.x = (Math.random() - 0.5) * g.screenShake.intensity;
          g.screenShake.y = (Math.random() - 0.5) * g.screenShake.intensity;
          g.screenShake.intensity *= 0.9;
          if (g.screenShake.intensity < 0.5) { g.screenShake.intensity = 0; g.screenShake.x = 0; g.screenShake.y = 0; }
        }
      } else {
        g.clouds.forEach(c => { c.y += c.speed * (c.layer === 0 ? 0.5 : 1); if (c.y > ch + c.height) { c.y = -c.height; c.x = Math.random() * cw; } });
        g.stars.forEach(s => { s.y += s.speed; if (s.y > ch) { s.y = 0; s.x = Math.random() * cw; } });
      }

      // ---- RENDER ----
      ctx!.save();
      ctx!.translate(g.screenShake.x, g.screenShake.y);

      // Background
      const skyGrad = ctx!.createLinearGradient(0, 0, 0, ch);
      const levelColors: Record<number, [string, string, string]> = {
        1: ['#0a0a3e', '#1a2a5e', '#2a4a7e'],
        2: ['#0a1a3e', '#1a3a5e', '#2a5a8e'],
        3: ['#1a0a2e', '#2a1a4e', '#3a2a6e'],
        4: ['#1a1a0e', '#2a2a1e', '#3a3a2e'],
        5: ['#1a0000', '#2a0a0a', '#3a1a1a'],
      };
      const colors = levelColors[g.currentLevel] || levelColors[1];
      skyGrad.addColorStop(0, colors[0]);
      skyGrad.addColorStop(0.5, colors[1]);
      skyGrad.addColorStop(1, colors[2]);
      ctx!.fillStyle = skyGrad;
      ctx!.fillRect(0, 0, cw, ch);

      g.stars.forEach(s => {
        ctx!.fillStyle = `rgba(255, 255, 255, ${s.brightness * (0.5 + Math.sin(g.frameCount * 0.02 + s.x) * 0.5)})`;
        ctx!.fillRect(s.x, s.y, s.size, s.size);
      });

      g.clouds.filter(c => c.layer === 0).forEach(c => drawCloud(ctx!, c));
      g.clouds.filter(c => c.layer === 1).forEach(c => drawCloud(ctx!, c));

      g.powerups.forEach(p => drawPowerup(ctx!, p));

      g.playerBullets.forEach(b => {
        ctx!.save();
        ctx!.translate(b.x, b.y);
        const grad = ctx!.createLinearGradient(0, -8, 0, 8);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.3, '#66ccff');
        grad.addColorStop(1, 'rgba(100, 200, 255, 0)');
        ctx!.fillStyle = grad;
        ctx!.fillRect(-2, -8, 4, 16);
        ctx!.fillStyle = '#ffffff';
        ctx!.fillRect(-1, -6, 2, 6);
        ctx!.restore();
      });

      g.enemyBullets.forEach(b => {
        ctx!.save();
        ctx!.translate(b.x, b.y);
        const grad = ctx!.createRadialGradient(0, 0, 1, 0, 0, 5);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.4, '#ff4444');
        grad.addColorStop(1, 'rgba(255, 50, 50, 0)');
        ctx!.fillStyle = grad;
        ctx!.beginPath();
        ctx!.arc(0, 0, 5, 0, Math.PI * 2);
        ctx!.fill();
        ctx!.restore();
      });

      g.enemies.forEach(e => drawEnemy(ctx!, e));
      if (g.boss) drawBoss(ctx!, g.boss);
      if (g.player && g.state !== 'gameover') drawPlayer(ctx!, g.player, g.frameCount);

      g.particles.forEach(p => {
        ctx!.save();
        ctx!.globalAlpha = p.life / p.maxLife;
        ctx!.fillStyle = p.color;
        ctx!.beginPath();
        ctx!.arc(p.x, p.y, p.size * (p.life / p.maxLife), 0, Math.PI * 2);
        ctx!.fill();
        ctx!.restore();
      });

      // Bomb effects
      g.bombEffects.forEach(be => {
        ctx!.save();
        ctx!.globalAlpha = be.life / 40;
        ctx!.strokeStyle = '#ffffff';
        ctx!.lineWidth = 3;
        ctx!.beginPath();
        ctx!.arc(be.x, be.y, be.radius, 0, Math.PI * 2);
        ctx!.stroke();
        ctx!.strokeStyle = '#ffff00';
        ctx!.lineWidth = 1;
        ctx!.beginPath();
        ctx!.arc(be.x, be.y, be.radius * 0.8, 0, Math.PI * 2);
        ctx!.stroke();
        ctx!.restore();
      });

      ctx!.restore();

      // HUD
      if ((g.state === 'playing' || g.state === 'paused') && g.player) {
        const padding = 10;
        const hudY = 8;

        // Health bar
        const hpBarWidth = Math.min(120, cw * 0.2);
        const hpBarHeight = 12;
        const hpX = padding;
        const hpY = hudY;
        ctx!.fillStyle = 'rgba(0,0,0,0.6)';
        ctx!.fillRect(hpX - 2, hpY - 2, hpBarWidth + 4, hpBarHeight + 4);
        ctx!.fillStyle = '#333';
        ctx!.fillRect(hpX, hpY, hpBarWidth, hpBarHeight);
        const hpRatio = g.player.hp / g.player.maxHp;
        const hpColor = hpRatio > 0.5 ? '#44ff44' : hpRatio > 0.25 ? '#ffaa00' : '#ff4444';
        ctx!.fillStyle = hpColor;
        ctx!.fillRect(hpX, hpY, hpBarWidth * hpRatio, hpBarHeight);
        ctx!.strokeStyle = '#666';
        ctx!.lineWidth = 1;
        ctx!.strokeRect(hpX, hpY, hpBarWidth, hpBarHeight);
        ctx!.fillStyle = '#fff';
        ctx!.font = 'bold 9px monospace';
        ctx!.textAlign = 'left';
        ctx!.fillText(`HP ${g.player.hp}`, hpX + 3, hpY + 10);

        // Lives (hearts)
        ctx!.fillStyle = '#ff4466';
        ctx!.font = '14px sans-serif';
        ctx!.textAlign = 'left';
        let livesX = hpX + hpBarWidth + 10;
        for (let i = 0; i < g.player.lives; i++) {
          ctx!.fillText('♥', livesX + i * 16, hpY + 11);
        }

        // Bombs
        ctx!.fillStyle = '#ff8800';
        ctx!.font = '14px sans-serif';
        let bombsX = livesX + g.player.lives * 16 + 8;
        for (let i = 0; i < g.player.bombs; i++) {
          ctx!.fillText('💣', bombsX + i * 18, hpY + 12);
        }

        // Level
        ctx!.fillStyle = '#64b4ff';
        ctx!.font = 'bold 13px monospace';
        ctx!.textAlign = 'center';
        ctx!.fillText(`LVL ${g.currentLevel}`, cw / 2, hudY + 11);

        // Score
        ctx!.fillStyle = '#ffd700';
        ctx!.font = 'bold 13px monospace';
        ctx!.textAlign = 'right';
        ctx!.fillText(`${g.score}`, cw - padding, hudY + 11);

        // High score
        ctx!.fillStyle = '#aaa';
        ctx!.font = '10px monospace';
        ctx!.fillText(`HI:${g.highScore}`, cw - padding, hudY + 24);

        // Difficulty
        ctx!.fillStyle = '#888';
        ctx!.font = '9px monospace';
        ctx!.textAlign = 'left';
        ctx!.fillText(g.diffSettings.name, padding, hudY + 26);

        // Rapid fire indicator
        if (g.rapidFireTimer > 0) {
          ctx!.fillStyle = '#4488ff';
          ctx!.font = 'bold 10px monospace';
          ctx!.textAlign = 'left';
          ctx!.fillText(`⚡RAPID ${Math.ceil(g.rapidFireTimer / 60)}s`, padding, hudY + 40);
        }

        // Level banner
        if (g.levelBanner.timer > 0) {
          const alpha = g.levelBanner.timer > 30 ? 1 : g.levelBanner.timer / 30;
          ctx!.save();
          ctx!.globalAlpha = alpha;
          ctx!.fillStyle = 'rgba(0, 0, 0, 0.75)';
          const bannerH = 44;
          ctx!.fillRect(0, ch / 2 - bannerH / 2, cw, bannerH);
          ctx!.fillStyle = '#ffd700';
          ctx!.font = 'bold 16px monospace';
          ctx!.textAlign = 'center';
          ctx!.fillText(g.levelBanner.text, cw / 2, ch / 2 + 5);
          ctx!.restore();
        }

        // Level transition banner
        if (g.levelTransition) {
          ctx!.save();
          ctx!.fillStyle = 'rgba(0, 0, 0, 0.8)';
          ctx!.fillRect(0, ch / 2 - 50, cw, 100);
          ctx!.fillStyle = '#44ff44';
          ctx!.font = 'bold 22px monospace';
          ctx!.textAlign = 'center';
          ctx!.fillText(`LEVEL ${completedLevel} COMPLETE!`, cw / 2, ch / 2);
          ctx!.fillStyle = '#ffd700';
          ctx!.font = '14px monospace';
          ctx!.fillText(`Preparing Level ${g.currentLevel + 1}...`, cw / 2, ch / 2 + 25);
          ctx!.restore();
        }
      }

      g.animFrameId = requestAnimationFrame(gameLoop);
    }

    function playerDeath() {
      if (!g.player) return;
      g.player.lives--;
      createExplosion(g.player.x, g.player.y, 30, ['#ff0000', '#ff6600', '#ffaa00', '#ffffff']);
      playSound('explosion');
      g.screenShake.intensity = 15;

      if (g.player.lives <= 0) {
        g.state = 'gameover';
        setTimeout(() => {
          setFinalScore(g.score);
          if (g.score > g.highScore) {
            g.highScore = g.score;
            localStorage.setItem('skyStrikerHighScore', String(g.highScore));
            setIsNewHighScore(true);
          } else {
            setIsNewHighScore(false);
          }
          setGameState('gameover');
          stopMusic();
        }, 1200);
      } else {
        // Respawn
        g.player.hp = g.player.maxHp;
        g.player.invincible = 120;
        g.player.x = cw / 2;
        g.player.y = ch - 80;
        g.enemyBullets = [];
      }
    }

    g.animFrameId = requestAnimationFrame(gameLoop);

    return () => {
      cancelAnimationFrame(g.animFrameId);
      window.removeEventListener('resize', handleResize);
      canvas.removeEventListener('touchstart', handleTouchStart);
      canvas.removeEventListener('touchmove', handleTouchMove);
      canvas.removeEventListener('touchend', handleTouchEnd);
      canvas.removeEventListener('touchcancel', handleTouchEnd);
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('keyup', handleKeyUp);
      stopMusic();
    };
  }, [resizeCanvas, initClouds, initStars, createExplosion, createEngineTrail, spawnEnemy, spawnPowerup, spawnBoss, useBomb, drawPlayer, drawEnemy, drawBoss, drawCloud, drawPowerup, togglePause, completedLevel]);

  useEffect(() => {
    gameRef.current.autoFire = autoFire;
  }, [autoFire]);

  function getLevelName(level: number): string {
    const names: Record<number, string> = {
      1: 'SCOUT PATROL',
      2: 'INTERCEPTOR SQUADRON',
      3: 'BOMBER FORMATION',
      4: 'ELITE GUARD',
      5: 'FINAL ASSAULT'
    };
    return names[level] || 'UNKNOWN';
  }

  const handleStart = (diff: string) => { initAudio(); startGame(diff); };
  const handleRestart = () => { initAudio(); startGame(gameRef.current.difficulty); };
  const handleToggleAutoFire = () => setAutoFire(prev => !prev);

  return (
    <div className="game-container">
      <canvas ref={canvasRef} />
      <button
        className="pause-btn"
        style={{ display: gameState === 'playing' || gameState === 'paused' ? 'block' : 'none' }}
        onClick={togglePause}
      >
        ⏸ PAUSE
      </button>
      <button
        className={`autofire-btn ${autoFire ? 'active' : ''}`}
        style={{ display: gameState === 'playing' || gameState === 'paused' ? 'block' : 'none' }}
        onClick={handleToggleAutoFire}
      >
        AUTO: {autoFire ? 'ON' : 'OFF'}
      </button>
      <button
        className="bomb-btn"
        style={{ display: gameState === 'playing' ? 'block' : 'none' }}
        onClick={() => useBomb()}
      >
        💣 BOMB (B)
      </button>
      <div className="ui-overlay">
        {/* Start Screen */}
        <div className={`screen ${gameState === 'start' ? 'active' : ''}`}>
          <h1>✈ SKY STRIKER</h1>
          <p>Pilot your fighter through 5 levels of enemy territory!</p>
          <p>Defeat bosses, collect power-ups, use bombs wisely!</p>
          <div className="difficulty-select">
            <p style={{ color: '#ffd700', fontWeight: 'bold', marginBottom: '8px' }}>SELECT DIFFICULTY:</p>
            <button className="btn btn-easy" onClick={() => handleStart('easy')}>🟢 EASY</button>
            <button className="btn btn-primary" onClick={() => handleStart('medium')}>🟡 MEDIUM</button>
            <button className="btn btn-hard" onClick={() => handleStart('hard')}>🔴 HARD</button>
          </div>
          <div className="controls-info">
            <p><strong>Desktop:</strong> WASD/Arrows • Space to shoot • B for bomb • P to pause</p>
            <p><strong>Mobile:</strong> Touch & drag • 💣 button for bomb</p>
          </div>
        </div>

        {/* Pause Screen */}
        <div className={`screen ${gameState === 'paused' ? 'active' : ''}`}>
          <h2>⏸ PAUSED</h2>
          <p>Press P or click Resume to continue</p>
          <button className="btn btn-primary" onClick={togglePause}>RESUME</button>
        </div>

        {/* Game Over Screen */}
        <div className={`screen ${gameState === 'gameover' ? 'active' : ''}`}>
          <h2>💥 MISSION FAILED</h2>
          <p className="score-display">Score: {finalScore}</p>
          <p>{isNewHighScore ? '🏆 NEW HIGH SCORE!' : `High Score: ${gameRef.current.highScore}`}</p>
          <button className="btn btn-primary" onClick={handleRestart}>RESTART</button>
          <button className="btn btn-secondary" onClick={() => setGameState('start')}>MAIN MENU</button>
        </div>

        {/* Victory Screen */}
        <div className={`screen ${gameState === 'victory' ? 'active' : ''}`}>
          <h1>🏆 VICTORY!</h1>
          <p>You defeated all 5 Bosses!</p>
          <p className="score-display">Score: {finalScore}</p>
          <p>{isNewHighScore ? '🏆 NEW HIGH SCORE!' : `High Score: ${gameRef.current.highScore}`}</p>
          <button className="btn btn-secondary" onClick={handleRestart}>PLAY AGAIN</button>
          <button className="btn btn-primary" onClick={() => setGameState('start')}>MAIN MENU</button>
        </div>
      </div>
    </div>
  );
}
