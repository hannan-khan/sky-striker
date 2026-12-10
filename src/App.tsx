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
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        osc.start(now);
        osc.stop(now + 0.08);
        break;
      case 'explosion':
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(200, now);
        osc.frequency.exponentialRampToValueAtTime(30, now + 0.3);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        osc.start(now);
        osc.stop(now + 0.3);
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
    }
  } catch (e) { /* ignore audio errors */ }
}

// ==================== APP COMPONENT ====================
export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameState, setGameState] = useState<string>('start');
  const [autoFire, setAutoFire] = useState(false);
  const [finalScore, setFinalScore] = useState(0);
  const [isNewHighScore, setIsNewHighScore] = useState(false);

  // Game state refs (mutable game data)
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
    boss: null as Boss | null,
    keys: {} as Record<string, boolean>,
    touchActive: false,
    touchX: 0,
    touchY: 0,
    lastShot: 0,
    enemySpawnTimer: 0,
    frameCount: 0,
    animFrameId: 0,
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
    for (let i = 0; i < 8; i++) {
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
    for (let i = 0; i < 40; i++) {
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
      const speed = 1 + Math.random() * 4;
      g.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 30 + Math.random() * 20,
        maxLife: 30 + Math.random() * 20,
        size: 2 + Math.random() * 4,
        color: colors[Math.floor(Math.random() * colors.length)]
      });
    }
  }, []);

  const createEngineTrail = useCallback((x: number, y: number) => {
    const g = gameRef.current;
    g.particles.push({
      x: x + (Math.random() - 0.5) * 4,
      y,
      vx: (Math.random() - 0.5) * 0.5,
      vy: 1 + Math.random() * 2,
      life: 10 + Math.random() * 10,
      maxLife: 15,
      size: 2 + Math.random() * 2,
      color: Math.random() < 0.5 ? '#ff8800' : '#ffcc00'
    });
  }, []);

  const spawnEnemy = useCallback((type: string) => {
    const g = gameRef.current;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const x = 40 + Math.random() * (canvas.width - 80);
    const enemy: Enemy = { x, y: -40, type, flashTimer: 0, width: 0, height: 0, hp: 0, speed: 0, points: 0, pattern: 'straight' };

    switch (type) {
      case 'scout':
        enemy.width = 28; enemy.height = 32; enemy.hp = 1;
        enemy.speed = 2 + Math.random(); enemy.points = 50; enemy.pattern = 'straight';
        break;
      case 'interceptor':
        enemy.width = 30; enemy.height = 36; enemy.hp = 2;
        enemy.speed = 2.5 + Math.random() * 1.5; enemy.points = 100;
        enemy.pattern = 'wave'; enemy.shootTimer = 60 + Math.random() * 60;
        enemy.waveOffset = Math.random() * Math.PI * 2;
        enemy.waveAmp = 40 + Math.random() * 30; enemy.startX = x;
        break;
      case 'bomber':
        enemy.width = 40; enemy.height = 48; enemy.hp = 3; enemy.maxHp = 3;
        enemy.speed = 1.5 + Math.random(); enemy.points = 200;
        enemy.pattern = 'straight'; enemy.shootTimer = 90 + Math.random() * 40;
        break;
    }
    g.enemies.push(enemy);
  }, []);

  const spawnPowerup = useCallback((x: number, y: number) => {
    const g = gameRef.current;
    const type = Math.random() < 0.5 ? 'health' : 'rapidfire';
    g.powerups.push({ x, y, type, width: 20, height: 20, speed: 2, timer: 0 });
  }, []);

  const spawnBoss = useCallback(() => {
    const g = gameRef.current;
    const canvas = canvasRef.current;
    if (!canvas) return;
    g.boss = {
      x: canvas.width / 2, y: -80,
      width: 90, height: 70,
      hp: 50, maxHp: 50, speed: 1,
      phase: 'entering', moveTimer: 0, shootTimer: 0, flashTimer: 0,
      targetX: canvas.width / 2, targetY: 100
    };
    g.bossSpawned = true;
    playSound('boss');
  }, []);

  const startGame = useCallback(() => {
    initAudio();
    const g = gameRef.current;
    const canvas = canvasRef.current;
    if (!canvas) return;

    g.state = 'playing';
    g.score = 0;
    g.currentLevel = 1;
    g.rapidFireTimer = 0;
    g.bossSpawned = false;
    g.bossDefeated = false;
    g.boss = null;
    g.player = {
      x: canvas.width / 2, y: canvas.height - 80,
      width: 36, height: 44, speed: 5, hp: 100, maxHp: 100, invincible: 0
    };
    g.playerBullets = [];
    g.enemyBullets = [];
    g.enemies = [];
    g.particles = [];
    g.powerups = [];
    g.levelBanner = { text: 'LEVEL 1 - SCOUT PATROL', timer: 150 };
    g.screenShake = { x: 0, y: 0, intensity: 0 };
    g.enemySpawnTimer = 0;
    g.lastShot = 0;

    initClouds();
    initStars();
    setGameState('playing');
    playSound('levelup');
  }, [initClouds, initStars]);

  const togglePause = useCallback(() => {
    const g = gameRef.current;
    if (g.state === 'playing') {
      g.state = 'paused';
      setGameState('paused');
    } else if (g.state === 'paused') {
      g.state = 'playing';
      setGameState('playing');
    }
  }, []);

  // ==================== DRAWING FUNCTIONS ====================
  const drawPlayer = useCallback((ctx: CanvasRenderingContext2D, p: Player, frameCount: number) => {
    if (p.invincible > 0 && Math.floor(p.invincible / 4) % 2 === 0) return;
    ctx.save();
    ctx.translate(p.x, p.y);

    // Engine exhaust
    const exLen = 10 + Math.random() * 8;
    const grad = ctx.createLinearGradient(0, p.height / 2, 0, p.height / 2 + exLen);
    grad.addColorStop(0, 'rgba(255, 200, 50, 0.9)');
    grad.addColorStop(0.5, 'rgba(255, 100, 20, 0.6)');
    grad.addColorStop(1, 'rgba(255, 50, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-6, p.height / 2 - 2);
    ctx.lineTo(6, p.height / 2 - 2);
    ctx.lineTo(2, p.height / 2 + exLen);
    ctx.lineTo(-2, p.height / 2 + exLen);
    ctx.closePath();
    ctx.fill();

    // Body
    ctx.fillStyle = '#3a7bd5';
    ctx.beginPath();
    ctx.moveTo(0, -p.height / 2);
    ctx.lineTo(-8, -p.height / 2 + 14);
    ctx.lineTo(-10, p.height / 2 - 8);
    ctx.lineTo(-6, p.height / 2);
    ctx.lineTo(6, p.height / 2);
    ctx.lineTo(10, p.height / 2 - 8);
    ctx.lineTo(8, -p.height / 2 + 14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5a9bf5';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Wings
    ctx.fillStyle = '#2a5fa5';
    ctx.beginPath();
    ctx.moveTo(-8, 2);
    ctx.lineTo(-p.width / 2, 12);
    ctx.lineTo(-p.width / 2 + 4, 16);
    ctx.lineTo(-8, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(8, 2);
    ctx.lineTo(p.width / 2, 12);
    ctx.lineTo(p.width / 2 - 4, 16);
    ctx.lineTo(8, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cockpit
    const cockpitGrad = ctx.createRadialGradient(0, -8, 2, 0, -8, 8);
    cockpitGrad.addColorStop(0, '#a0e0ff');
    cockpitGrad.addColorStop(1, '#4090c0');
    ctx.fillStyle = cockpitGrad;
    ctx.beginPath();
    ctx.ellipse(0, -8, 5, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tail fins
    ctx.fillStyle = '#2a5fa5';
    ctx.beginPath();
    ctx.moveTo(-4, p.height / 2 - 4);
    ctx.lineTo(-12, p.height / 2 + 2);
    ctx.lineTo(-4, p.height / 2);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(4, p.height / 2 - 4);
    ctx.lineTo(12, p.height / 2 + 2);
    ctx.lineTo(4, p.height / 2);
    ctx.closePath();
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
    }
    ctx.restore();
  }, []);

  const drawBoss = useCallback((ctx: CanvasRenderingContext2D, b: Boss) => {
    ctx.save();
    ctx.translate(b.x, b.y);
    const flash = b.flashTimer > 0;

    ctx.fillStyle = flash ? '#ffffff' : '#8b0000';
    ctx.beginPath();
    ctx.moveTo(0, -b.height / 2);
    ctx.lineTo(-20, -b.height / 2 + 15);
    ctx.lineTo(-b.width / 2, 0);
    ctx.lineTo(-b.width / 2 + 5, b.height / 2 - 10);
    ctx.lineTo(-b.width / 2 + 20, b.height / 2);
    ctx.lineTo(b.width / 2 - 20, b.height / 2);
    ctx.lineTo(b.width / 2 - 5, b.height / 2 - 10);
    ctx.lineTo(b.width / 2, 0);
    ctx.lineTo(20, -b.height / 2 + 15);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = flash ? '#ffffff' : '#cc2222';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Wings
    ctx.fillStyle = flash ? '#ffffff' : '#660000';
    ctx.beginPath();
    ctx.moveTo(-b.width / 2 + 5, -5);
    ctx.lineTo(-b.width / 2 - 15, 10);
    ctx.lineTo(-b.width / 2 - 10, 25);
    ctx.lineTo(-b.width / 2 + 5, 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(b.width / 2 - 5, -5);
    ctx.lineTo(b.width / 2 + 15, 10);
    ctx.lineTo(b.width / 2 + 10, 25);
    ctx.lineTo(b.width / 2 - 5, 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cockpit
    const cockpitGrad = ctx.createRadialGradient(0, -10, 3, 0, -10, 14);
    cockpitGrad.addColorStop(0, flash ? '#ffffff' : '#ff6666');
    cockpitGrad.addColorStop(1, flash ? '#ffffff' : '#440000');
    ctx.fillStyle = cockpitGrad;
    ctx.beginPath();
    ctx.ellipse(0, -10, 12, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = flash ? '#ffffff' : '#ff4444';
    ctx.stroke();

    // Engine glows
    ctx.fillStyle = `rgba(255, ${100 + Math.random() * 50}, 0, 0.7)`;
    ctx.beginPath();
    ctx.ellipse(-15, b.height / 2 + 3, 6, 4 + Math.random() * 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(15, b.height / 2 + 3, 6, 4 + Math.random() * 3, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Health bar
    const barWidth = 120;
    const barHeight = 8;
    const barX = b.x - barWidth / 2;
    const barY = b.y - b.height / 2 - 20;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(barX - 2, barY - 2, barWidth + 4, barHeight + 4);
    ctx.fillStyle = '#333';
    ctx.fillRect(barX, barY, barWidth, barHeight);
    const hpRatio = b.hp / b.maxHp;
    const hpColor = hpRatio > 0.5 ? '#44ff44' : hpRatio > 0.25 ? '#ffaa00' : '#ff4444';
    ctx.fillStyle = hpColor;
    ctx.fillRect(barX, barY, barWidth * hpRatio, barHeight);
    ctx.strokeStyle = '#888';
    ctx.lineWidth = 1;
    ctx.strokeRect(barX, barY, barWidth, barHeight);
    ctx.fillStyle = '#fff';
    ctx.font = '10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('BOSS', b.x, barY - 4);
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

    if (p.type === 'health') {
      ctx.fillStyle = '#44ff44';
      ctx.shadowColor = '#44ff44';
      ctx.shadowBlur = 10;
      ctx.fillRect(-3, -10, 6, 20);
      ctx.fillRect(-10, -3, 20, 6);
      ctx.strokeStyle = '#88ff88';
      ctx.lineWidth = 1;
      ctx.strokeRect(-3, -10, 6, 20);
      ctx.strokeRect(-10, -3, 20, 6);
    } else {
      ctx.fillStyle = '#4488ff';
      ctx.shadowColor = '#4488ff';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(-2, -10);
      ctx.lineTo(4, -2);
      ctx.lineTo(0, -2);
      ctx.lineTo(4, 10);
      ctx.lineTo(-2, 2);
      ctx.lineTo(2, 2);
      ctx.lineTo(-4, -10);
      ctx.closePath();
      ctx.fill();
    }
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

    // Input handlers
    const handleKeyDown = (e: KeyboardEvent) => {
      g.keys[e.code] = true;
      if (e.code === 'KeyP' && (g.state === 'playing' || g.state === 'paused')) {
        togglePause();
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

    // Game loop
    function gameLoop() {
      g.frameCount++;
      const cw = canvas!.width;
      const ch = canvas!.height;

      // ---- UPDATE ----
      if (g.state === 'playing' && g.player) {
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
        g.player.y = Math.max(g.player.height / 2 + 50, Math.min(ch - g.player.height / 2 - 5, g.player.y));
        if (g.player.invincible > 0) g.player.invincible--;

        // Engine trail
        if (g.frameCount % 2 === 0) createEngineTrail(g.player.x, g.player.y + g.player.height / 2);

        // Shooting
        const shootInterval = g.rapidFireTimer > 0 ? 6 : 12;
        const shouldShoot = g.keys['Space'] || g.autoFire || g.touchActive;
        if (shouldShoot && g.frameCount - g.lastShot >= shootInterval) {
          g.playerBullets.push({ x: g.player.x - 6, y: g.player.y - g.player.height / 2, speed: 8 });
          g.playerBullets.push({ x: g.player.x + 6, y: g.player.y - g.player.height / 2, speed: 8 });
          g.lastShot = g.frameCount;
          playSound('shoot');
        }
        if (g.rapidFireTimer > 0) g.rapidFireTimer--;

        // Enemy spawning
        g.enemySpawnTimer++;
        if (!g.bossSpawned) {
          if (g.currentLevel === 1 && g.enemySpawnTimer % 60 === 0) spawnEnemy('scout');
          else if (g.currentLevel === 2) {
            if (g.enemySpawnTimer % 45 === 0) spawnEnemy('interceptor');
            if (g.enemySpawnTimer % 90 === 0) spawnEnemy('scout');
          } else if (g.currentLevel === 3) {
            if (g.enemySpawnTimer % 50 === 0) spawnEnemy('interceptor');
            if (g.enemySpawnTimer % 80 === 0) spawnEnemy('bomber');
            if (g.enemySpawnTimer % 120 === 0) spawnEnemy('scout');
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
              g.enemyBullets.push({ x: e.x, y: e.y + e.height / 2, vx: 0, vy: 4 });
              e.shootTimer = e.type === 'bomber' ? 60 + Math.random() * 30 : 80 + Math.random() * 40;
            }
          }
          if (e.y > ch + 50) g.enemies.splice(i, 1);
        }

        // Update boss
        if (g.boss) {
          if (g.boss.phase === 'entering') {
            g.boss.y += 1.5;
            if (g.boss.y >= g.boss.targetY) g.boss.phase = 'fighting';
          } else if (g.boss.phase === 'fighting') {
            g.boss.moveTimer++;
            g.boss.x += Math.sin(g.boss.moveTimer * 0.02) * 2;
            g.boss.y = g.boss.targetY + Math.sin(g.boss.moveTimer * 0.015) * 20;
            g.boss.x = Math.max(g.boss.width / 2 + 20, Math.min(cw - g.boss.width / 2 - 20, g.boss.x));
            g.boss.shootTimer++;
            if (g.boss.shootTimer >= 20) {
              g.boss.shootTimer = 0;
              const angles = [-0.3, -0.15, 0, 0.15, 0.3];
              angles.forEach(a => {
                g.enemyBullets.push({ x: g.boss!.x, y: g.boss!.y + g.boss!.height / 2, vx: Math.sin(a) * 3, vy: Math.cos(a) * 3.5 });
              });
            }
          }
          if (g.boss.flashTimer > 0) g.boss.flashTimer--;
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
        // Player bullets vs enemies/boss
        for (let i = g.playerBullets.length - 1; i >= 0; i--) {
          const b = g.playerBullets[i];
          if (!b) continue;

          // Check boss
          if (g.boss && g.boss.phase === 'fighting') {
            if (Math.abs(b.x - g.boss.x) < g.boss.width / 2 && Math.abs(b.y - g.boss.y) < g.boss.height / 2) {
              g.boss.hp--;
              g.boss.flashTimer = 5;
              g.playerBullets.splice(i, 1);
              playSound('hit');
              createExplosion(b.x, b.y, 3, ['#ffaa00', '#ff6600']);
              if (g.boss.hp <= 0) {
                createExplosion(g.boss.x, g.boss.y, 60, ['#ff0000', '#ff6600', '#ffaa00', '#ffffff', '#ffff00']);
                playSound('explosion');
                playSound('victory');
                g.screenShake.intensity = 15;
                g.score += 1000;
                g.boss = null;
                g.bossDefeated = true;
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
                }, 1500);
              }
              continue;
            }
          }

          // Check enemies
          let hit = false;
          for (let j = g.enemies.length - 1; j >= 0; j--) {
            const e = g.enemies[j];
            if (Math.abs(b.x - e.x) < e.width / 2 + 4 && Math.abs(b.y - e.y) < e.height / 2 + 4) {
              e.hp--;
              e.flashTimer = 6;
              g.playerBullets.splice(i, 1);
              playSound('hit');
              createExplosion(b.x, b.y, 4, ['#ffaa00', '#ff6600']);
              if (e.hp <= 0) {
                createExplosion(e.x, e.y, 20, ['#ff4400', '#ff8800', '#ffcc00', '#ffffff']);
                playSound('explosion');
                g.score += e.points;
                if (e.type !== 'scout' && Math.random() < 0.3) spawnPowerup(e.x, e.y);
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
              g.player.hp -= 10;
              g.player.invincible = 45;
              g.enemyBullets.splice(i, 1);
              g.screenShake.intensity = 6;
              playSound('damage');
              createExplosion(g.player.x, g.player.y, 8, ['#ff4444', '#ff8844']);
              if (g.player.hp <= 0) { g.player.hp = 0; triggerGameOver(); }
            }
          }

          // Enemy collision with player
          for (let i = g.enemies.length - 1; i >= 0; i--) {
            const e = g.enemies[i];
            if (g.player && Math.abs(e.x - g.player.x) < (e.width + g.player.width) / 2 - 4 &&
              Math.abs(e.y - g.player.y) < (e.height + g.player.height) / 2 - 4) {
              g.player.hp -= 20;
              g.player.invincible = 60;
              g.screenShake.intensity = 10;
              playSound('damage');
              createExplosion(g.player.x, g.player.y, 12, ['#ff4444', '#ff8844']);
              createExplosion(e.x, e.y, 15, ['#ff4400', '#ff8800', '#ffcc00']);
              g.score += Math.floor(e.points / 2);
              g.enemies.splice(i, 1);
              if (g.player.hp <= 0) { g.player.hp = 0; triggerGameOver(); }
            }
          }

          // Boss collision with player
          if (g.boss && g.boss.phase === 'fighting' && g.player) {
            if (Math.abs(g.boss.x - g.player.x) < (g.boss.width + g.player.width) / 2 - 8 &&
              Math.abs(g.boss.y - g.player.y) < (g.boss.height + g.player.height) / 2 - 8) {
              g.player.hp -= 30;
              g.player.invincible = 60;
              g.screenShake.intensity = 12;
              playSound('damage');
              if (g.player.hp <= 0) { g.player.hp = 0; triggerGameOver(); }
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
              else g.rapidFireTimer = 300;
              playSound('powerup');
              createExplosion(p.x, p.y, 10, p.type === 'health' ? ['#44ff44', '#88ff88'] : ['#4488ff', '#88bbff']);
              g.powerups.splice(i, 1);
            }
          }
        }

        // Level progression
        let newLevel = 1;
        if (g.score >= 2500) newLevel = 3;
        else if (g.score >= 1000) newLevel = 2;
        if (newLevel !== g.currentLevel) {
          g.currentLevel = newLevel;
          playSound('levelup');
          let bannerText = '';
          if (newLevel === 2) bannerText = 'LEVEL 2 - INCOMING INTERCEPTORS';
          else if (newLevel === 3) bannerText = 'LEVEL 3 - ARMORED BOMBERS INBOUND';
          g.levelBanner = { text: bannerText, timer: 180 };
        }
        if (g.score >= 4000 && !g.bossSpawned && !g.bossDefeated) {
          spawnBoss();
          g.levelBanner = { text: '⚠ WARNING: BOSS AIRCRAFT APPROACHING ⚠', timer: 180 };
        }
        if (g.levelBanner.timer > 0) g.levelBanner.timer--;
      } else if (g.state === 'gameover') {
        // Still update particles and clouds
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
        // Menu screens - animate background
        g.clouds.forEach(c => { c.y += c.speed * (c.layer === 0 ? 0.5 : 1); if (c.y > ch + c.height) { c.y = -c.height; c.x = Math.random() * cw; } });
        g.stars.forEach(s => { s.y += s.speed; if (s.y > ch) { s.y = 0; s.x = Math.random() * cw; } });
      }

      // ---- RENDER ----
      ctx!.save();
      ctx!.translate(g.screenShake.x, g.screenShake.y);

      // Background
      const skyGrad = ctx!.createLinearGradient(0, 0, 0, ch);
      skyGrad.addColorStop(0, '#0a0a3e');
      skyGrad.addColorStop(0.5, '#1a2a5e');
      skyGrad.addColorStop(1, '#2a4a7e');
      ctx!.fillStyle = skyGrad;
      ctx!.fillRect(0, 0, cw, ch);

      // Stars
      g.stars.forEach(s => {
        ctx!.fillStyle = `rgba(255, 255, 255, ${s.brightness * (0.5 + Math.sin(g.frameCount * 0.02 + s.x) * 0.5)})`;
        ctx!.fillRect(s.x, s.y, s.size, s.size);
      });

      // Clouds
      g.clouds.filter(c => c.layer === 0).forEach(c => drawCloud(ctx!, c));
      g.clouds.filter(c => c.layer === 1).forEach(c => drawCloud(ctx!, c));

      // Powerups
      g.powerups.forEach(p => drawPowerup(ctx!, p));

      // Player bullets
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

      // Enemy bullets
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

      // Enemies
      g.enemies.forEach(e => drawEnemy(ctx!, e));

      // Boss
      if (g.boss) drawBoss(ctx!, g.boss);

      // Player
      if (g.player && g.state !== 'gameover') drawPlayer(ctx!, g.player, g.frameCount);

      // Particles
      g.particles.forEach(p => {
        ctx!.save();
        ctx!.globalAlpha = p.life / p.maxLife;
        ctx!.fillStyle = p.color;
        ctx!.beginPath();
        ctx!.arc(p.x, p.y, p.size * (p.life / p.maxLife), 0, Math.PI * 2);
        ctx!.fill();
        ctx!.restore();
      });

      ctx!.restore();

      // HUD
      if ((g.state === 'playing' || g.state === 'paused') && g.player) {
        const padding = 10;
        const hudY = 40;
        const hpBarWidth = Math.min(150, cw * 0.25);
        const hpBarHeight = 14;
        const hpX = padding;
        const hpY = hudY;

        ctx!.fillStyle = 'rgba(0,0,0,0.5)';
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
        ctx!.font = 'bold 10px monospace';
        ctx!.textAlign = 'left';
        ctx!.fillText(`HP: ${g.player.hp}/${g.player.maxHp}`, hpX + 4, hpY + 11);

        ctx!.fillStyle = '#64b4ff';
        ctx!.font = 'bold 14px monospace';
        ctx!.textAlign = 'center';
        ctx!.fillText(`LEVEL ${g.currentLevel}`, cw / 2, hudY + 12);

        ctx!.fillStyle = '#ffd700';
        ctx!.font = 'bold 14px monospace';
        ctx!.textAlign = 'right';
        ctx!.fillText(`SCORE: ${g.score}`, cw - padding, hudY + 12);

        ctx!.fillStyle = '#aaa';
        ctx!.font = '11px monospace';
        ctx!.fillText(`HI: ${g.highScore}`, cw - padding, hudY + 28);

        if (g.rapidFireTimer > 0) {
          ctx!.fillStyle = '#4488ff';
          ctx!.font = 'bold 11px monospace';
          ctx!.textAlign = 'left';
          ctx!.fillText(`⚡ RAPID FIRE: ${Math.ceil(g.rapidFireTimer / 60)}s`, padding, hudY + 32);
        }

        // Level banner
        if (g.levelBanner.timer > 0) {
          const alpha = g.levelBanner.timer > 30 ? 1 : g.levelBanner.timer / 30;
          ctx!.save();
          ctx!.globalAlpha = alpha;
          ctx!.fillStyle = 'rgba(0, 0, 0, 0.7)';
          const bannerH = 40;
          ctx!.fillRect(0, ch / 2 - bannerH / 2, cw, bannerH);
          ctx!.fillStyle = '#ffd700';
          ctx!.font = 'bold 18px monospace';
          ctx!.textAlign = 'center';
          ctx!.fillText(g.levelBanner.text, cw / 2, ch / 2 + 6);
          ctx!.restore();
        }
      }

      g.animFrameId = requestAnimationFrame(gameLoop);
    }

    function triggerGameOver() {
      if (!g.player) return;
      g.state = 'gameover';
      createExplosion(g.player.x, g.player.y, 40, ['#ff0000', '#ff6600', '#ffaa00', '#ffffff']);
      playSound('explosion');
      g.screenShake.intensity = 15;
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
      }, 1000);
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
    };
  }, [resizeCanvas, initClouds, initStars, createExplosion, createEngineTrail, spawnEnemy, spawnPowerup, spawnBoss, drawPlayer, drawEnemy, drawBoss, drawCloud, drawPowerup, togglePause]);

  // Sync autoFire to game ref
  useEffect(() => {
    gameRef.current.autoFire = autoFire;
  }, [autoFire]);

  const handleStart = () => { initAudio(); startGame(); };
  const handleRestart = () => { initAudio(); startGame(); };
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
        AUTO-FIRE: {autoFire ? 'ON' : 'OFF'}
      </button>
      <div className="ui-overlay">
        {/* Start Screen */}
        <div className={`screen ${gameState === 'start' ? 'active' : ''}`}>
          <h1>✈ SKY STRIKER</h1>
          <p>Pilot your fighter jet through enemy territory!</p>
          <p>Defeat enemies, collect power-ups, and take down the Boss!</p>
          <button className="btn btn-primary" onClick={handleStart}>START MISSION</button>
          <div className="controls-info">
            <p><strong>Desktop:</strong> Arrow Keys / WASD to move • Space to shoot • P to pause</p>
            <p><strong>Mobile:</strong> Touch &amp; drag to move • Auto-fires while touching</p>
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
        </div>

        {/* Victory Screen */}
        <div className={`screen ${gameState === 'victory' ? 'active' : ''}`}>
          <h1>🏆 VICTORY!</h1>
          <p>You defeated the Boss Aircraft!</p>
          <p className="score-display">Score: {finalScore}</p>
          <p>{isNewHighScore ? '🏆 NEW HIGH SCORE!' : `High Score: ${gameRef.current.highScore}`}</p>
          <button className="btn btn-secondary" onClick={handleRestart}>PLAY AGAIN</button>
        </div>
      </div>
    </div>
  );
}
