import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { BookOpen, ChevronRight, Clock } from 'lucide-react';

export default function EditorialArticleCard({
  article,
  variant = 'standard', // 'featured' | 'side' | 'standard'
  index = 0,
  onSelect
}) {
  const shouldReduceMotion = useReducedMotion();
  const isFeatured = variant === 'featured';
  const isIllustrated = article.image?.mode === 'illustrated';

  return (
    <motion.article
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.55, delay: Math.min(index * 0.06, 0.3), ease: [0.16, 1, 0.3, 1] }}
      whileHover={shouldReduceMotion ? {} : { y: -4 }}
      className={`group flex flex-col justify-between bg-white rounded-3xl border border-[#A91F35]/15 shadow-xs hover:shadow-lg hover:border-[#E6A916]/60 transition-all duration-300 overflow-hidden ${
        isFeatured ? 'md:col-span-2 lg:col-span-2' : ''
      }`}
    >
      <div>
        {/* Editorial Visual Header */}
        <div
          onClick={() => onSelect?.(article)}
          role="button"
          tabIndex={0}
          aria-label={`Read ${article.title}`}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelect?.(article);
            }
          }}
          className={`relative overflow-hidden cursor-pointer ${
            isFeatured ? 'aspect-[16/9] sm:aspect-[16/9]' : 'aspect-[16/10]'
          } ${
            isIllustrated
              ? `bg-gradient-to-br ${article.image.backdrop || 'from-[#6B1020] via-[#8E182B] to-[#C67B14]'}`
              : 'bg-[#F7F3E9]'
          }`}
        >
          <img
            src={article.image.url}
            alt={article.title}
            loading="lazy"
            style={
              !isIllustrated && article.image.objectPosition
                ? { objectPosition: article.image.objectPosition }
                : undefined
            }
            className={`w-full h-full transition-transform duration-700 ease-out group-hover:scale-105 ${
              isIllustrated ? 'object-contain p-6 sm:p-8' : 'object-cover'
            }`}
          />

          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent pointer-events-none" />

          {/* Top Badges: Category & Theme Book Reference */}
          <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2">
            <span className="px-3 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-[#A91F35] text-white shadow-sm">
              {article.category}
            </span>
            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-black/55 backdrop-blur-xs text-[#F7F3E9] border border-white/15">
              {article.themeBookRef}
            </span>
          </div>

          {/* Bottom Strip: Visual Credit & Reading Time */}
          <div className="absolute bottom-3 left-3.5 right-3.5 flex items-center justify-between gap-2 text-[10px] text-white/85">
            <span className="truncate font-medium bg-black/35 px-2 py-0.5 rounded backdrop-blur-xs">
              {article.image.credit}
            </span>
            <span className="shrink-0 inline-flex items-center gap-1 font-bold text-[#E6A916]">
              <Clock className="w-3 h-3" />
              {article.readTime}
            </span>
          </div>
        </div>

        {/* Card Text Body */}
        <div className={`${isFeatured ? 'p-6 sm:p-8' : 'p-5 sm:p-6'} space-y-2.5`}>
          <div className="text-[11px] font-bold text-[#A91F35] uppercase tracking-wider flex items-center gap-1.5">
            <span>{article.issueTag}</span>
            <span className="text-stone-300">•</span>
            <span className="text-stone-500">NUEVA ERA Editorial</span>
          </div>

          <h4
            onClick={() => onSelect?.(article)}
            className={`font-serif font-bold text-[#1c1917] group-hover:text-[#A91F35] transition-colors leading-snug cursor-pointer ${
              isFeatured ? 'text-xl sm:text-2xl lg:text-[26px]' : 'text-lg sm:text-xl'
            }`}
          >
            {article.title}
          </h4>

          <p className="text-xs font-serif italic text-stone-500 line-clamp-2">
            {article.subtitle}
          </p>

          <p
            className={`text-xs sm:text-sm text-stone-600 leading-relaxed ${
              isFeatured ? 'line-clamp-3' : 'line-clamp-3'
            }`}
          >
            {article.excerpt}
          </p>
        </div>
      </div>

      {/* Card Footer CTA */}
      <div className={`${isFeatured ? 'px-6 sm:px-8 pb-6 sm:pb-7' : 'px-5 sm:px-6 pb-5 sm:pb-6'} pt-0 mt-auto`}>
        <button
          type="button"
          onClick={() => onSelect?.(article)}
          className="w-full py-2.5 px-4 rounded-2xl bg-[#F7F3E9] hover:bg-[#A91F35] text-[#A91F35] hover:text-white font-bold text-xs flex items-center justify-between transition-all duration-200 border border-[#A91F35]/20 hover:border-[#A91F35] cursor-pointer group/btn"
        >
          <span className="inline-flex items-center gap-2">
            <BookOpen className="w-3.5 h-3.5 text-[#A91F35] group-hover/btn:text-white transition-colors" />
            Read Full Article
          </span>
          <ChevronRight className="w-4 h-4 text-stone-400 group-hover/btn:text-white group-hover/btn:translate-x-1 transition-all" />
        </button>
      </div>
    </motion.article>
  );
}
