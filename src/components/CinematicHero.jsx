import React, { useRef, useState, useEffect } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Play,
  Sparkles,
  Calendar,
  MapPin,
  Trophy,
  Users,
  Layers,
  Clock
} from 'lucide-react';
import { festivalStore } from '../admin/data/festivalStore';

// Lightweight Golden Ambient Dust Canvas for the NUEVA ERA Hero Atmosphere
function GoldenSandCanvas() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let animationFrameId;

    let width = (canvas.width = canvas.offsetWidth || window.innerWidth);
    let height = (canvas.height = canvas.offsetHeight || window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = canvas.offsetWidth || window.innerWidth;
      height = canvas.height = canvas.offsetHeight || window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    const isMobile = width < 768;
    const count = isMobile ? 28 : 56;
    const particles = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      size: Math.random() * 1.9 + 0.7,
      speedY: Math.random() * 0.45 + 0.15,
      speedX: (Math.random() - 0.5) * 0.2,
      opacity: Math.random() * 0.55 + 0.15,
      driftAngle: Math.random() * Math.PI * 2,
    }));

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      particles.forEach((p) => {
        p.driftAngle += 0.013;
        p.y += p.speedY;
        p.x += p.speedX + Math.sin(p.driftAngle) * 0.28;

        if (p.y > height) {
          p.y = -5;
          p.x = Math.random() * width;
        }
        if (p.x < 0) p.x = width;
        if (p.x > width) p.x = 0;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(230, 169, 22, ${p.opacity})`;
        ctx.fill();
      });

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return <canvas ref={canvasRef} className="w-full h-full pointer-events-none" />;
}

export default function CinematicHero({ onOpenTeaser }) {
  const sectionRef = useRef(null);
  const shouldReduceMotion = useReducedMotion();
  const [isInView, setIsInView] = useState(true);
  const [isTabHidden, setIsTabHidden] = useState(
    typeof document !== 'undefined' ? document.hidden : false
  );
  const [heroFrameLoaded, setHeroFrameLoaded] = useState(false);
  const [highlights, setHighlights] = useState(() => festivalStore.getFestivalHighlights());

  useEffect(() => {
    const unsubscribe = festivalStore.subscribe(() => {
      setHighlights(festivalStore.getFestivalHighlights());
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          setIsInView(entry.isIntersecting);
        });
      },
      { threshold: 0.05 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const handleVisibility = () => {
      setIsTabHidden(document.hidden);
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  const staggerContainer = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
        delayChildren: 0.05,
      },
    },
  };

  const fadeInUp = {
    hidden: { opacity: 0, y: 18 },
    show: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.65, ease: [0.16, 1, 0.3, 1] },
    },
  };

  return (
    <section
      id="hero"
      ref={sectionRef}
      className="relative flex flex-col justify-between overflow-hidden text-white pt-4 sm:pt-6 lg:pt-8 pb-0"
      style={{
        background:
          'radial-gradient(circle at 18% 72%, rgba(230, 169, 22, 0.24) 0%, rgba(169, 31, 53, 0.35) 32%, transparent 62%), radial-gradient(circle at 86% 18%, rgba(230, 169, 22, 0.26) 0%, rgba(169, 31, 53, 0.28) 30%, transparent 56%), linear-gradient(135deg, #460914 0%, #6A1020 38%, #881529 68%, #4A0A15 100%)',
      }}
    >
      {/* Background Atmospheric Texture, Mandala Watermarks & Golden Sand */}
      <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden">
        <img
          src="/assets/mandala.png"
          alt=""
          aria-hidden="true"
          className={`hidden sm:block absolute -left-32 top-1/2 -translate-y-1/2 w-[520px] h-[520px] opacity-[0.12] object-contain ${
            shouldReduceMotion ? '' : 'animate-spin-slow'
          }`}
        />
        <img
          src="/assets/mandala.png"
          alt=""
          aria-hidden="true"
          className="hidden lg:block absolute -right-40 -bottom-24 w-[480px] h-[480px] opacity-[0.08] object-contain"
        />

        {!shouldReduceMotion && (
          <div className="absolute inset-0">
            <GoldenSandCanvas />
          </div>
        )}
      </div>

      {/* Main Panoramic Composition: Integrated NUEVA ERA Artwork (Left on Desktop) + Editorial Headline & Info (Right) */}
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full flex-1 flex flex-col justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center py-4 sm:py-6">
          {/* Editorial Column (Shows first cleanly on mobile, Right on Desktop) */}
          <motion.div
            variants={staggerContainer}
            initial="hidden"
            animate="show"
            className="order-1 lg:order-2 lg:col-span-7 flex flex-col items-center lg:items-start text-center lg:text-left space-y-5 sm:space-y-6"
          >
            {/* Eyebrow Pill */}
            <motion.div
              variants={fadeInUp}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-black/25 border border-[#E6A916]/45 text-[#F7F3E9] text-[10px] sm:text-xs font-extrabold tracking-[0.18em] uppercase backdrop-blur-xs shadow-sm"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#E6A916] shrink-0" />
              <span>DALAILUSSUNNA DARS PRESENTS · 2K26 EDITION</span>
            </motion.div>

            {/* Official White NUEVA ERA Theme Wordmark */}
            <motion.div variants={fadeInUp} className="space-y-1.5 flex flex-col items-center lg:items-start">
              <img
                src="/assets/brand/official_nueva_era_reverse_white.png"
                alt="NUEVA ERA — Theme Festival"
                className="h-14 sm:h-16 md:h-20 w-auto object-contain drop-shadow-[0_10px_28px_rgba(230,169,22,0.22)] select-none"
              />
              <span className="text-[10px] sm:text-xs font-bold tracking-[0.42em] text-[#E6A916]/90 uppercase">
                THEME FESTIVAL
              </span>
            </motion.div>

            {/* Main Headline & Subtitle */}
            <motion.div variants={fadeInUp} className="space-y-2.5">
              <h1 className="text-2xl sm:text-4xl md:text-5xl font-serif font-black tracking-tight text-white leading-[1.1] max-w-2xl">
                A New Era of Ideas, Learning and Creative Expression
              </h1>
              <p className="text-sm sm:text-lg font-serif font-bold text-[#E6A916] tracking-wide">
                Three Days, One Era
              </p>
            </motion.div>

            {/* Split Official Dates & Venue Row (matching NUEVA ERA editorial aesthetic) */}
            <motion.div
              variants={fadeInUp}
              className="w-full max-w-2xl pt-2 pb-1 flex flex-col sm:flex-row items-center lg:items-start justify-center lg:justify-start gap-4 sm:gap-6 text-left border-t border-b border-[#E6A916]/25 py-3.5"
            >
              <div className="flex items-start gap-2.5 text-center sm:text-left">
                <Calendar className="w-4 h-4 text-[#E6A916] shrink-0 mt-0.5 hidden sm:block" />
                <div>
                  <div className="text-xs sm:text-sm font-black uppercase tracking-[0.14em] text-white">
                    2026 DECEMBER 21, 22, 23
                  </div>
                  <div className="text-[11px] sm:text-xs font-semibold text-[#F7F3E9]/80">
                    Thaqwa Juma Masjid Ayiroor
                  </div>
                </div>
              </div>

              <span className="hidden sm:block w-[1px] h-9 bg-[#E6A916]/35 shrink-0" />

              <div className="flex items-start gap-2.5 text-center sm:text-left">
                <MapPin className="w-4 h-4 text-[#E6A916] shrink-0 mt-0.5 hidden sm:block" />
                <div>
                  <div className="text-[11px] sm:text-xs font-bold text-[#E6A916] uppercase tracking-wider">
                    Official Venue
                  </div>
                  <div className="text-xs sm:text-sm font-medium text-[#F7F3E9]/90 leading-snug">
                    Venue : Masjidul Liwah, Kandu Bazaar, Puthanpalli, Ayiroor.
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Existing Action Buttons */}
            <motion.div
              variants={fadeInUp}
              className="flex flex-wrap items-center justify-center lg:justify-start gap-3 pt-1 w-full sm:w-auto"
            >
              <a
                href="#about"
                className="flex-1 sm:flex-initial min-w-[170px] inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#E6A916] hover:bg-[#ffd166] text-[#4B0B16] text-xs sm:text-sm font-black tracking-wide shadow-[0_12px_30px_rgba(230,169,22,0.3)] active:scale-[0.98] transition-all group text-center"
              >
                <span>Explore Festival</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </a>

              <button
                type="button"
                onClick={onOpenTeaser}
                className="flex-1 sm:flex-initial min-w-[170px] inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-full bg-black/25 hover:bg-black/40 border border-[#E6A916]/55 text-white text-xs sm:text-sm font-bold tracking-wide shadow-md active:scale-[0.98] transition-all group cursor-pointer text-center backdrop-blur-xs"
              >
                <span className="w-5 h-5 rounded-full bg-white text-[#6A1020] flex items-center justify-center shadow-2xs group-hover:scale-105 transition-transform">
                  <Play className="w-2.5 h-2.5 fill-current ml-0.5" />
                </span>
                <span>Watch Teaser</span>
              </button>
            </motion.div>
          </motion.div>

          {/* Visual Showcase: Original Uncropped 9:16 NUEVA ERA Interactive Artwork Integrated Seamlessly into Background */}
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
            className="order-2 lg:order-1 lg:col-span-5 flex items-center justify-center w-full"
          >
            <div className="relative w-full max-w-[300px] sm:max-w-[340px] lg:max-w-[350px] xl:max-w-[375px]">
              {/* Warm Golden Backlight Halo behind Original Artwork */}
              <div className="absolute inset-6 rounded-full bg-[#E6A916]/25 blur-3xl pointer-events-none" />

              {/* Feather-Blended Uncropped 9:16 Viewport (No White Rectangular Card Border) */}
              <div
                className="relative w-full aspect-[9/16] overflow-hidden"
                style={{
                  WebkitMaskImage:
                    'radial-gradient(ellipse 96% 96% at 50% 50%, #000000 76%, transparent 100%)',
                  maskImage:
                    'radial-gradient(ellipse 96% 96% at 50% 50%, #000000 76%, transparent 100%)',
                }}
              >
                <img
                  src="/assets/home-hero/nueva_era_poster.jpg"
                  alt="DALENZIA FEST 2K26 – NUEVA ERA Official Theme Artwork"
                  fetchPriority="high"
                  className="absolute inset-0 w-full h-full object-contain block select-none"
                />

                {!shouldReduceMotion && (
                  <iframe
                    src="/assets/home-hero/nueva_era_hero.html"
                    title="DALENZIA FEST 2K26 – NUEVA ERA Interactive Theme Artwork"
                    loading="eager"
                    allow="autoplay"
                    onLoad={() => setHeroFrameLoaded(true)}
                    className={`relative z-10 w-full h-full border-0 transition-opacity duration-500 ${
                      heroFrameLoaded && isInView && !isTabHidden
                        ? 'opacity-100'
                        : 'opacity-0 pointer-events-none'
                    }`}
                  />
                )}
              </div>
            </div>
          </motion.div>
        </div>

        {/* Bottom Hero Highlights Bar (Live Firebase / Store Metrics) */}
        <div className="border-t border-[#E6A916]/25 py-4 sm:py-5 mt-2">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6 items-center">
            <div className="flex items-center justify-center lg:justify-start gap-3">
              <div className="w-9 h-9 rounded-full bg-[#E6A916]/15 border border-[#E6A916]/35 flex items-center justify-center text-[#E6A916] shrink-0">
                <Trophy className="w-4 h-4" />
              </div>
              <div className="text-left min-w-0">
                <div className="text-sm sm:text-base font-black text-white leading-tight truncate">
                  {highlights.competitionsDisplay}
                </div>
                <div className="text-[11px] font-semibold text-[#F7F3E9]/75">Competitions</div>
              </div>
            </div>

            <div className="flex items-center justify-center lg:justify-start gap-3">
              <div className="w-9 h-9 rounded-full bg-[#E6A916]/15 border border-[#E6A916]/35 flex items-center justify-center text-[#E6A916] shrink-0">
                <Users className="w-4 h-4" />
              </div>
              <div className="text-left min-w-0">
                <div className="text-xs sm:text-sm font-black text-white leading-tight truncate">
                  {highlights.guestsDisplay}
                </div>
                <div className="text-[11px] font-semibold text-[#F7F3E9]/75">Guests of Honour</div>
              </div>
            </div>

            <div className="flex items-center justify-center lg:justify-start gap-3">
              <div className="w-9 h-9 rounded-full bg-[#E6A916]/15 border border-[#E6A916]/35 flex items-center justify-center text-[#E6A916] shrink-0">
                <Layers className="w-4 h-4" />
              </div>
              <div className="text-left min-w-0">
                <div className="text-xs sm:text-sm font-black text-white leading-tight truncate">
                  {highlights.sessionsDisplay}
                </div>
                <div className="text-[11px] font-semibold text-[#F7F3E9]/75">Academic Sessions</div>
              </div>
            </div>

            <div className="flex items-center justify-center lg:justify-start gap-3">
              <div className="w-9 h-9 rounded-full bg-[#E6A916]/15 border border-[#E6A916]/35 flex items-center justify-center text-[#E6A916] shrink-0">
                <Clock className="w-4 h-4" />
              </div>
              <div className="text-left min-w-0">
                <div className="text-sm sm:text-base font-black text-white leading-tight truncate">
                  {highlights.vibrantDaysDisplay}
                </div>
                <div className="text-[11px] font-semibold text-[#F7F3E9]/75">Vibrant Days</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Golden Sinusoidal Wave-Line Motif Transition along Hero Base */}
      <div className="relative z-10 w-full h-5 sm:h-7 overflow-hidden opacity-45 pointer-events-none select-none">
        <div className="w-full h-full bg-gradient-to-b from-transparent via-[#E6A916]/15 to-[#F7F3E9]/10" />
        <img
          src="/assets/wave_lines.png"
          alt=""
          aria-hidden="true"
          className="w-full h-full object-cover opacity-80 brightness-200 contrast-125"
        />
      </div>
    </section>
  );
}
