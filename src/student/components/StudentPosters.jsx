import React, { useState, useEffect } from 'react';
import { Trophy, Sparkles } from 'lucide-react';
import { festivalStore } from '../../admin/data/festivalStore';
import OfficialResultPosterGrid from '../../components/OfficialResultPosterGrid';

export default function StudentPosters({ studentSession }) {
  const [myPosters, setMyPosters] = useState(() =>
    studentSession ? festivalStore.getStudentPublishedResultPosters(studentSession) : []
  );

  useEffect(() => {
    if (!studentSession) {
      setMyPosters([]);
      return undefined;
    }
    const sync = () => {
      setMyPosters(festivalStore.getStudentPublishedResultPosters(studentSession));
    };
    sync();
    const unsub = festivalStore.subscribe(sync);
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, [studentSession]);

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-stone-200/90 shadow-2xs">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-[#A91F35] mb-1">
            <Sparkles className="w-3.5 h-3.5 text-[#E6A916]" />
            <span>Personal Result Posters · 1080 × 1440 px</span>
          </div>
          <h2 className="text-xl font-serif font-black text-stone-900">
            My Result Posters
          </h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Official result posters for published competitions in which you secured a position. View and download in full 1080 × 1440 px resolution.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#E6A916]/20 text-[#A91F35] font-extrabold text-xs shrink-0">
          <Trophy className="w-3.5 h-3.5" />
          <span>{myPosters.length} {myPosters.length === 1 ? 'Poster' : 'Posters'}</span>
        </span>
      </div>

      {/* Strictly Student-Scoped Official Result Posters */}
      <OfficialResultPosterGrid
        posters={myPosters}
        emptyTitle="No Personal Result Posters Published Yet"
        emptyDescription="When an official result is published for a competition you won, your personalized 1080 × 1440 px DALENZIA 2K26 result poster will appear here automatically."
      />
    </div>
  );
}
