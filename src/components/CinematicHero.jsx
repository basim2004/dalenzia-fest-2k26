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
    const count = isMobile ? 24 : 48;
    const particles = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      size: Math.random() * 1.8 + 0.7,
      speedY: Math.random() * 0.4 + 0.15,
      speedX: (Math.random() - 0.5) * 0.2,
      opacity: Math.random() * 0.5 + 0.15,
      driftAngle: Math.random() * Math.PI * 2,
    }));

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      particles.forEach((p) => {
        p.driftAngle += 0.012;
        p.y += p.speedY;
        p.x += p.speedX + Math.sin(p.driftAngle) * 0.25;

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

// Crisp Golden Triple Sinusoidal Wave Pattern matching NUEVA ERA Brand Motif
function GoldenWaveBand() {
  return (
    <div className="relative z-10 w-full overflow-hidden pointer-events-none select-none pt-1 pb-2">
      <svg
        viewBox="0 0 1440 54"
        fill="none"
        preserveAspectRatio="none"
        className="w-full h-7 sm:h-10"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="dalenziaWaveGold" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#E6A916" stopOpacity="0.45" />
            <stop offset="25%" stopColor="#F5C542" stopOpacity="0.95" />
            <stop offset="50%" stopColor="#E6A916" stopOpacity="0.8" />
            <stop offset="75%" stopColor="#F5C542" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#E6A916" stopOpacity="0.45" />
          </linearGradient>
        </defs>
        {[12, 26, 40].map((yOffset, idx) => (
          <path
            key={yOffset}
            d={`M0 ${yOffset} Q 30 ${yOffset - 9}, 60 ${yOffset} T 120 ${yOffset} T 180 ${yOffset} T 240 ${yOffset} T 300 ${yOffset} T 360 ${yOffset} T 420 ${yOffset} T 480 ${yOffset} T 540 ${yOffset} T 600 ${yOffset} T 660 ${yOffset} T 720 ${yOffset} T 780 ${yOffset} T 840 ${yOffset} T 900 ${yOffset} T 960 ${yOffset} T 1020 ${yOffset} T 1080 ${yOffset} T 1140 ${yOffset} T 1200 ${yOffset} T 1260 ${yOffset} T 1320 ${yOffset} T 1380 ${yOffset} T 1440 ${yOffset}`}
            stroke="url(#dalenziaWaveGold)"
            strokeWidth={idx === 1 ? '2.2' : '1.7'}
            strokeOpacity={idx === 1 ? '0.9' : '0.68'}
            fill="none"
          />
        ))}
      </svg>
    </div>
  );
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
      className="relative min-h-[calc(100svh-68px)] flex flex-col justify-between overflow-hidden text-white pt-2 sm:pt-4 pb-0"
      style={{
        background:
          'radial-gradient(circle at 12% 82%, rgba(235, 146, 20, 0.54) 0%, rgba(169, 31, 53, 0.42) 34%, transparent 62%), radial-gradient(circle at 92% 14%, rgba(235, 146, 20, 0.46) 0%, rgba(169, 31, 53, 0.34) 30%, transparent 56%), radial-gradient(circle at 30% 45%, rgba(154, 24, 47, 0.55) 0%, transparent 55%), linear-gradient(135deg, #520816 0%, #730E22 40%, #640C1C 72%, #470713 100%)',
      }}
    >
      {/* Background Atmospheric Mandala Ornament & Golden Dust */}
      <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden">
        <img
          src="/assets/mandala.png"
          alt=""
          aria-hidden="true"
          className={`hidden sm:block absolute -left-36 top-1/2 -translate-y-1/2 w-[560px] h-[560px] opacity-[0.14] object-contain ${
            shouldReduceMotion ? '' : 'animate-spin-slow'
          }`}
        />

        {!shouldReduceMotion && (
          <div className="absolute inset-0">
            <GoldenSandCanvas />
          </div>
        )}
      </div>

      {/* Main Panoramic Split: Seamless Floating Sculptural NUEVA ERA Art (Left) + Centered Editorial Title & Actions (Right) */}
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full flex-1 flex flex-col justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center py-2 sm:py-4">
          {/* Left Side: Seamless Sculptural NUEVA ERA Art Floating Organically (No Box Edges, No Duplicate Top Logo) */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
            className="order-2 lg:order-1 lg:col-span-6 flex items-center justify-center w-full"
          >
            <div className="relative w-full max-w-[380px] sm:max-w-[490px] lg:max-w-[580px] aspect-square flex items-center justify-center">
              {/* Soft Warm Golden Backlight Glow behind the Sculpture */}
              <div className="absolute inset-10 rounded-full bg-[#E6A916]/25 blur-3xl pointer-events-none" />

              {/* Seamless Radial-Feathered Stage: closest-side reaches 0 opacity strictly before any box edge */}
              <div
                className="relative w-full h-full overflow-hidden"
                style={{
                  WebkitMaskImage:
                    'radial-gradient(closest-side at 50% 50%, #000000 58%, rgba(0,0,0,0.92) 70%, rgba(0,0,0,0.45) 84%, rgba(0,0,0,0.08) 93%, transparent 98%)',
                  maskImage:
                    'radial-gradient(closest-side at 50% 50%, #000000 58%, rgba(0,0,0,0.92) 70%, rgba(0,0,0,0.45) 84%, rgba(0,0,0,0.08) 93%, transparent 98%)',
                }}
              >
                <div className="absolute left-0 right-0 w-full" style={{ height: '177.78%', top: '-34.5%' }}>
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
            </div>
          </motion.div>

          {/* Right Side: Centered Editorial Festival Presentation Matching Reference */}
          <motion.div
            variants={staggerContainer}
            initial="hidden"
            animate="show"
            className="order-1 lg:order-2 lg:col-span-6 flex flex-col items-center text-center space-y-5 sm:space-y-6"
          >
            {/* Eyebrow Pill */}
            <motion.div
              variants={fadeInUp}
              className="inline-flex items-center gap-2 px-4 sm:px-5 py-1.5 rounded-full bg-black/20 border border-[#E6A916]/45 text-[#F7F3E9] text-[10px] sm:text-xs font-extrabold tracking-[0.18em] uppercase backdrop-blur-xs shadow-sm"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#E6A916] shrink-0" />
              <span>DALAILUSSUNNA DARS PRESENTS · 2K26 EDITION</span>
            </motion.div>

            {/* Official White NUEVA ERA Theme Wordmark */}
            <motion.div variants={fadeInUp} className="space-y-1.5 flex flex-col items-center">
              <img
                src="/assets/brand/official_nueva_era_reverse_white.png"
                alt="NUEVA ERA — Theme Festival"
                className="h-16 sm:h-20 md:h-24 w-auto object-contain drop-shadow-[0_12px_30px_rgba(0,0,0,0.28)] select-none"
              />
              <span className="text-[10px] sm:text-xs font-bold tracking-[0.48em] text-[#F7F3E9]/85 uppercase">
                THEME FESTIVAL
              </span>
            </motion.div>

            {/* Main Headline & Subtitle */}
            <motion.div variants={fadeInUp} className="space-y-2.5">
              <h1 className="text-2xl sm:text-4xl md:text-[42px] font-serif font-bold tracking-tight text-white leading-[1.12] max-w-xl mx-auto">
                A New Era of Ideas, Learning and Creative Expression
              </h1>
              <p className="text-sm sm:text-lg font-serif font-bold text-[#E6A916] tracking-wide">
                Three Days, One Era
              </p>
            </motion.div>

            {/* Split Official Dates & Venue Row with Subtle Diamond Gold Divider */}
            <motion.div
              variants={fadeInUp}
              className="w-full max-w-xl border-y border-[#E6A916]/30 py-3.5 px-2 flex flex-col sm:flex-row items-center justify-center gap-3.5 sm:gap-5"
            >
              <div className="flex items-center gap-2.5 text-center sm:text-left">
                <Calendar className="w-4 h-4 text-[#E6A916] shrink-0" />
                <div>
                  <div className="text-xs sm:text-sm font-black uppercase tracking-[0.1em] text-white whitespace-nowrap">
                    2026 DECEMBER 21, 22, 23
                  </div>
                  <div className="text-[11px] font-semibold text-[#F7F3E9]/75">
                    Thaqwa Juma Masjid Ayiroor
                  </div>
                </div>
              </div>

              <span className="hidden sm:block w-[1px] h-9 bg-[#E6A916]/35 shrink-0" />

              <div className="flex items-center gap-2.5 text-center sm:text-left">
                <MapPin className="w-4 h-4 text-[#E6A916] shrink-0" />
                <div className="text-xs font-medium text-[#F7F3E9]/90 leading-snug max-w-[230px]">
                  Venue : Masjidul Liwah, Kandu Bazaar, Puthanpalli, Ayiroor.
                </div>
              </div>
            </motion.div>

            {/* Action Buttons */}
            <motion.div
              variants={fadeInUp}
              className="flex flex-wrap items-center justify-center gap-3.5 pt-1 w-full sm:w-auto"
            >
              <a
                href="#about"
                className="flex-1 sm:flex-initial min-w-[175px] inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#E6A916] hover:bg-[#ffd166] text-[#4B0B16] text-xs sm:text-sm font-black tracking-wide shadow-[0_12px_30px_rgba(230,169,22,0.35)] active:scale-[0.98] transition-all group text-center"
              >
                <span>Explore Festival</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </a>

              <button
                type="button"
                onClick={onOpenTeaser}
                className="flex-1 sm:flex-initial min-w-[175px] inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-full bg-black/25 hover:bg-black/40 border border-[#E6A916]/60 text-white text-xs sm:text-sm font-bold tracking-wide shadow-md active:scale-[0.98] transition-all group cursor-pointer text-center backdrop-blur-xs"
              >
                <span className="w-5 h-5 rounded-full bg-white text-[#6A1020] flex items-center justify-center shadow-2xs group-hover:scale-105 transition-transform">
                  <Play className="w-2.5 h-2.5 fill-current ml-0.5" />
                </span>
                <span>Watch Teaser</span>
              </button>
            </motion.div>
          </motion.div>
        </div>

        {/* Bottom Centered 4-Metric Festival Highlights Strip */}
        <div className="max-w-4xl mx-auto w-full pt-3 pb-2">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6 items-center">
            <div className="flex items-center justify-center gap-3">
              <Trophy className="w-6 h-6 text-[#E6A916] shrink-0" />
              <div className="text-left min-w-0">
                <div className="text-sm sm:text-base font-black text-white leading-tight truncate">
                  {highlights.competitionsDisplay}
                </div>
                <div className="text-[11px] font-medium text-[#F7F3E9]/80">Competitions</div>
              </div>
            </div>

            <div className="flex items-center justify-center gap-3">
              <Users className="w-6 h-6 text-[#E6A916] shrink-0" />
              <div className="text-left min-w-0">
                <div className="text-xs sm:text-sm font-black text-white leading-tight truncate">
                  {highlights.guestsDisplay}
                </div>
                <div className="text-[11px] font-medium text-[#F7F3E9]/80">Guests of Honour</div>
              </div>
            </div>

            <div className="flex items-center justify-center gap-3">
              <Layers className="w-6 h-6 text-[#E6A916] shrink-0" />
              <div className="text-left min-w-0">
                <div className="text-xs sm:text-sm font-black text-white leading-tight truncate">
                  {highlights.sessionsDisplay}
                </div>
                <div className="text-[11px] font-medium text-[#F7F3E9]/80">Academic Sessions</div>
              </div>
            </div>

            <div className="flex items-center justify-center gap-3">
              <Clock className="w-6 h-6 text-[#E6A916] shrink-0" />
              <div className="text-left min-w-0">
                <div className="text-sm sm:text-base font-black text-white leading-tight truncate">
                  {highlights.vibrantDaysDisplay}
                </div>
                <div className="text-[11px] font-medium text-[#F7F3E9]/80">Vibrant Days</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Full-Width Crisp Golden Triple Sinusoidal Wave-Line Base */}
      <GoldenWaveBand />
    </section>
  );
}
