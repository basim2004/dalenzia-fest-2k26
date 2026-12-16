import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Download,
  Sparkles,
  Trophy,
  Crown,
  Layout,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { festivalStore } from '../data/festivalStore';
import ResultPosterStudioPanel from './ResultPosterStudioPanel';

export default function PostersModule({ actorSession = null, portalRole = 'MAIN_ADMIN' } = {}) {
  const [activeSubTab, setActiveSubTab] = useState('result_posters'); // 'result_posters' | 'custom_poster'
  const [posters, setPosters] = useState(() => festivalStore.getPublishedResultPosters());
  const [toast, setToast] = useState(null);

  // Secondary custom announcement poster state
  const [template, setTemplate] = useState('winner_portrait');
  const [compTitle, setCompTitle] = useState('DALENZIA FEST 2K26 · NUEVA ERA');
  const [candidateName, setCandidateName] = useState('');
  const [chestNo, setChestNo] = useState('');
  const [teamName, setTeamName] = useState('NAJMOVA');
  const [position, setPosition] = useState('FIRST PLACE');
  const [points, setPoints] = useState('+5 PTS');
  const [downloading, setDownloading] = useState(false);

  const posterRef = useRef(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3600);
  }, []);

  useEffect(() => {
    const sync = () => {
      setPosters(festivalStore.getPublishedResultPosters());
    };
    sync();
    const unsub = festivalStore.subscribe(sync);
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, []);

  const handleDownloadPoster = async () => {
    setDownloading(true);
    try {
      const htmlToImage = await import('html-to-image');
      if (posterRef.current) {
        const dataUrl = await htmlToImage.toPng(posterRef.current, { quality: 0.95 });
        const link = document.createElement('a');
        link.download = `dalenzia_poster_${chestNo || 'custom'}_${Date.now()}.png`;
        link.href = dataUrl;
        link.click();
      }
    } catch (err) {
      console.error('Failed generating poster PNG', err);
      showToast('Failed generating custom poster PNG.', 'error');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-xl border text-xs font-bold ${
            toast.type === 'error'
              ? 'bg-red-50 text-red-800 border-red-200'
              : 'bg-[#1c1917] text-white border-[#E6A916]/40'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-[#E6A916] shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Module Header & Tab Switcher */}
      <div className="bg-white rounded-3xl border border-stone-200/80 shadow-sm p-5 md:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.2em] text-[#A91F35]">
            <Sparkles className="w-3.5 h-3.5 text-[#E6A916]" />
            DALENZIA FEST 2K26 · POSTERS &amp; TEMPLATES
          </span>
          <h2 className="text-xl md:text-2xl font-serif font-black text-[#1c1917] mt-0.5">
            Official Result Poster &amp; Template Studio
          </h2>
          <p className="text-xs text-stone-500 font-medium mt-0.5">
            Generate 1080 × 1440 px official result posters using the 8 approved DALENZIA templates with live published results.
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 bg-[#F7F3E9] p-1.5 rounded-2xl border border-stone-200/80 self-start lg:self-auto">
          <button
            type="button"
            onClick={() => setActiveSubTab('result_posters')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
              activeSubTab === 'result_posters'
                ? 'bg-[#A91F35] text-white shadow-sm'
                : 'text-stone-600 hover:text-[#A91F35]'
            }`}
          >
            <Trophy className="w-3.5 h-3.5 text-[#E6A916]" />
            <span>Result Posters (8 Templates)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('custom_poster')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
              activeSubTab === 'custom_poster'
                ? 'bg-[#A91F35] text-white shadow-sm'
                : 'text-stone-600 hover:text-[#A91F35]'
            }`}
          >
            <Layout className="w-3.5 h-3.5" />
            <span>Custom Announcement</span>
          </button>
        </div>
      </div>

      {/* Primary View: Official 8-Template Result Poster System */}
      {activeSubTab === 'result_posters' ? (
        <ResultPosterStudioPanel
          posters={posters}
          onToast={showToast}
          actorSession={actorSession}
          portalRole={portalRole}
        />
      ) : (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-serif font-black text-[#1c1917]">
                Custom Announcement Poster
              </h3>
              <p className="text-xs text-stone-500 font-medium">
                Create ad-hoc custom announcement posters with official Dalenzia branding.
              </p>
            </div>

            <button
              onClick={handleDownloadPoster}
              disabled={downloading}
              className="px-6 py-2.5 rounded-xl bg-[#A91F35] hover:bg-[#8B1A2C] text-white text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 shadow-md self-start sm:self-auto cursor-pointer"
            >
              {downloading ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <Download className="w-4 h-4 text-[#E6A916]" />
                  <span>Download High-Res PNG</span>
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Controls Column */}
            <div className="lg:col-span-5 bg-white p-6 rounded-2xl shadow-sm border border-stone-200 space-y-4">
              <h3 className="font-serif font-black text-lg text-[#1c1917] flex items-center gap-2">
                <Layout className="w-4 h-4 text-[#A91F35]" />
                Poster Customizer
              </h3>

              <div className="space-y-1">
                <label className="text-xs font-bold text-stone-700">Template Style</label>
                <select
                  value={template}
                  onChange={(e) => setTemplate(e.target.value)}
                  className="w-full bg-[#FAF7F0] p-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:border-[#A91F35]"
                >
                  <option value="winner_portrait">Winner Laurels Poster (Gold/Crimson)</option>
                  <option value="general_announcement">Festival Announcement</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-stone-700">Programme / Headline</label>
                <input
                  type="text"
                  value={compTitle}
                  onChange={(e) => setCompTitle(e.target.value)}
                  placeholder="Enter programme or announcement title"
                  className="w-full bg-[#FAF7F0] p-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:border-[#A91F35]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-stone-700">Participant / Title Line</label>
                <input
                  type="text"
                  value={candidateName}
                  onChange={(e) => setCandidateName(e.target.value)}
                  placeholder="Enter participant name"
                  className="w-full bg-[#FAF7F0] p-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:border-[#A91F35]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-stone-700">Chest Number</label>
                  <input
                    type="text"
                    value={chestNo}
                    onChange={(e) => setChestNo(e.target.value)}
                    placeholder="e.g. C-101"
                    className="w-full bg-[#FAF7F0] p-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:border-[#A91F35]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-stone-700">Official Team</label>
                  <select
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                    className="w-full bg-[#FAF7F0] p-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:border-[#A91F35]"
                  >
                    <option value="NAJMOVA">NAJMOVA</option>
                    <option value="HIKMORA">HIKMORA</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-stone-700">Position / Label</label>
                  <input
                    type="text"
                    value={position}
                    onChange={(e) => setPosition(e.target.value)}
                    className="w-full bg-[#FAF7F0] p-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:border-[#A91F35]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-stone-700">Points / Note</label>
                  <input
                    type="text"
                    value={points}
                    onChange={(e) => setPoints(e.target.value)}
                    className="w-full bg-[#FAF7F0] p-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:border-[#A91F35]"
                  />
                </div>
              </div>
            </div>

            {/* Right Column: Live Poster Preview Stage */}
            <div className="lg:col-span-7 flex flex-col items-center">
              <div className="text-xs font-bold text-stone-500 mb-2 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#E6A916]" />
                <span>Interactive Live Poster Canvas Preview</span>
              </div>

              <div
                ref={posterRef}
                className="w-full max-w-[440px] aspect-[4/5] bg-gradient-to-b from-[#FFFDF8] via-[#FDF8EC] to-[#F5ECE0] rounded-3xl p-8 border-4 border-[#E6A916] shadow-2xl relative flex flex-col justify-between text-center overflow-hidden"
              >
                <div className="absolute top-3 left-3 text-[#E6A916] text-xl font-serif">✦</div>
                <div className="absolute top-3 right-3 text-[#E6A916] text-xl font-serif">✦</div>
                <div className="absolute bottom-3 left-3 text-[#E6A916] text-xl font-serif">✦</div>
                <div className="absolute bottom-3 right-3 text-[#E6A916] text-xl font-serif">✦</div>

                <div className="space-y-2">
                  <div className="flex items-center justify-center gap-3">
                    <img
                      src="/assets/logo/dalanzia logo (1).png"
                      alt="Dalenzia Logo"
                      className="h-10 w-auto object-contain"
                    />
                    <span className="w-[1px] h-6 bg-[#A91F35]/30" />
                    <img
                      src="/assets/theme/nueva era.png"
                      alt="Nueva Era"
                      className="h-8 w-auto object-contain"
                    />
                  </div>

                  <div className="text-[10px] font-extrabold uppercase tracking-[0.25em] text-[#A91F35] bg-[#A91F35]/10 px-3 py-0.5 rounded-full inline-block">
                    {template === 'general_announcement' ? 'OFFICIAL FESTIVAL ANNOUNCEMENT' : 'OFFICIAL FESTIVAL WINNER'}
                  </div>
                </div>

                <div className="my-auto space-y-4">
                  <div className="w-16 h-16 mx-auto rounded-3xl bg-[#A91F35] text-[#E6A916] border-2 border-[#E6A916] flex items-center justify-center shadow-lg">
                    <Crown className="w-9 h-9" />
                  </div>

                  <div className="space-y-1">
                    {position && (
                      <div className="text-xs font-bold uppercase tracking-widest text-[#E6A916] bg-[#A91F35] px-4 py-1 rounded-full inline-block">
                        {position}
                      </div>
                    )}
                    <h3 className="text-2xl font-serif font-black text-[#1c1917] pt-2">
                      {candidateName || 'DALENZIA FEST 2K26'}
                    </h3>
                    <p className="text-xs font-semibold text-stone-600 font-mono">
                      {chestNo ? `${chestNo} · ` : ''}Team: <span className="text-[#A91F35] font-bold">{teamName}</span>
                    </p>
                  </div>

                  <div className="p-3 bg-white/80 backdrop-blur-sm rounded-2xl border border-amber-300 max-w-xs mx-auto">
                    <div className="text-[11px] font-bold text-stone-700">
                      {compTitle}
                    </div>
                    {points && (
                      <div className="text-sm font-serif font-black text-[#A91F35] pt-0.5">
                        {points}
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-4 border-t border-stone-300 flex items-center justify-between text-[9px] text-stone-500 font-semibold uppercase tracking-wider">
                  <span>Dalenzia Fest 2K26</span>
                  <span>Central Tabulation Council</span>
                  <span>Ayiroor, Kerala</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
