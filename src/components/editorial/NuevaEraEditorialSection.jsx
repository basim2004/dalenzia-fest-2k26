import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { BookOpen, Feather } from 'lucide-react';
import { NUEVA_ERA_EDITORIAL_ARTICLES } from '../../data/nuevaEraEditorialArticles';
import EditorialArticleCard from './EditorialArticleCard';

const EDITORIAL_FILTERS = [
  { id: 'all', label: 'All Essays' },
  {
    id: 'foundation',
    label: 'Reading & Theme',
    ids: ['the-power-of-reading', 'what-is-nueva-era', 'every-second-matters']
  },
  {
    id: 'scholarship',
    label: 'Knowledge & Adab',
    ids: ['knowledge-and-adab', 'thought-inquiry-digital-caution', 'sanad-and-the-screen']
  },
  {
    id: 'action',
    label: 'Youth, Growth & Unity',
    ids: [
      'change-and-youth-perspective',
      'patience-and-inner-transformation',
      'unity-and-knowledge-into-action'
    ]
  }
];

export default function NuevaEraEditorialSection({ onOpenArticle }) {
  const [activeFilter, setActiveFilter] = useState('all');

  const visibleArticles = useMemo(() => {
    if (activeFilter === 'all') return NUEVA_ERA_EDITORIAL_ARTICLES;
    const group = EDITORIAL_FILTERS.find((f) => f.id === activeFilter);
    if (!group?.ids) return NUEVA_ERA_EDITORIAL_ARTICLES;
    return NUEVA_ERA_EDITORIAL_ARTICLES.filter((a) => group.ids.includes(a.id));
  }, [activeFilter]);

  return (
    <section
      id="editorial"
      className="relative bg-[#F7F3E9] py-16 md:py-24 border-t border-[#A91F35]/15 overflow-hidden"
    >
      {/* Subtle warm ambient accent */}
      <div className="pointer-events-none absolute top-20 right-0 w-80 h-80 rounded-full bg-[#E6A916]/10 blur-3xl" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 md:px-8 space-y-10">
        {/* Editorial Magazine Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-3xl mx-auto text-center space-y-3.5"
        >
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-[#A91F35]/20 shadow-2xs">
            <Feather className="w-3.5 h-3.5 text-[#A91F35]" />
            <span className="text-[11px] font-extrabold uppercase tracking-[0.24em] text-[#A91F35]">
              THEME-BASED EDITORIAL & KNOWLEDGE
            </span>
          </div>

          <h2 className="text-3xl sm:text-4xl md:text-5xl font-serif font-bold text-[#1c1917] tracking-tight leading-tight">
            NUEVA ERA – <span className="text-[#A91F35]">THE EDITORIAL</span>
          </h2>

          <p className="text-sm sm:text-base font-serif italic text-[#A91F35] font-semibold">
            Ideas, Knowledge & Perspectives for a New Era.
          </p>

          <p className="text-xs sm:text-sm text-stone-600 max-w-2xl mx-auto leading-relaxed">
            Nine curated essays expanding the reflections, educational values, and cultural insights of the official DALENZIA 2K26 Theme Book — from the power of reading and the discipline of Adab to digital discernment, youth, and unity.
          </p>

          {/* Compact Topic Filter Pills */}
          <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
            {EDITORIAL_FILTERS.map((filter) => {
              const active = filter.id === activeFilter;
              return (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => setActiveFilter(filter.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    active
                      ? 'bg-[#A91F35] text-white shadow-xs'
                      : 'bg-white text-stone-700 border border-[#A91F35]/15 hover:border-[#A91F35] hover:text-[#A91F35]'
                  }`}
                >
                  {filter.label}
                </button>
              );
            })}
          </div>
        </motion.div>

        {/* Asymmetric Cultural Magazine Editorial Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-7">
          {visibleArticles.map((article, idx) => {
            const variant =
              activeFilter === 'all' && idx === 0
                ? 'featured'
                : activeFilter === 'all' && idx === 1
                  ? 'side'
                  : 'standard';

            return (
              <EditorialArticleCard
                key={article.id}
                article={article}
                variant={variant}
                index={idx}
                onSelect={onOpenArticle}
              />
            );
          })}
        </div>

        {/* Editorial Colophon Strip */}
        <div className="pt-4 flex items-center justify-center gap-2 text-xs font-semibold text-stone-500">
          <BookOpen className="w-3.5 h-3.5 text-[#E6A916]" />
          <span>
            Grounded in the official 20-page DALENZIA 2K26 NUEVA ERA Theme Book · Dalailussunna Dars, Ayiroor
          </span>
        </div>
      </div>
    </section>
  );
}
