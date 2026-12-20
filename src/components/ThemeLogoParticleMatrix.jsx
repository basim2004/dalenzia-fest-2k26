import React, { useEffect, useRef, useState } from 'react';

/**
 * Interactive 8-Bit Pixel Particle Matrix featuring the official
 * DALENZIA FEST 2K26 & NUEVA ERA theme logos.
 * Supports cursor/touch repulsion, gravity collapse with floor bounce,
 * and smooth magnetic snap reassembly.
 */
export default function ThemeLogoParticleMatrix({ className = '' }) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const stateRef = useRef({
    particles: [],
    collapsed: false,
    pointer: { x: -9999, y: -9999, active: false },
    width: 960,
    height: 360,
    dpr: 1,
    rafId: null
  });

  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isReady, setIsReady] = useState(false);

  const handleToggleCollapse = () => {
    const st = stateRef.current;
    const next = !st.collapsed;
    st.collapsed = next;
    setIsCollapsed(next);

    if (next) {
      // Give each particle a lively initial scatter impulse on collapse
      st.particles.forEach((p) => {
        p.vx = (Math.random() - 0.5) * 9;
        p.vy = -Math.random() * 5 - 1;
      });
    }
  };

  useEffect(() => {
    let cancelled = false;

    const loadImage = (src) =>
      new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
      });

    const buildParticles = (dalenziaImg, nuevaImg, width, height) => {
      const off = document.createElement('canvas');
      off.width = Math.max(320, Math.floor(width));
      off.height = Math.max(220, Math.floor(height));
      const octx = off.getContext('2d', { willReadFrequently: true });
      octx.clearRect(0, 0, off.width, off.height);

      const isSmall = off.width < 560;
      const topZoneH = off.height * 0.48;
      const botZoneH = off.height * 0.34;
      const padX = isSmall ? 24 : 72;
      const maxDrawW = off.width - padX * 2;

      // Draw official DALENZIA logo in upper center
      if (dalenziaImg && dalenziaImg.width > 0) {
        const scale = Math.min(maxDrawW * 0.72 / dalenziaImg.width, (topZoneH * 0.85) / dalenziaImg.height);
        const dw = dalenziaImg.width * scale;
        const dh = dalenziaImg.height * scale;
        const dx = (off.width - dw) / 2;
        const dy = off.height * 0.08 + (topZoneH - dh) / 2;
        octx.drawImage(dalenziaImg, dx, dy, dw, dh);
      } else {
        octx.fillStyle = '#A91F35';
        octx.font = `900 ${isSmall ? 46 : 78}px Georgia, serif`;
        octx.textAlign = 'center';
        octx.textBaseline = 'middle';
        octx.fillText('DALENZIA 2K26', off.width / 2, off.height * 0.34);
      }

      // Draw official NUEVA ERA theme logo in lower center
      if (nuevaImg && nuevaImg.width > 0) {
        const scale = Math.min(maxDrawW * 0.62 / nuevaImg.width, (botZoneH * 0.85) / nuevaImg.height);
        const dw = nuevaImg.width * scale;
        const dh = nuevaImg.height * scale;
        const dx = (off.width - dw) / 2;
        const dy = off.height * 0.56 + (botZoneH - dh) / 2;
        octx.drawImage(nuevaImg, dx, dy, dw, dh);
      } else {
        octx.fillStyle = '#E6A916';
        octx.font = `900 ${isSmall ? 24 : 38}px monospace`;
        octx.textAlign = 'center';
        octx.textBaseline = 'middle';
        octx.fillText('NUEVA ERA', off.width / 2, off.height * 0.74);
      }

      const imgData = octx.getImageData(0, 0, off.width, off.height).data;
      const gap = isSmall ? 5 : 6;
      const size = isSmall ? 3.4 : 4.2;
      const particles = [];

      for (let y = 0; y < off.height; y += gap) {
        for (let x = 0; x < off.width; x += gap) {
          const i = (y * off.width + x) * 4;
          const a = imgData[i + 3];
          if (a < 110) continue;

          const r = imgData[i];
          const g = imgData[i + 1];
          const b = imgData[i + 2];

          // Skip near-white background pixels if any exist in PNG edges
          if (r > 242 && g > 242 && b > 242) continue;

          // Map bright/very light pixels cleanly into DALENZIA crimson/gold so contrast on white card is sharp
          let color = `rgb(${r}, ${g}, ${b})`;
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          if (lum > 215) {
            color = y > off.height * 0.54 ? '#C98A06' : '#A91F35';
          }

          particles.push({
            tx: x,
            ty: y,
            x: x + (Math.random() - 0.5) * 40,
            y: y + (Math.random() - 0.5) * 40,
            vx: 0,
            vy: 0,
            size,
            color,
            bounce: 0.35 + Math.random() * 0.25,
            friction: 0.84 + Math.random() * 0.06
          });
        }
      }

      return particles;
    };

    let dalenziaImg = null;
    let nuevaImg = null;

    const init = async () => {
      [dalenziaImg, nuevaImg] = await Promise.all([
        loadImage('/assets/dalenzia_fest_logo.png'),
        loadImage('/assets/nueva_era_logo.png')
      ]);
      if (cancelled) return;

      const resizeAndBuild = () => {
        const container = containerRef.current;
        const canvas = canvasRef.current;
        if (!container || !canvas) return;
        const rect = container.getBoundingClientRect();
        const width = Math.max(300, Math.floor(rect.width));
        const height = width < 640 ? 250 : 340;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        canvas.width = width * dpr;
        canvas.height = height * dpr;
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;

        const st = stateRef.current;
        st.width = width;
        st.height = height;
        st.dpr = dpr;
        st.particles = buildParticles(dalenziaImg, nuevaImg, width, height);
        setIsReady(true);
      };

      resizeAndBuild();

      const ro = new ResizeObserver(() => {
        resizeAndBuild();
      });
      if (containerRef.current) ro.observe(containerRef.current);

      const animate = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const st = stateRef.current;
        const { particles, collapsed, pointer, width, height, dpr } = st;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);

        const repelRadius = width < 640 ? 64 : 92;
        const floorY = height - 8;

        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];

          if (collapsed) {
            // Gravity + floor bounce + gentle pointer kick
            p.vy += 0.58;
            if (pointer.active) {
              const dx = p.x - pointer.x;
              const dy = p.y - pointer.y;
              const distSq = dx * dx + dy * dy;
              if (distSq < repelRadius * repelRadius && distSq > 1) {
                const dist = Math.sqrt(distSq);
                const force = (1 - dist / repelRadius) * 5.5;
                p.vx += (dx / dist) * force;
                p.vy += (dy / dist) * force - 1.5;
              }
            }
            p.x += p.vx;
            p.y += p.vy;
            p.vx *= 0.96;

            if (p.y > floorY - p.size) {
              p.y = floorY - p.size;
              p.vy *= -p.bounce;
              p.vx *= 0.88;
              if (Math.abs(p.vy) < 0.6) p.vy = 0;
            }
            if (p.x < 6) {
              p.x = 6;
              p.vx *= -0.6;
            } else if (p.x > width - p.size - 6) {
              p.x = width - p.size - 6;
              p.vx *= -0.6;
            }
          } else {
            // Magnetic spring snap back to target logo coordinates
            const ax = (p.tx - p.x) * 0.11;
            const ay = (p.ty - p.y) * 0.11;
            p.vx = (p.vx + ax) * p.friction;
            p.vy = (p.vy + ay) * p.friction;

            if (pointer.active) {
              const dx = p.x - pointer.x;
              const dy = p.y - pointer.y;
              const distSq = dx * dx + dy * dy;
              if (distSq < repelRadius * repelRadius && distSq > 0.5) {
                const dist = Math.sqrt(distSq);
                const force = (1 - dist / repelRadius) * 14;
                p.vx += (dx / dist) * force;
                p.vy += (dy / dist) * force;
              }
            }

            p.x += p.vx;
            p.y += p.vy;
          }

          ctx.fillStyle = p.color;
          ctx.fillRect(p.x, p.y, p.size, p.size);
        }

        st.rafId = requestAnimationFrame(animate);
      };

      stateRef.current.rafId = requestAnimationFrame(animate);

      return () => {
        ro.disconnect();
      };
    };

    let cleanupObserver;
    init().then((fn) => {
      cleanupObserver = fn;
    });

    return () => {
      cancelled = true;
      if (stateRef.current.rafId) cancelAnimationFrame(stateRef.current.rafId);
      if (typeof cleanupObserver === 'function') cleanupObserver();
    };
  }, []);

  const updatePointer = (clientX, clientY) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    stateRef.current.pointer = {
      x: clientX - rect.left,
      y: clientY - rect.top,
      active: true
    };
  };

  const clearPointer = () => {
    stateRef.current.pointer.active = false;
  };

  return (
    <div
      className={`rounded-3xl bg-white border-2 border-[#A91F35]/20 shadow-md overflow-hidden ${className}`}
    >
      <div
        ref={containerRef}
        className="relative w-full bg-white cursor-crosshair select-none touch-none"
        onMouseMove={(e) => updatePointer(e.clientX, e.clientY)}
        onMouseLeave={clearPointer}
        onTouchMove={(e) => {
          if (e.touches && e.touches[0]) {
            updatePointer(e.touches[0].clientX, e.touches[0].clientY);
          }
        }}
        onTouchEnd={clearPointer}
      >
        <canvas ref={canvasRef} className="block w-full" />
        {!isReady && (
          <div className="absolute inset-0 flex items-center justify-center text-xs font-mono font-bold text-[#A91F35]/60">
            INITIALIZING DALENZIA 2K26 MATRIX...
          </div>
        )}
      </div>

      {/* Bottom Interactive Control Bar (matching 8-bit matrix aesthetic) */}
      <div className="px-4 sm:px-6 py-3 bg-[#FAF7F0] border-t border-[#A91F35]/15 flex flex-wrap items-center justify-between gap-3">
        <div className="text-[10px] sm:text-[11px] font-mono font-bold tracking-[0.16em] text-stone-600 uppercase">
          8-BIT DALENZIA NUEVA ERA MATRIX • GRAVITY + MAGNETIC SNAP
        </div>
        <button
          type="button"
          onClick={handleToggleCollapse}
          className={`px-4 py-1.5 rounded-full text-[11px] font-mono font-black tracking-wider uppercase border-2 transition-all active:scale-95 cursor-pointer shadow-xs ${
            isCollapsed
              ? 'bg-[#A91F35] text-[#E6A916] border-[#A91F35] hover:bg-[#8c182a]'
              : 'bg-[#E6A916] text-[#4B0B16] border-[#4B0B16]/80 hover:bg-[#f2ba29]'
          }`}
        >
          {isCollapsed ? 'MAGNET JOIN' : 'COLLAPSE / MAGNET JOIN'}
        </button>
      </div>
    </div>
  );
}
