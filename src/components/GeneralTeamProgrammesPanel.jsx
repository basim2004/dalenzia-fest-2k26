import React, { useState, useMemo } from 'react';
import {
  Users,
  UserCheck,
  ShieldCheck,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Eye,
  Plus,
  Sparkles,
  BookOpen,
  Mic
} from 'lucide-react';
import { festivalStore } from '../admin/data/festivalStore';

export default function GeneralTeamProgrammesPanel({
  teamSnapshots = [],
  searchQuery = '',
  canSyncOfficial = false,
  actorSession = null,
  onInspectTeamRoster,
  onOpenTeamEnroll,
  onAfterSync
}) {
  const [selectedTeamView, setSelectedTeamView] = useState('all'); // 'all' | 'team-2' (HIKMORA) | 'team-1' (NAJMOVA)
  const [syncing, setSyncing] = useState(false);
  const [syncBanner, setSyncBanner] = useState(null);

  const visibleTeams = useMemo(() => {
    const q = String(searchQuery || '').trim().toLowerCase();
    return (teamSnapshots || [])
      .filter((t) => selectedTeamView === 'all' || t.teamId === selectedTeamView)
      .map((team) => {
        if (!q) return team;
        const matchProg = (p) =>
          String(p.title || p.name || '').toLowerCase().includes(q) ||
          String(p.code || '').toLowerCase().includes(q) ||
          (p.teamParticipants || []).some(
            (pt) =>
              String(pt.name || '').toLowerCase().includes(q) ||
              String(pt.chestNo || '').toLowerCase().includes(q)
          );
        const offStage = (team.offStage || []).filter(matchProg);
        const onStage = (team.onStage || []).filter(matchProg);
        return {
          ...team,
          offStage,
          onStage
        };
      });
  }, [teamSnapshots, selectedTeamView, searchQuery]);

  const handleSyncOfficialGeneral = async () => {
    if (!canSyncOfficial || syncing) return;
    setSyncing(true);
    setSyncBanner(null);
    try {
      const actor = actorSession || { role: 'MAIN_ADMIN', name: 'Main Admin' };
      const res = await festivalStore.syncOfficialGeneralTeamEnrollments(actor);
      setSyncBanner({
        type: res.errors?.length ? 'warning' : 'success',
        text: `Official General Programmes synced: ${res.addedCount} added, ${res.preservedCount} preserved, ${res.removedCount} updated (${res.totalOfficialRecords} verified HIKMORA & NAJMOVA entries). Regular student competitions remain untouched.`
      });
      if (onAfterSync) onAfterSync(res);
    } catch (err) {
      setSyncBanner({
        type: 'error',
        text: err?.message || 'Failed to sync official General Programme enrollments.'
      });
    } finally {
      setSyncing(false);
    }
  };

  const renderProgrammeRow = (prog, team) => {
    const isCrimson = team.teamId === 'team-2';
    const accentBadge = isCrimson
      ? 'bg-[#A91F35]/10 text-[#A91F35] border-[#A91F35]/25'
      : 'bg-[#E6A916]/20 text-[#8A5A00] border-[#E6A916]/45';

    return (
      <div
        key={`${team.teamId}-${prog.id}`}
        className="rounded-2xl bg-white border border-stone-200/90 p-3.5 sm:p-4 space-y-2.5 hover:border-stone-300 transition-all shadow-2xs"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-stone-100 text-stone-700">
                {prog.code}
              </span>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  prog.isTalkMaster
                    ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                    : prog.isGroup
                    ? accentBadge
                    : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                }`}
              >
                {prog.isTalkMaster
                  ? 'Talk Master · 2 Team Entries'
                  : prog.isGroup
                  ? 'Group · Leader Only (15/10/5)'
                  : 'Individual (5/3/1)'}
              </span>
            </div>
            <h5 className="text-sm font-bold text-stone-900 mt-1">{prog.title || prog.name}</h5>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onOpenTeamEnroll && (
              <button
                type="button"
                onClick={() => onOpenTeamEnroll(prog, team.teamId)}
                className="px-2.5 py-1.5 rounded-xl bg-stone-50 hover:bg-stone-100 border border-stone-200 text-[11px] font-bold text-stone-700 inline-flex items-center gap-1 cursor-pointer"
                title={`Enroll ${team.name} participant`}
              >
                <Plus className="w-3 h-3" />
                <span>Enroll</span>
              </button>
            )}
            {onInspectTeamRoster && (
              <button
                type="button"
                onClick={() => onInspectTeamRoster(prog, team.teamId)}
                className="px-2.5 py-1.5 rounded-xl text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shadow-2xs"
                style={{ backgroundColor: team.colorHex }}
                title={`View ${team.name} Enrolled Students`}
              >
                <Eye className="w-3 h-3" />
                <span>Enrolled ({prog.teamParticipants.length})</span>
              </button>
            )}
          </div>
        </div>

        {/* Strictly Team-Scoped Enrollment Display */}
        <div className="pt-2 border-t border-stone-100">
          {prog.isTalkMaster ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(prog.talkMasterTeams || []).map((slot) => (
                <div
                  key={slot.entryIndex}
                  className="rounded-xl bg-stone-50 border border-stone-200/80 px-3 py-2 text-xs"
                >
                  <div className="font-bold text-[10px] uppercase tracking-wider text-stone-500">
                    {team.name} — {slot.label}
                  </div>
                  {slot.members.length === 0 ? (
                    <div className="text-[11px] text-stone-400 italic mt-0.5">Not assigned yet</div>
                  ) : (
                    <div className="font-semibold text-stone-900 mt-0.5">
                      {slot.members.map((m) => `${m.name} (${m.chestNo})`).join(' & ')}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : prog.isGroup ? (
            prog.groupLeader ? (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-stone-50 rounded-xl px-3 py-2 border border-stone-200/70">
                <span className="font-semibold text-stone-800 inline-flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5" style={{ color: team.colorHex }} />
                  Group Leader:{' '}
                  <strong>{prog.groupLeader.leaderName || prog.groupLeader.name}</strong>
                </span>
                <span className="font-mono text-[11px] text-stone-500">
                  {prog.groupLeader.leaderChestNo || prog.groupLeader.chestNo} • 1 Team Entry
                </span>
              </div>
            ) : (
              <div className="text-[11px] text-stone-400 italic">No Group Leader enrolled for {team.name}.</div>
            )
          ) : prog.teamParticipants.length === 0 ? (
            <div className="text-[11px] text-stone-400 italic">
              No Individual participants enrolled for {team.name}.
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {prog.teamParticipants.map((pt) => (
                <span
                  key={pt.studentId}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-stone-50 border border-stone-200 text-[11px] font-semibold text-stone-800"
                >
                  <span>{pt.name}</span>
                  <span className="font-mono text-[10px] text-stone-500">({pt.chestNo})</span>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Header & Team Selector Bar */}
      <div className="rounded-3xl bg-[#FAF7F0] border border-[#E6A916]/40 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#A91F35]">
            <Sparkles className="w-3.5 h-3.5 text-[#E6A916]" />
            <span>Team-Wise General Programmes · Strict Team Separation</span>
          </div>
          <h3 className="text-base sm:text-lg font-serif font-black text-stone-900">
            HIKMORA (حكمة) &amp; NAJMOVA (نجم) — General Programme Enrollments
          </h3>
          <p className="text-xs text-stone-600">
            Group Items use 1 Group Leader per team (points counted once). Individual Items list team-specific scholars. Talk Master Arabic maintains 2 separate team entries per official team.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-stone-200">
            {[
              { id: 'all', label: 'Both Teams' },
              { id: 'team-2', label: '🔥 HIKMORA' },
              { id: 'team-1', label: '🏆 NAJMOVA' }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedTeamView(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  selectedTeamView === tab.id
                    ? tab.id === 'team-1'
                      ? 'bg-[#E6A916] text-[#4B0B16]'
                      : 'bg-[#A91F35] text-white'
                    : 'text-stone-600 hover:bg-stone-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {canSyncOfficial && (
            <button
              type="button"
              onClick={handleSyncOfficialGeneral}
              disabled={syncing}
              className="px-3.5 py-2 rounded-xl bg-[#A91F35] hover:bg-[#8E182B] text-white text-xs font-bold shadow-xs inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'Syncing to Firebase...' : 'Sync Official Team Lists'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Sync Result Banner */}
      {syncBanner && (
        <div
          className={`rounded-2xl px-4 py-3 border text-xs font-bold flex items-center gap-2 ${
            syncBanner.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-800'
              : syncBanner.type === 'warning'
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          {syncBanner.type === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{syncBanner.text}</span>
        </div>
      )}

      {/* Two Strictly Separated Official Team Sections */}
      <div className={`grid grid-cols-1 ${selectedTeamView === 'all' ? 'xl:grid-cols-2' : ''} gap-6`}>
        {visibleTeams.map((team) => {
          const isCrimson = team.teamId === 'team-2';
          return (
            <div
              key={team.teamId}
              className="rounded-3xl border-2 overflow-hidden bg-stone-50/60 shadow-sm"
              style={{ borderColor: isCrimson ? 'rgba(169, 31, 53, 0.35)' : 'rgba(230, 169, 22, 0.55)' }}
            >
              {/* Official Team Banner */}
              <div
                className="p-5 text-white"
                style={{
                  background: isCrimson
                    ? 'linear-gradient(135deg, #A91F35 0%, #7C1425 100%)'
                    : 'linear-gradient(135deg, #C98B0A 0%, #E6A916 100%)'
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-[10px] font-black uppercase tracking-widest opacity-90">
                      TEAM {team.displayOrder} · {team.colorName.toUpperCase()} SQUAD
                    </div>
                    <h4 className="text-xl font-serif font-black mt-0.5 flex items-center gap-2">
                      <span>{team.badgeIcon}</span>
                      <span>{team.displayTitle}</span>
                    </h4>
                    <div className="text-xs font-bold opacity-95 mt-0.5">
                      Team Leader: {team.leader}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="px-2.5 py-1.5 rounded-xl bg-black/20 backdrop-blur-xs">
                      <div className="text-base font-black leading-none">
                        {team.summary.totalGroupEntries}
                      </div>
                      <div className="text-[9px] font-bold uppercase tracking-wider opacity-90 mt-0.5">
                        Group Entries
                      </div>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-xl bg-black/20 backdrop-blur-xs">
                      <div className="text-base font-black leading-none">
                        {team.summary.totalIndividualEntries}
                      </div>
                      <div className="text-[9px] font-bold uppercase tracking-wider opacity-90 mt-0.5">
                        Individual
                      </div>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-xl bg-black/20 backdrop-blur-xs">
                      <div className="text-base font-black leading-none">
                        {team.summary.totalParticipantRecords}
                      </div>
                      <div className="text-[9px] font-bold uppercase tracking-wider opacity-90 mt-0.5">
                        Enrolled
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Team Off Stage & On Stage Lists */}
              <div className="p-4 sm:p-5 space-y-5">
                {/* OFF STAGE */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-emerald-800">
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>OFF STAGE ({team.offStage.length})</span>
                    </div>
                    <span className="text-[10px] font-bold text-stone-500">
                      {team.name} Only
                    </span>
                  </div>
                  <div className="space-y-2.5">
                    {team.offStage.map((prog) => renderProgrammeRow(prog, team))}
                  </div>
                </div>

                {/* ON STAGE */}
                <div className="space-y-2.5 pt-3 border-t border-stone-200">
                  <div className="flex items-center justify-between">
                    <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[#A91F35]">
                      <Mic className="w-3.5 h-3.5" />
                      <span>ON STAGE ({team.onStage.length})</span>
                    </div>
                    <span className="text-[10px] font-bold text-stone-500">
                      {team.name} Only
                    </span>
                  </div>
                  <div className="space-y-2.5">
                    {team.onStage.map((prog) => renderProgrammeRow(prog, team))}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
