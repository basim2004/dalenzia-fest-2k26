import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Clock,
  Feather,
  Quote,
  Share2,
  ChevronRight
} from 'lucide-react';
import { NUEVA_ERA_EDITORIAL_ARTICLES } from '../../data/nuevaEraEditorialArticles';

export default function EditorialArticlePage({ article, onBackToEditorial, onSelectArticle }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [article?.slug]);

  if (!article) return null;

  const isIllustrated = article.image?.mode === 'illustrated';
  const relatedArticles = (article.relatedIds || [])
    .map((id) => NUEVA_ERA_EDITORIAL_ARTICLES.find((a) => a.id === id))
    .filter(Boolean);

  const handleShare = () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}#editorial/${article.slug}`;
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(shareUrl).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2200);
      }).catch(() => {});
    }
  };

  return (
    <article className="min-h-screen bg-[#F7F3E9] text-[#1c1917] pt-24 pb-20">
      {/* Top Editorial Navigation Bar */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 mb-6 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToEditorial}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-[#A91F35]/20 text-xs font-bold text-[#A91F35] hover:bg-[#A91F35] hover:text-white transition-colors shadow-2xs cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Editorial</span>
        </button>

        <button
          type="button"
          onClick={handleShare}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-[#A91F35]/15 text-xs font-bold text-stone-700 hover:border-[#A91F35] hover:text-[#A91F35] transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>Link Copied</span>
            </>
          ) : (
            <>
              <Share2 className="w-3.5 h-3.5" />
              <span>Share Article</span>
            </>
          )}
        </button>
      </div>

      {/* Main Editorial Reading Sheet */}
      <motion.div
        key={article.slug}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="max-w-4xl mx-auto px-4 sm:px-6"
      >
        <div className="bg-white rounded-3xl border border-[#A91F35]/15 shadow-sm overflow-hidden">
          {/* Article Header */}
          <header className="px-6 sm:px-10 md:px-12 pt-8 sm:pt-11 pb-7 border-b border-[#A91F35]/10 space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
              <span className="px-3 py-1 rounded-full bg-[#A91F35] text-white uppercase tracking-wider text-[10px]">
                {article.category}
              </span>
              <span className="px-3 py-1 rounded-full bg-[#F7F3E9] text-[#A91F35] border border-[#E6A916]/40 text-[10px]">
                {article.themeBookRef}
              </span>
              <span className="inline-flex items-center gap-1 text-stone-500 font-semibold ml-1">
                <Clock className="w-3.5 h-3.5 text-[#E6A916]" />
                {article.readTime}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl md:text-4xl font-serif font-bold text-[#1c1917] leading-tight tracking-tight">
              {article.title}
            </h1>

            <p className="text-base sm:text-lg font-serif italic text-stone-600 leading-relaxed">
              {article.subtitle}
            </p>

            <p className="text-sm sm:text-base text-stone-700 leading-relaxed pt-1">
              {article.introduction}
            </p>
          </header>

          {/* Featured Editorial Photograph / Artwork */}
          <figure className="border-b border-[#A91F35]/10 bg-[#FAF7F0]">
            <div
              className={`relative w-full aspect-[16/9] overflow-hidden ${
                isIllustrated
                  ? `bg-gradient-to-br ${article.image.backdrop || 'from-[#6B1020] via-[#8E182B] to-[#C67B14]'}`
                  : 'bg-[#F7F3E9]'
              }`}
            >
              <img
                src={article.image.url}
                alt={article.title}
                style={
                  !isIllustrated && article.image.objectPosition
                    ? { objectPosition: article.image.objectPosition }
                    : undefined
                }
                className={`w-full h-full ${
                  isIllustrated ? 'object-contain p-8 sm:p-12' : 'object-cover'
                }`}
              />
            </div>
            <figcaption className="px-6 sm:px-10 md:px-12 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-stone-600">
              <span>{article.image.caption}</span>
              <span className="shrink-0 text-[11px] font-semibold text-[#A91F35]">
                {article.image.credit}
              </span>
            </figcaption>
          </figure>

          {/* Body Reading Column */}
          <div className="px-6 sm:px-10 md:px-12 py-8 sm:py-11 space-y-8">
            {/* Authentic Theme Book Pull-Quote */}
            {article.quote && (
              <blockquote className="rounded-2xl bg-[#F7F3E9] border-l-4 border-[#A91F35] p-5 sm:p-6 space-y-2.5">
                <div className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#A91F35]">
                  <Quote className="w-3.5 h-3.5 text-[#E6A916]" />
                  <span>From the NUEVA ERA Theme Book</span>
                </div>
                {article.quote.arabic && (
                  <p
                    dir="rtl"
                    className="text-lg sm:text-xl font-serif font-bold text-[#1c1917] leading-relaxed"
                  >
                    {article.quote.arabic}
                  </p>
                )}
                {article.quote.malayalam && (
                  <p className="text-sm sm:text-base font-semibold text-[#A91F35] leading-relaxed">
                    “{article.quote.malayalam}”
                  </p>
                )}
                {article.quote.translation && (
                  <p className="text-xs sm:text-sm italic text-stone-700 leading-relaxed">
                    {article.quote.translation}
                  </p>
                )}
                <footer className="text-[11px] font-bold text-stone-500 pt-1">
                  — {article.quote.reference}
                </footer>
              </blockquote>
            )}

            {/* Editorial Sections */}
            <div className="space-y-8">
              {article.sections.map((section, idx) => (
                <section key={idx} className="space-y-3.5">
                  <h2 className="text-xl sm:text-2xl font-serif font-bold text-[#1c1917] tracking-tight">
                    {section.heading}
                  </h2>
                  {section.paragraphs.map((para, pIdx) => (
                    <p
                      key={pIdx}
                      className="whitespace-pre-line text-sm sm:text-[15.5px] text-stone-700 leading-[1.85]"
                    >
                      {para}
                    </p>
                  ))}
                </section>
              ))}
            </div>

            {/* Editorial Reflection / Key Takeaway */}
            {article.keyTakeaway && (
              <div className="rounded-2xl bg-gradient-to-r from-[#F7F3E9] to-[#FBF8F1] border border-[#E6A916]/45 p-5 sm:p-6 flex items-start gap-3.5">
                <div className="w-9 h-9 rounded-xl bg-[#A91F35] text-[#E6A916] flex items-center justify-center shrink-0 mt-0.5">
                  <Feather className="w-4 h-4" />
                </div>
                <div className="space-y-1">
                  <div className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#A91F35]">
                    Editorial Reflection
                  </div>
                  <p className="text-sm font-medium text-[#1c1917] leading-relaxed">
                    {article.keyTakeaway}
                  </p>
                </div>
              </div>
            )}

            {/* Bottom Back Action */}
            <div className="pt-6 border-t border-[#A91F35]/10 flex items-center justify-between flex-wrap gap-3">
              <button
                type="button"
                onClick={onBackToEditorial}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#A91F35] hover:bg-[#8E182B] text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Editorial</span>
              </button>

              <span className="text-xs text-stone-500 font-medium">
                DALENZIA FEST 2K26 · NUEVA ERA – THE EDITORIAL
              </span>
            </div>
          </div>
        </div>

        {/* Related Articles */}
        {relatedArticles.length > 0 && (
          <section className="mt-12 space-y-5">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#A91F35]">
                  CONTINUE READING
                </span>
                <h3 className="text-xl sm:text-2xl font-serif font-bold text-[#1c1917]">
                  Related Editorial Articles
                </h3>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {relatedArticles.map((rel) => {
                const relIllustrated = rel.image?.mode === 'illustrated';
                return (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => onSelectArticle?.(rel)}
                    className="group text-left bg-white rounded-2xl border border-[#A91F35]/15 hover:border-[#E6A916]/60 shadow-2xs hover:shadow-md transition-all overflow-hidden flex flex-col cursor-pointer"
                  >
                    <div
                      className={`aspect-[16/10] w-full overflow-hidden ${
                        relIllustrated
                          ? `bg-gradient-to-br ${rel.image.backdrop || 'from-[#6B1020] to-[#C67B14]'}`
                          : 'bg-[#F7F3E9]'
                      }`}
                    >
                      <img
                        src={rel.image.url}
                        alt={rel.title}
                        loading="lazy"
                        className={`w-full h-full group-hover:scale-105 transition-transform duration-500 ${
                          relIllustrated ? 'object-contain p-4' : 'object-cover'
                        }`}
                      />
                    </div>
                    <div className="p-4 flex-1 flex flex-col justify-between space-y-2.5">
                      <div className="space-y-1.5">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#A91F35]">
                          {rel.category}
                        </span>
                        <h4 className="font-serif font-bold text-sm text-[#1c1917] group-hover:text-[#A91F35] transition-colors line-clamp-2 leading-snug">
                          {rel.title}
                        </h4>
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-bold text-[#A91F35] pt-1">
                        <span className="inline-flex items-center gap-1">
                          <BookOpen className="w-3 h-3" />
                          Read Article
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </motion.div>
    </article>
  );
}
