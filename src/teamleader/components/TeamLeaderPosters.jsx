import React, { useState, useEffect, useMemo } from 'react';
import { Download, Trophy } from 'lucide-react';
import { festivalStore } from '../../admin/data/festivalStore';
import OfficialResultPosterGrid from '../../components/OfficialResultPosterGrid';

export default function TeamLeaderPosters({ teamId, leaderSession }) {
  const teamKey = teamId || leaderSession?.teamId || leaderSession?.teamName || '';
  const teamDisplayName = useMemo(() => {
    const norm = festivalStore._normalizeTeamKey
      ? festivalStore._normalizeTeamKey(teamKey)
      : String(leaderSession?.teamName || teamKey || 'Your Team');
    return norm || 'Your Team';
  }, [teamKey, leaderSession?.teamName]);

  const [posters, setPosters] = useState(() => festivalStore.getPosters());
  const [teamResultPosters, setTeamResultPosters] = useState(() =>
    festivalStore.getTeamPublishedResultPosters(teamKey)
  );
  const [activeTab, setActiveTab] = useState('results'); // 'results' | 'general'

  useEffect(() => {
    const sync = () => {
      setPosters(festivalStore.getPosters());
      setTeamResultPosters(festivalStore.getTeamPublishedResultPosters(teamKey));
    };
    sync();
    const unsub = festivalStore.subscribe(sync);
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, [teamKey]);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-stone-200 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-black uppercase text-[#A91F35] bg-[#A91F35]/10 px-2.5 py-0.5 rounded-full">
              {teamDisplayName} · Official Result Posters
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-serif font-black text-stone-900 tracking-tight">
            Team Result Posters &amp; Downloads
          </h2>
          <p className="text-xs text-stone-500 max-w-xl mt-0.5">
            Automatically updated 1080 × 1440 px official result posters for published programmes won by <strong>{teamDisplayName}</strong>.
          </p>
        </div>

        {/* Tab Toggle */}
        <div className="bg-[#F7F3E9] p-1.5 rounded-2xl border border-stone-200 flex items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('results')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
              activeTab === 'results' ? 'bg-[#A91F35] text-white shadow-xs' : 'text-stone-700 hover:text-stone-900'
            }`}
          >
            <Trophy className="w-3.5 h-3.5 text-[#E6A916]" />
            <span>Team Result Posters ({teamResultPosters.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('general')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'general' ? 'bg-[#A91F35] text-white shadow-xs' : 'text-stone-700 hover:text-stone-900'
            }`}
          >
            Festival Circulars ({posters.length})
          </button>
        </div>
      </div>

      {/* Content */}
      {activeTab === 'results' ? (
        <OfficialResultPosterGrid
          posters={teamResultPosters}
          emptyTitle={`No Published Result Posters for ${teamDisplayName} Yet`}
          emptyDescription="Whenever an official competition result featuring your team is verified and published, its 1080 × 1440 px result poster will appear here automatically."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {posters.length === 0 ? (
            <div className="col-span-full p-12 text-center text-xs text-stone-500 bg-white rounded-3xl border border-stone-200">
              No festival circular posters uploaded yet.
            </div>
          ) : (
            posters.map((p) => (
              <div
                key={p.id}
                className="bg-white rounded-3xl border border-stone-200 overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div className="aspect-16/9 bg-stone-100 flex items-center justify-center relative overflow-hidden">
                  <img
                    src={p.previewUrl || p.fileUrl || '/assets/dalenzia_fest_logo.png'}
                    alt={p.title}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      e.target.src = '/assets/dalenzia_fest_logo.png';
                    }}
                  />
                </div>

                <div className="p-4 space-y-1">
                  <div className="text-[10px] font-black uppercase text-[#A91F35]">{p.category}</div>
                  <h3 className="font-bold text-stone-900 text-sm">{p.title}</h3>
                  <div className="text-[10px] text-stone-500 font-mono">Format: {p.format || 'High Res PNG'}</div>
                </div>

                <div className="p-4 border-t border-stone-100 flex items-center justify-between">
                  <a
                    href={p.fileUrl || '/assets/dalenzia_fest_logo.png'}
                    download={`${p.title || 'poster'}.png`}
                    className="w-full py-2 rounded-xl bg-[#A91F35] hover:bg-[#8e192c] text-white text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Poster</span>
                  </a>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
