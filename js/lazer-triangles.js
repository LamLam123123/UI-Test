/* ==========================================================================
   FLOATING LUMINOUS DUST PARTICLES (AUDIO-REACTIVE + MULTI-DIRECTION + MOUSE PUSH)
   ========================================================================== */

(function () {
  const canvas = document.getElementById('lazer-triangles');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  let width = (canvas.width = window.innerWidth);
  let height = (canvas.height = window.innerHeight);

  window.addEventListener('resize', () => {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
  });

  // Vị trí con trỏ chuột thực tế & Parallax nhẹ
  let cursorX = -9999;
  let cursorY = -9999;
  let mouseParallaxX = 0;
  let mouseParallaxY = 0;
  let targetParallaxX = 0;
  let targetParallaxY = 0;

  window.addEventListener('mousemove', (e) => {
    cursorX = e.clientX;
    cursorY = e.clientY;
    targetParallaxX = (e.clientX / width - 0.5) * 24;
    targetParallaxY = (e.clientY / height - 0.5) * 24;
  }, { passive: true });

  window.addEventListener('mouseleave', () => {
    cursorX = -9999;
    cursorY = -9999;
  });

  class DustParticle {
    constructor(initial = true) {
      this.reset(initial);
    }

    reset(initial = false) {
      const margin = 40;
      this.x = Math.random() * (width + margin * 2) - margin;
      this.y = Math.random() * (height + margin * 2) - margin;

      if (!initial) {
        // Khi bay ra khỏi màn hình thì xuất hiện lại ở một cạnh ngẫu nhiên
        const edge = Math.floor(Math.random() * 4);
        if (edge === 0) { this.x = Math.random() * width; this.y = -20; }
        else if (edge === 1) { this.x = width + 20; this.y = Math.random() * height; }
        else if (edge === 2) { this.x = Math.random() * width; this.y = height + 20; }
        else { this.x = -20; this.y = Math.random() * height; }
      }

      // Độ sâu & kích thước hạt trắng to nhỏ khác nhau (1.5px -> 9.5px)
      this.depth = Math.random() * 0.75 + 0.25;
      const sizeRoll = Math.random();
      if (sizeRoll < 0.62) {
        this.baseRadius = Math.random() * 1.8 + 1.4; // Hạt nhỏ mịn
      } else if (sizeRoll < 0.90) {
        this.baseRadius = Math.random() * 2.5 + 3.2; // Hạt vừa
      } else {
        this.baseRadius = Math.random() * 3.5 + 6.0; // Hạt bokeh lớn mờ ảo
      }

      // Hướng bay ngẫu nhiên 360 độ (lơ lửng nhiều hướng)
      const angle = Math.random() * Math.PI * 2;
      const baseSpeed = (Math.random() * 0.35 + 0.14) * this.depth;
      this.vx = Math.cos(angle) * baseSpeed;
      this.vy = Math.sin(angle) * baseSpeed;

      // Đẩy mượt khi chuột lướt qua
      this.pushVx = 0;
      this.pushVy = 0;

      // Sóng uốn lượn nhẹ khi bay
      this.swayPhase = Math.random() * Math.PI * 2;
      this.swaySpeed = Math.random() * 0.015 + 0.008;
      this.swayAmp = Math.random() * 0.18 + 0.05;

      // Độ sáng & sắc trắng
      this.baseAlpha = (this.baseRadius > 5.5)
        ? (Math.random() * 0.16 + 0.08)
        : (Math.random() * 0.42 + 0.22);

      const tintRoll = Math.random();
      if (tintRoll < 0.75) {
        this.rgb = '255, 255, 255';
      } else if (tintRoll < 0.9) {
        this.rgb = '235, 244, 255';
      } else {
        this.rgb = '255, 236, 248';
      }
    }

    update(audio) {
      const musicLevel = audio ? (audio.level || 0) : 0;
      const musicBeat = audio ? (audio.beat || 0) : 0;
      const isPlaying = audio ? !!audio.isPlaying : false;

      // Tốc độ trôi tăng nhẹ theo nhạc
      const speedMult = isPlaying ? (1 + musicLevel * 1.9 + musicBeat * 1.6) : 1;

      this.swayPhase += this.swaySpeed * (isPlaying ? (1 + musicLevel * 0.8) : 1);
      const swayX = Math.cos(this.swayPhase) * this.swayAmp;
      const swayY = Math.sin(this.swayPhase * 0.85) * this.swayAmp;

      // Tương tác khi con trỏ chuột rê qua: hạt bay nhẹ tản ra xung quanh
      const px = this.x + mouseParallaxX * this.depth;
      const py = this.y + mouseParallaxY * this.depth;
      const dx = px - cursorX;
      const dy = py - cursorY;
      const distSq = dx * dx + dy * dy;
      const hoverRadius = 125;

      if (distSq < hoverRadius * hoverRadius && distSq > 0.1) {
        const dist = Math.sqrt(distSq);
        const force = (1 - dist / hoverRadius) * 0.48 * this.depth;
        this.pushVx += (dx / dist) * force;
        this.pushVy += (dy / dist) * force;
      }

      // Giảm dần lực đẩy từ chuột
      this.pushVx *= 0.93;
      this.pushVy *= 0.93;

      this.x += (this.vx * speedMult) + swayX + this.pushVx;
      this.y += (this.vy * speedMult) + swayY + this.pushVy;

      const pad = 45;
      if (this.x < -pad) this.x = width + pad;
      else if (this.x > width + pad) this.x = -pad;
      if (this.y < -pad) this.y = height + pad;
      else if (this.y > height + pad) this.y = -pad;
    }

    draw(ctx, audio) {
      const musicLevel = audio ? (audio.level || 0) : 0;
      const musicBeat = audio ? (audio.beat || 0) : 0;
      const isPlaying = audio ? !!audio.isPlaying : false;

      const px = this.x + mouseParallaxX * this.depth;
      const py = this.y + mouseParallaxY * this.depth;

      const pulseScale = isPlaying ? (1 + musicLevel * 0.35 + musicBeat * 0.45) : 1;
      const r = this.baseRadius * pulseScale;
      const alpha = Math.min(0.95, this.baseAlpha + (isPlaying ? (musicLevel * 0.22 + musicBeat * 0.25) : 0));

      // Vẽ quầng sáng mềm xung quanh hạt đốm trắng
      const glowRadius = r * 2.8;
      const grad = ctx.createRadialGradient(px, py, 0, px, py, glowRadius);
      grad.addColorStop(0, `rgba(${this.rgb}, ${alpha.toFixed(3)})`);
      grad.addColorStop(0.42, `rgba(${this.rgb}, ${(alpha * 0.45).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${this.rgb}, 0)`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, glowRadius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Số lượng hạt vừa phải (22 - 36 hạt) để thoáng mắt & mượt 60fps
  const PARTICLE_COUNT = Math.min(Math.max(Math.floor((width * height) / 42000), 22), 36);
  const particles = [];
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    particles.push(new DustParticle(true));
  }

  let isTabVisible = true;
  document.addEventListener('visibilitychange', () => {
    isTabVisible = !document.hidden;
  });

  function render() {
    if (!isTabVisible) {
      setTimeout(() => requestAnimationFrame(render), 200);
      return;
    }

    mouseParallaxX += (targetParallaxX - mouseParallaxX) * 0.05;
    mouseParallaxY += (targetParallaxY - mouseParallaxY) * 0.05;

    ctx.clearRect(0, 0, width, height);

    const audio = window.LazerAudioReactive || null;
    for (let i = 0; i < particles.length; i++) {
      particles[i].update(audio);
      particles[i].draw(ctx, audio);
    }

    requestAnimationFrame(render);
  }

  requestAnimationFrame(render);
})();
