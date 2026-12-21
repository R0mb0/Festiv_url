(() => {
  'use strict';

  const CONFETTI_COLORS = ['#f43f5e', '#f59e0b', '#10b981', '#3b82f6', '#a855f7', '#ec4899'];
  const FIREWORK_DARK_COLORS = ['#fde047', '#f472b6', '#38bdf8', '#fb923c', '#a78bfa', '#34d399'];
  const FIREWORK_LIGHT_COLORS = ['#d97706', '#e11d48', '#2563eb', '#7c3aed', '#059669', '#ea580c'];
  const PETAL_LIGHT_COLORS = ['#ec4899', '#f472b6', '#f9a8d4', '#fb7185', '#fda4af'];
  const PETAL_DARK_COLORS = ['#fbcfe8', '#fce7f3', '#f9a8d4', '#f472b6', '#fff1f2'];
  const HEART_LIGHT_COLORS = ['#e11d48', '#f43f5e', '#db2777', '#ec4899', '#fb7185'];
  const HEART_DARK_COLORS = ['#fb7185', '#f472b6', '#f43f5e', '#fda4af', '#ec4899'];
  const LANTERN_LIGHT_COLORS = ['#dc2626', '#ea580c', '#d97706', '#f59e0b'];
  const LANTERN_DARK_COLORS = ['#fbbf24', '#f59e0b', '#fb923c', '#fde68a'];

  let canvas = null;
  let ctx = null;
  let width = 0;
  let height = 0;
  let dpr = 1;
  let rafId = null;
  let activeEffect = 'none';
  let activeOptions = { theme: 'light', accent: '#f59e0b' };
  let particles = [];
  let rockets = [];
  let lastFrame = 0;
  let fireworkTimer = 0;

  function ensureCanvas() {
    if (canvas) return true;
    canvas = document.getElementById('effects-canvas');
    if (!canvas) return false;
    ctx = canvas.getContext('2d');
    resize();
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', handleVisibility);
    return true;
  }

  function resize() {
    if (!canvas || !ctx) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function handleVisibility() {
    if (document.hidden) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    } else if (activeEffect !== 'none' && !rafId) {
      lastFrame = performance.now();
      rafId = requestAnimationFrame(loop);
    }
  }

  function rand(min, max) {
    return Math.random() * (max - min) + min;
  }

  function pick(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  // --- Generatori particelle ---
  function createConfettiPiece(fromCenter = false) {
    const palette = [...CONFETTI_COLORS, activeOptions.accent].filter(Boolean);
    const angle = rand(0, Math.PI * 2);
    const speed = fromCenter ? rand(4, 11) : rand(0.5, 1.8);
    return {
      kind: 'confetti',
      x: fromCenter ? width * 0.5 + rand(-30, 30) : rand(0, width),
      y: fromCenter ? height * 0.45 + rand(-20, 20) : rand(-height * 0.4, -10),
      vx: fromCenter ? Math.cos(angle) * speed : rand(-0.9, 0.9),
      vy: fromCenter ? Math.sin(angle) * speed - 4.5 : rand(1.4, 3.2),
      size: rand(6, 11),
      color: pick(palette),
      rotation: rand(0, Math.PI * 2),
      rotSpeed: rand(-0.12, 0.12),
      tilt: rand(0, Math.PI * 2),
      tiltSpeed: rand(0.06, 0.15),
      shape: Math.random() > 0.25 ? 'rect' : 'circle',
      alpha: 1,
      fromCenter
    };
  }

  function createSnowflake(randomY = false) {
    const isLight = activeOptions.theme === 'light';
    return {
      kind: 'snow',
      x: rand(0, width),
      y: randomY ? rand(0, height) : rand(-30, -5),
      r: rand(1.8, 5.2),
      vy: rand(0.6, 2.0),
      swayAmp: rand(0.4, 1.4),
      swayPhase: rand(0, Math.PI * 2),
      swaySpeed: rand(0.01, 0.03),
      alpha: rand(0.45, 0.9),
      color: isLight ? 'rgba(130, 175, 220, 1)' : 'rgba(255, 255, 255, 1)'
    };
  }

  function createSparkle(randomLife = false) {
    return {
      kind: 'sparkle',
      x: rand(0, width),
      y: rand(0, height),
      vy: rand(-0.35, -0.08),
      vx: rand(-0.15, 0.15),
      size: rand(2.5, 6),
      phase: randomLife ? rand(0, Math.PI * 2) : 0,
      speed: rand(0.025, 0.06),
      color: activeOptions.accent || '#fbbf24'
    };
  }

  function createPetal(randomY = false, fromBurst = false) {
    const isLight = activeOptions.theme === 'light';
    const palette = isLight ? PETAL_LIGHT_COLORS : PETAL_DARK_COLORS;
    const angle = rand(0, Math.PI * 2);
    const burstSpeed = rand(2.5, 6.2);
    return {
      kind: 'petal',
      x: fromBurst ? width * 0.5 + rand(-36, 36) : rand(-30, width + 30),
      y: fromBurst ? height * 0.45 + rand(-24, 24) : (randomY ? rand(0, height) : rand(-40, -10)),
      vx: fromBurst ? Math.cos(angle) * burstSpeed : rand(0.2, 0.95),
      vy: fromBurst ? Math.sin(angle) * burstSpeed - 1.5 : rand(0.85, 1.9),
      size: rand(7, 13),
      color: pick(palette),
      rotation: rand(0, Math.PI * 2),
      rotSpeed: rand(-0.045, 0.045),
      swayPhase: rand(0, Math.PI * 2),
      swaySpeed: rand(0.015, 0.035),
      swayAmp: rand(0.45, 1.25),
      tilt: rand(0, Math.PI * 2),
      tiltSpeed: rand(0.02, 0.05),
      alpha: isLight ? rand(0.65, 0.92) : rand(0.7, 0.95),
      fromBurst
    };
  }

  function createLantern(randomY = false, fromBurst = false) {
    const isLight = activeOptions.theme === 'light';
    const palette = isLight ? LANTERN_LIGHT_COLORS : LANTERN_DARK_COLORS;
    const depth = rand(0.65, 1.25);
    return {
      kind: 'lantern',
      x: fromBurst ? width * 0.5 + rand(-width * 0.25, width * 0.25) : rand(24, Math.max(40, width - 24)),
      y: fromBurst ? height * rand(0.65, 0.92) : (randomY ? rand(0, height) : height + rand(30, 120)),
      vy: fromBurst ? rand(-1.9, -1.1) * depth : rand(-1.05, -0.45) * depth,
      size: rand(12, 22) * depth,
      swayPhase: rand(0, Math.PI * 2),
      swaySpeed: rand(0.008, 0.018),
      swayAmp: rand(0.25, 0.7),
      glowPhase: rand(0, Math.PI * 2),
      glowSpeed: rand(0.03, 0.06),
      color: pick(palette),
      alpha: isLight ? rand(0.72, 0.9) : rand(0.78, 0.96),
      isLight,
      fromBurst
    };
  }

  function createHeart(randomY = false, fromBurst = false) {
    const isLight = activeOptions.theme === 'light';
    const palette = isLight ? HEART_LIGHT_COLORS : HEART_DARK_COLORS;
    const angle = rand(-Math.PI * 0.85, -Math.PI * 0.15);
    const speed = rand(2.2, 5.2);
    return {
      kind: 'heart',
      x: fromBurst ? width * 0.5 + rand(-30, 30) : rand(16, Math.max(32, width - 16)),
      y: fromBurst ? height * 0.48 + rand(-20, 20) : (randomY ? rand(0, height) : height + rand(20, 60)),
      vx: fromBurst ? Math.cos(angle) * speed : rand(-0.25, 0.25),
      vy: fromBurst ? Math.sin(angle) * speed : rand(-1.6, -0.75),
      size: rand(8, 16),
      color: pick(palette),
      swayPhase: rand(0, Math.PI * 2),
      swaySpeed: rand(0.015, 0.032),
      swayAmp: rand(0.4, 1.15),
      tilt: rand(-0.22, 0.22),
      alpha: isLight ? rand(0.55, 0.88) : rand(0.6, 0.92),
      fromBurst
    };
  }

  function spawnFireworkBurst(x, y) {
    const palette = activeOptions.theme === 'dark' ? FIREWORK_DARK_COLORS : FIREWORK_LIGHT_COLORS;
    const baseColor = pick(palette);
    const count = 42;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + rand(-0.08, 0.08);
      const speed = rand(2.2, 6.2);
      particles.push({
        kind: 'spark',
        x,
        y,
        prevX: x,
        prevY: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color: Math.random() > 0.25 ? baseColor : pick(palette),
        alpha: 1,
        decay: rand(0.012, 0.022),
        size: rand(1.8, 3.2)
      });
    }
  }

  function launchRocket() {
    const palette = activeOptions.theme === 'dark' ? FIREWORK_DARK_COLORS : FIREWORK_LIGHT_COLORS;
    rockets.push({
      x: rand(width * 0.15, width * 0.85),
      y: height + 10,
      prevX: 0,
      prevY: 0,
      vx: rand(-1.2, 1.2),
      vy: rand(-11, -8),
      targetY: rand(height * 0.16, height * 0.48),
      color: pick(palette)
    });
  }

  // --- Funzioni di disegno dedicate ---
  function drawPetalShape(size) {
    ctx.beginPath();
    ctx.moveTo(0, size * 0.55);
    ctx.bezierCurveTo(size * 0.8, size * 0.25, size * 0.72, -size * 0.65, size * 0.18, -size * 0.72);
    ctx.lineTo(0, -size * 0.45);
    ctx.lineTo(-size * 0.18, -size * 0.72);
    ctx.bezierCurveTo(-size * 0.72, -size * 0.65, -size * 0.8, size * 0.25, 0, size * 0.55);
    ctx.closePath();
    ctx.fill();
  }

  function drawLantern(p, twinkle) {
    const w = p.size;
    const h = p.size * 1.32;
    const haloRadius = h * (1.7 + twinkle * 0.25);

    const halo = ctx.createRadialGradient(0, 0, w * 0.12, 0, 0, haloRadius);
    if (p.isLight) {
      halo.addColorStop(0, 'rgba(251, 146, 60, 0.36)');
      halo.addColorStop(1, 'rgba(251, 146, 60, 0)');
    } else {
      halo.addColorStop(0, 'rgba(253, 224, 71, 0.42)');
      halo.addColorStop(0.5, 'rgba(251, 146, 60, 0.18)');
      halo.addColorStop(1, 'rgba(251, 146, 60, 0)');
    }

    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, haloRadius, 0, Math.PI * 2);
    ctx.fill();

    // Corpo in carta della lanterna
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.roundRect(-w * 0.5, -h * 0.5, w, h, w * 0.34);
    ctx.fill();

    // Nucleo luminoso interno
    const core = ctx.createRadialGradient(0, h * 0.16, 0, 0, h * 0.08, w * 0.7);
    core.addColorStop(0, 'rgba(255, 251, 235, 0.95)');
    core.addColorStop(1, 'rgba(255, 251, 235, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.roundRect(-w * 0.5, -h * 0.5, w, h, w * 0.34);
    ctx.fill();

    // Bordi superiore e inferiore
    ctx.fillStyle = p.isLight ? 'rgba(69, 26, 3, 0.45)' : 'rgba(120, 53, 15, 0.55)';
    ctx.fillRect(-w * 0.28, -h * 0.54, w * 0.56, Math.max(2, h * 0.06));
    ctx.fillRect(-w * 0.22, h * 0.48, w * 0.44, Math.max(2, h * 0.055));
  }

  function drawHeartShape(size) {
    const s = size * 0.5;
    ctx.beginPath();
    ctx.moveTo(0, s * 0.9);
    ctx.bezierCurveTo(-s * 1.4, s * 0.1, -s * 1.45, -s * 1.15, 0, -s * 0.35);
    ctx.bezierCurveTo(s * 1.45, -s * 1.15, s * 1.4, s * 0.1, 0, s * 0.9);
    ctx.closePath();
    ctx.fill();
  }

  // --- Loop di animazione ---
  function loop(now) {
    const dt = Math.min((now - lastFrame) / 16.667, 2.5);
    lastFrame = now;

    ctx.clearRect(0, 0, width, height);

    if (activeEffect === 'fireworks') {
      fireworkTimer += dt;
      if (fireworkTimer > 48) {
        fireworkTimer = 0;
        launchRocket();
      }
    }

    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.prevX = r.x;
      r.prevY = r.y;
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.vy += 0.12 * dt;

      ctx.strokeStyle = r.color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(r.prevX, r.prevY);
      ctx.lineTo(r.x, r.y);
      ctx.stroke();

      if (r.y <= r.targetY || r.vy >= -1.2) {
        spawnFireworkBurst(r.x, r.y);
        rockets.splice(i, 1);
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];

      if (p.kind === 'confetti') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rotation += p.rotSpeed * dt;
        p.tilt += p.tiltSpeed * dt;

        if (p.fromCenter) {
          p.vx *= 0.985;
          p.vy = Math.min(p.vy + 0.14 * dt, 4.5);
          if (p.y > height + 20) {
            particles.splice(i, 1);
            continue;
          }
        } else if (p.y > height + 20) {
          p.y = rand(-40, -10);
          p.x = rand(0, width);
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        if (p.shape === 'rect') {
          ctx.fillRect(-p.size * 0.5, -p.size * 0.3, p.size, p.size * 0.6 * Math.abs(Math.cos(p.tilt)));
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.35, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (p.kind === 'snow') {
        p.swayPhase += p.swaySpeed * dt;
        p.x += Math.sin(p.swayPhase) * p.swayAmp * dt;
        p.y += p.vy * dt;

        if (p.y > height + 10) {
          p.y = -10;
          p.x = rand(0, width);
        }
        if (p.x > width + 10) p.x = -10;
        if (p.x < -10) p.x = width + 10;

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (p.kind === 'spark') {
        p.prevX = p.x;
        p.prevY = p.y;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.97;
        p.vy = p.vy * 0.97 + 0.06 * dt;
        p.alpha -= p.decay * dt;

        if (p.alpha <= 0.02) {
          particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.prevX, p.prevY);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'sparkle') {
        p.phase += p.speed * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        if (p.y < -10) p.y = height + 10;
        if (p.x < -10) p.x = width + 10;
        if (p.x > width + 10) p.x = -10;

        const twinkle = (Math.sin(p.phase) + 1) * 0.5;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.globalAlpha = 0.15 + twinkle * 0.75;
        ctx.fillStyle = p.color;
        const s = p.size * (0.5 + twinkle * 0.6);
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.quadraticCurveTo(0, 0, s, 0);
        ctx.quadraticCurveTo(0, 0, 0, s);
        ctx.quadraticCurveTo(0, 0, -s, 0);
        ctx.quadraticCurveTo(0, 0, 0, -s);
        ctx.fill();
        ctx.restore();
      } else if (p.kind === 'petal') {
        p.swayPhase += p.swaySpeed * dt;
        p.tilt += p.tiltSpeed * dt;
        p.rotation += p.rotSpeed * dt;

        if (p.fromBurst) {
          p.vx *= 0.965;
          p.vy = p.vy * 0.965 + 0.08 * dt;
          p.x += (p.vx + Math.sin(p.swayPhase) * p.swayAmp * 0.5) * dt;
          p.y += p.vy * dt;
          if (p.y > height + 30) {
            particles.splice(i, 1);
            continue;
          }
        } else {
          p.x += (p.vx + Math.sin(p.swayPhase) * p.swayAmp) * dt;
          p.y += p.vy * dt;
          if (p.y > height + 24) {
            p.y = rand(-40, -10);
            p.x = rand(-20, width);
          }
          if (p.x > width + 36) p.x = -24;
          if (p.x < -36) p.x = width + 24;
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.scale(1, 0.42 + Math.abs(Math.cos(p.tilt)) * 0.58);
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        drawPetalShape(p.size);
        ctx.restore();
      } else if (p.kind === 'lantern') {
        p.swayPhase += p.swaySpeed * dt;
        p.glowPhase += p.glowSpeed * dt;
        p.x += Math.sin(p.swayPhase) * p.swayAmp * dt;
        p.y += p.vy * dt;

        if (p.y < -p.size * 3.5) {
          if (p.fromBurst) {
            particles.splice(i, 1);
            continue;
          }
          p.y = height + rand(35, 90);
          p.x = rand(24, Math.max(40, width - 24));
        }

        const twinkle = (Math.sin(p.glowPhase) + 1) * 0.5;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.globalAlpha = p.alpha;
        drawLantern(p, twinkle);
        ctx.restore();
      } else if (p.kind === 'heart') {
        p.swayPhase += p.swaySpeed * dt;
        if (p.fromBurst) {
          p.vx *= 0.965;
          p.vy = p.vy * 0.975 - 0.015 * dt;
          p.x += (p.vx + Math.sin(p.swayPhase) * p.swayAmp * 0.4) * dt;
          p.y += p.vy * dt;
          if (p.y < -36) {
            particles.splice(i, 1);
            continue;
          }
        } else {
          p.x += (p.vx + Math.sin(p.swayPhase) * p.swayAmp) * dt;
          p.y += p.vy * dt;
          if (p.y < -28) {
            p.y = height + rand(20, 60);
            p.x = rand(16, Math.max(32, width - 16));
          }
          if (p.x > width + 24) p.x = -16;
          if (p.x < -24) p.x = width + 16;
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.tilt + Math.sin(p.swayPhase) * 0.14);
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        drawHeartShape(p.size);
        ctx.restore();
      }
    }

    rafId = requestAnimationFrame(loop);
  }

  function startLoop() {
    if (rafId) return;
    lastFrame = performance.now();
    rafId = requestAnimationFrame(loop);
  }

  // --- API pubblica ---
  function start(effectType, options = {}) {
    if (!effectType || effectType === 'none') {
      stop();
      return;
    }
    if (!ensureCanvas()) return;

    activeOptions = { ...activeOptions, ...options };
    if (activeEffect === effectType && rafId) return;

    stop();
    activeEffect = effectType;

    if (effectType === 'confetti') {
      const count = Math.min(55, Math.floor(width / 22));
      for (let i = 0; i < count; i++) particles.push(createConfettiPiece(false));
    } else if (effectType === 'snow') {
      const count = Math.min(90, Math.floor(width / 14));
      for (let i = 0; i < count; i++) particles.push(createSnowflake(true));
    } else if (effectType === 'sparkles') {
      const count = Math.min(45, Math.floor(width / 26));
      for (let i = 0; i < count; i++) particles.push(createSparkle(true));
    } else if (effectType === 'petals') {
      const count = Math.min(42, Math.max(18, Math.floor(width / 30)));
      for (let i = 0; i < count; i++) particles.push(createPetal(true, false));
    } else if (effectType === 'lanterns') {
      const count = Math.min(18, Math.max(8, Math.floor(width / 72)));
      for (let i = 0; i < count; i++) particles.push(createLantern(true, false));
    } else if (effectType === 'hearts') {
      const count = Math.min(30, Math.max(12, Math.floor(width / 42)));
      for (let i = 0; i < count; i++) particles.push(createHeart(true, false));
    } else if (effectType === 'fireworks') {
      fireworkTimer = 35;
      launchRocket();
    }

    startLoop();
  }

  function burst(effectType, options = {}) {
    if (!effectType || effectType === 'none') return;
    if (!ensureCanvas()) return;

    activeOptions = { ...activeOptions, ...options };

    if (effectType === 'confetti') {
      for (let i = 0; i < 65; i++) particles.push(createConfettiPiece(true));
      if (activeEffect === 'none') activeEffect = 'confetti';
      startLoop();
    } else if (effectType === 'fireworks') {
      spawnFireworkBurst(width * 0.35, height * 0.32);
      spawnFireworkBurst(width * 0.65, height * 0.28);
      if (activeEffect === 'none') activeEffect = 'fireworks';
      startLoop();
    } else if (effectType === 'sparkles') {
      for (let i = 0; i < 20; i++) particles.push(createSparkle(false));
      if (activeEffect === 'none') activeEffect = 'sparkles';
      startLoop();
    } else if (effectType === 'petals') {
      for (let i = 0; i < 26; i++) particles.push(createPetal(false, true));
      if (activeEffect === 'none') activeEffect = 'petals';
      startLoop();
    } else if (effectType === 'lanterns') {
      for (let i = 0; i < 5; i++) particles.push(createLantern(false, true));
      if (activeEffect === 'none') activeEffect = 'lanterns';
      startLoop();
    } else if (effectType === 'hearts') {
      for (let i = 0; i < 22; i++) particles.push(createHeart(false, true));
      if (activeEffect === 'none') activeEffect = 'hearts';
      startLoop();
    }
  }

  function stop() {
    activeEffect = 'none';
    particles = [];
    rockets = [];
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (ctx) {
      ctx.clearRect(0, 0, width, height);
    }
  }

  window.GreetingEffects = { start, burst, stop };
})();