import React, { useRef, useState, useEffect } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Play, Sparkles } from 'lucide-react';
import OfficialFestivalDateVenue from './OfficialFestivalDateVenue';

// Responsive & Lightweight Golden Sand Particles Canvas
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
    const count = isMobile ? 32 : 64;
    const particles = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      size: Math.random() * 2 + 0.8,
      speedY: Math.random() * 0.55 + 0.18,
      speedX: (Math.random() - 0.5) * 0.22,
      opacity: Math.random() * 0.5 + 0.18,
      driftAngle: Math.random() * Math.PI * 2,
    }));

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      particles.forEach((p) => {
        p.driftAngle += 0.014;
        p.y += p.speedY;
        p.x += p.speedX + Math.sin(p.driftAngle) * 0.3;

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

  // Pause animated canvas rendering visibility when scrolled off-screen or tab is backgrounded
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
    hidden: { opacity: 0, y: 20 },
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
      className="relative min-h-[calc(100svh-72px)] flex items-center bg-[#F7F3E9] overflow-hidden py-8 sm:py-10 lg:py-12"
    >
      {/* Subtle Editorial Heritage Background Layers */}
      <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden">
        <div className="absolute -top-24 -left-24 w-[420px] sm:w-[620px] h-[420px] sm:h-[620px] bg-[#E6A916]/10 rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-0 w-[440px] sm:w-[680px] h-[440px] sm:h-[680px] bg-[#A91F35]/8 rounded-full blur-3xl" />

        {/* Soft geometric rings behind artwork card */}
        <div className="hidden lg:block absolute right-[6%] top-1/2 -translate-y-1/2 w-[560px] h-[560px] rounded-full border border-[#E6A916]/20" />
        <div className="hidden lg:block absolute right-[6%] top-1/2 -translate-y-1/2 w-[450px] h-[450px] rounded-full border border-dashed border-[#A91F35]/15" />

        {/* Subtle mandala watermark on left background */}
        <img
          src="/assets/mandala.png"
          alt=""
          aria-hidden="true"
          className="hidden md:block absolute -left-36 bottom-0 w-[440px] h-[440px] opacity-[0.06] object-contain"
        />

        {!shouldReduceMotion && (
          <div className="absolute inset-0">
            <GoldenSandCanvas />
          </div>
        )}
      </div>

      {/* Main Responsive Grid: Left Editorial Intro & Actions | Right Original NUEVA ERA Artwork */}
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* Left Column: Editorial Headline, Dates, Venue & Buttons */}
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          animate="show"
          className="lg:col-span-6 xl:col-span-7 flex flex-col items-start text-left space-y-5 sm:space-y-6"
        >
          {/* Official Eyebrow Badge */}
          <motion.div
            variants={fadeInUp}
            className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-1.5 rounded-full bg-white/90 border border-[#A91F35]/20 text-[#A91F35] text-[10px] sm:text-xs font-black tracking-[0.14em] uppercase shadow-2xs"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#E6A916] shrink-0" />
            <span>DALAILUSSUNNA DARS PRESENTS · 2K26 EDITION</span>
          </motion.div>

          {/* Main Editorial Headline & Subtitle */}
          <motion.div variants={fadeInUp} className="space-y-3">
            <h1 className="text-3xl sm:text-4xl md:text-5xl xl:text-[54px] font-serif font-black tracking-tight text-[#1c1917] leading-[1.08] max-w-2xl">
              A New Era of Ideas, Learning and Creative Expression
            </h1>
            <div className="flex items-center gap-3 pt-0.5">
              <span className="h-[2px] w-9 bg-[#E6A916] rounded-full" />
              <p className="text-sm sm:text-lg font-serif font-bold text-[#A91F35] tracking-wide">
                Three Days, One Era
              </p>
            </div>
          </motion.div>

          {/* Official Date & Venue Card */}
          <motion.div
            variants={fadeInUp}
            className="w-full max-w-lg rounded-2xl bg-white/85 backdrop-blur-xs border border-[#A91F35]/15 px-4 sm:px-5 py-3.5 sm:py-4 shadow-xs"
          >
            <OfficialFestivalDateVenue align="left" size="md" />
          </motion.div>

          {/* Primary Action Buttons */}
          <motion.div
            variants={fadeInUp}
            className="flex flex-wrap items-center gap-3 pt-1 w-full sm:w-auto"
          >
            <a
              href="#about"
              className="flex-1 sm:flex-initial min-w-[165px] inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-[#A91F35] hover:bg-[#8d182b] text-white text-xs sm:text-sm font-bold tracking-wide shadow-md hover:shadow-lg active:scale-[0.98] transition-all group text-center"
            >
              <span>Explore Festival</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </a>

            <button
              type="button"
              onClick={onOpenTeaser}
              className="flex-1 sm:flex-initial min-w-[165px] inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-full bg-white hover:bg-[#FAF6EE] border border-[#A91F35]/25 text-[#A91F35] text-xs sm:text-sm font-bold tracking-wide shadow-xs hover:shadow-sm active:scale-[0.98] transition-all group cursor-pointer text-center"
            >
              <span className="w-5 h-5 rounded-full bg-[#A91F35] text-white flex items-center justify-center shadow-2xs group-hover:scale-105 transition-transform">
                <Play className="w-2.5 h-2.5 fill-current ml-0.5" />
              </span>
              <span>Watch Teaser</span>
            </button>
          </motion.div>

          {/* Subtle Editorial Theme Footnote */}
          <motion.p
            variants={fadeInUp}
            className="text-[11px] sm:text-xs font-semibold text-stone-500 tracking-wide"
          >
            DALENZIA FEST 2K26 · Second Edition · Interactive NUEVA ERA Art Edition
          </motion.p>
        </motion.div>

        {/* Right Column: Original 9:16 NUEVA ERA Theme Artwork Card (Uncropped, Unaltered) */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-6 xl:col-span-5 flex items-center justify-center w-full"
        >
          <div className="relative w-full max-w-[320px] sm:max-w-[360px] lg:max-w-[370px] xl:max-w-[395px]">
            {/* Warm Golden Halo behind Card */}
            <div className="absolute -inset-3 rounded-[36px] bg-gradient-to-br from-[#E6A916]/25 via-transparent to-[#A91F35]/20 blur-xl pointer-events-none" />

            {/* Clean Light Editorial Frame around Unaltered 9:16 Theme Artwork */}
            <div className="relative bg-white p-2 sm:p-2.5 rounded-[28px] sm:rounded-[32px] border border-[#A91F35]/15 shadow-[0_24px_60px_rgba(169,31,53,0.18)]">
              <div className="relative w-full aspect-[9/16] rounded-[20px] sm:rounded-[24px] overflow-hidden bg-[#4a0f18]">
                {/* High-Priority Official Fallback / Reduced-Motion Artwork */}
                <img
                  src="/assets/home-hero/nueva_era_poster.jpg"
                  alt="DALENZIA FEST 2K26 – NUEVA ERA Official Theme Artwork"
                  fetchPriority="high"
                  className="absolute inset-0 w-full h-full object-contain block select-none"
                />

                {/* Original Self-Contained Interactive Animated NUEVA ERA Artwork */}
                {!shouldReduceMotion && (
                  <iframe
                    src="/assets/home-hero/nueva_era_hero.html"
                    title="DALENZIA FEST 2K26 – NUEVA ERA Interactive Theme Artwork"
                    loading="eager"
                    allow="autoplay"
                    onLoad={() => setHeroFrameLoaded(true)}
                    className={`relative z-10 w-full h-full border-0 transition-opacity duration-500 ${
                      heroFrameLoaded && isInView && !isTabHidden ? 'opacity-100' : 'opacity-0 pointer-events-none'
                    }`}
                  />
                )}
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
