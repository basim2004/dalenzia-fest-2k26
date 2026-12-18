import React, { useState, useMemo } from 'react';
import {
  UserCheck,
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

  // Merge both teams' snapshots into ONE unified linear list of General Programmes (Off Stage + On Stage)
  const { offStageProgrammes, onStageProgrammes, teamsMeta } = useMemo(() => {
    const q = String(searchQuery || '').trim().toLowerCase();
    const activeTeams = (teamSnapshots || []).filter(
      (t) => selectedTeamView === 'all' || t.teamId === selectedTeamView
    );

    const mergeStageBucket = (stageKey) => {
      const map = new Map();
      for (const team of activeTeams) {
        const list = team[stageKey] || [];
        for (const prog of list) {
          const key = prog.id || prog.code;
          if (!map.has(key)) {
            map.set(key, {
              ...prog,
              totalEnrolled: 0,
              teams: []
            });
          }
          const entry = map.get(key);
          entry.totalEnrolled += (prog.teamParticipants || []).length;
          entry.teams.push({
            teamId: team.teamId,
            name: team.name,
            displayTitle: team.displayTitle,
            leader: team.leader,
            colorHex: team.colorHex,
            badgeIcon: team.badgeIcon,
            teamParticipants: prog.teamParticipants || [],
            groupEntries: prog.groupEntries || (prog.groupLeader ? [prog.groupLeader] : []),
            groupLeader: prog.groupLeader || null,
            groupPoints: prog.groupPoints || { first: 15, second: 10, third: 5, awardedPoints: 0, rank: null, isPublished: false }
          });
        }
      }

      const merged = Array.from(map.values());
      if (!q) return merged;

      return merged.filter((prog) => {
        if (
          String(prog.title || prog.name || '').toLowerCase().includes(q) ||
          String(prog.code || '').toLowerCase().includes(q)
        ) {
          return true;
        }
        return prog.teams.some((t) =>
          (t.teamParticipants || []).some(
            (pt) =>
              String(pt.name || '').toLowerCase().includes(q) ||
              String(pt.chestNo || '').toLowerCase().includes(q)
          )
        );
      });
    };

    return {
      offStageProgrammes: mergeStageBucket('offStage'),
      onStageProgrammes: mergeStageBucket('onStage'),
      teamsMeta: teamSnapshots || []
    };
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

  const renderTeamBlock = (prog, t) => {
    const isCrimson = t.teamId === 'team-2';
    const gp = t.groupPoints || { first: 15, second: 10, third: 5, awardedPoints: 0, rank: null, isPublished: false };
    return (
      <div
        key={t.teamId}
        className="rounded-xl p-3 border"
        style={{
          backgroundColor: isCrimson ? 'rgba(169, 31, 53, 0.035)' : 'rgba(230, 169, 22, 0.07)',
          borderColor: isCrimson ? 'rgba(169, 31, 53, 0.22)' : 'rgba(230, 169, 22, 0.4)'
        }}
      >
        <div className="flex items-center justify-between gap-2 mb-2">
          <span
            className="inline-flex items-center gap-1.5 text-[11px] font-black tracking-wide"
            style={{ color: isCrimson ? '#A91F35' : '#8A5A00' }}
          >
            <span>{t.badgeIcon}</span>
            <span>{t.name}</span>
          </span>
          {prog.isGroup ? (
            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-white border border-stone-200 text-stone-700">
              {gp.isPublished && gp.awardedPoints > 0
                ? `${gp.awardedPoints} pts${gp.rank ? ` (#${gp.rank})` : ''}`
                : `Group Points: ${gp.first}/${gp.second}/${gp.third}`}
            </span>
          ) : (
            <span className="text-[10px] font-bold text-stone-500">
              {t.teamParticipants.length} enrolled
            </span>
          )}
        </div>

        {prog.isGroup ? (
          (t.groupEntries || []).length > 0 ? (
            <div className="space-y-1.5">
              {(t.groupEntries || []).map((ge, idx) => {
                const grpLabel = ge.groupLabel || (Number(ge.entryIndex || idx + 1) === 2 ? 'Group B' : 'Group A');
                return (
                  <div
                    key={`${t.teamId}-${ge.entryIndex || idx + 1}`}
                    className="flex flex-wrap items-center justify-between gap-2 text-xs bg-white rounded-lg px-2.5 py-2 border border-stone-200/80"
                  >
                    <span className="font-semibold text-stone-800 inline-flex items-center gap-1.5">
                      <UserCheck className="w-3.5 h-3.5 shrink-0" style={{ color: t.colorHex }} />
                      <span
                        className="text-[10px] font-black uppercase px-1.5 py-0.5 rounded bg-stone-100 text-stone-700"
                      >
                        {grpLabel}
                      </span>
                      <strong>{ge.leaderName || ge.name}</strong>
                    </span>
                    <span className="text-[10px] font-bold text-stone-500">
                      {t.name} · {grpLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-[11px] text-stone-400 italic">
              No Group A / Group B leaders assigned for {t.name}.
            </div>
          )
        ) : t.teamParticipants.length === 0 ? (
          <div className="text-[11px] text-stone-400 italic">
            No Individual participants enrolled for {t.name}.
          </div>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {t.teamParticipants.map((pt) => (
              <span
                key={pt.studentId}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border border-stone-200 text-[11px] font-semibold text-stone-800"
              >
                <span>{pt.name}</span>
                <span className="font-mono text-[10px] text-stone-500">({pt.chestNo})</span>
              </span>
            ))}
          </div>
        )}
      </div>
    );
  };

  const renderUnifiedProgrammeCard = (prog) => {
    const enrollTargetTeam = selectedTeamView === 'all' ? 'all' : selectedTeamView;

    return (
      <div
        key={prog.id || prog.code}
        className="rounded-2xl bg-white border border-stone-200 p-4 space-y-3 hover:border-[#A91F35]/35 transition-all shadow-2xs"
      >
        {/* Single Unified Programme Header + Single Enroll / Enrolled Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-stone-100 text-stone-700">
                {prog.code}
              </span>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  prog.isGroup
                    ? 'bg-[#A91F35]/10 text-[#A91F35] border-[#A91F35]/25'
                    : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                }`}
              >
                {prog.isGroup
                  ? 'Group · Group A & Group B per Team (15/10/5 pts)'
                  : 'General Individual (15/10/5 pts)'}
              </span>
            </div>
            <h5 className="text-sm sm:text-base font-bold text-stone-900 mt-1">
              {prog.title || prog.name}
            </h5>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onOpenTeamEnroll && (
              <button
                type="button"
                onClick={() => onOpenTeamEnroll(prog, enrollTargetTeam)}
                className="px-3 py-1.5 rounded-xl bg-stone-50 hover:bg-stone-100 border border-stone-200 text-xs font-bold text-stone-800 inline-flex items-center gap-1.5 cursor-pointer"
                title="Enroll participant into this General Programme"
              >
                <Plus className="w-3.5 h-3.5 text-[#A91F35]" />
                <span>Enroll</span>
              </button>
            )}
            {onInspectTeamRoster && (
              <button
                type="button"
                onClick={() => onInspectTeamRoster(prog, enrollTargetTeam)}
                className="px-3 py-1.5 rounded-xl bg-[#A91F35] hover:bg-[#8E182B] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
                title="View Enrolled Participants"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Enrolled ({prog.totalEnrolled})</span>
              </button>
            )}
          </div>
        </div>

        {/* Both Teams Shown Together Inside the Same Programme Card (Strictly Separated) */}
        <div
          className={`grid grid-cols-1 ${
            prog.teams.length > 1 ? 'lg:grid-cols-2' : ''
          } gap-2.5 pt-2 border-t border-stone-100`}
        >
          {prog.teams.map((t) => renderTeamBlock(prog, t))}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Unified Header, Team Summary & Controls */}
      <div className="rounded-3xl bg-[#FAF7F0] border border-[#E6A916]/40 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#A91F35]">
              <Sparkles className="w-3.5 h-3.5 text-[#E6A916]" />
              <span>General Programmes · Unified Enrollment</span>
            </div>
            <h3 className="text-base sm:text-lg font-serif font-black text-stone-900">
              General Programmes — HIKMORA (حكمة) &amp; NAJMOVA (نجم)
            </h3>
            <p className="text-xs text-stone-600">
              All General Programmes (Group A &amp; Group B + General Individual) use the official General Points scale (15/10/5). Group Items store Team Name + Group Leader Name; Individual Items preserve student-level entries.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-stone-200">
              {[
                { id: 'all', label: 'All Teams' },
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

        {/* Compact Team Summary Pills */}
        {teamsMeta.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[#E6A916]/25">
            {teamsMeta.map((team) => {
              const isCrimson = team.teamId === 'team-2';
              return (
                <div
                  key={team.teamId}
                  className="rounded-2xl px-4 py-2.5 text-white flex items-center justify-between gap-3"
                  style={{
                    background: isCrimson
                      ? 'linear-gradient(135deg, #A91F35 0%, #7C1425 100%)'
                      : 'linear-gradient(135deg, #C98B0A 0%, #E6A916 100%)'
                  }}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-serif font-black flex items-center gap-1.5">
                      <span>{team.badgeIcon}</span>
                      <span>{team.displayTitle}</span>
                    </div>
                    <div className="text-[11px] font-bold opacity-90">
                      Team Leader: {team.leader}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-center shrink-0">
                    <div>
                      <div className="text-sm font-black leading-none">
                        {team.summary.totalGroupEntries}
                      </div>
                      <div className="text-[9px] uppercase font-bold opacity-85 mt-0.5">Group</div>
                    </div>
                    <div>
                      <div className="text-sm font-black leading-none">
                        {team.summary.totalIndividualEntries}
                      </div>
                      <div className="text-[9px] uppercase font-bold opacity-85 mt-0.5">Indiv</div>
                    </div>
                    <div>
                      <div className="text-sm font-black leading-none">
                        {team.summary.totalParticipantRecords}
                      </div>
                      <div className="text-[9px] uppercase font-bold opacity-85 mt-0.5">Total</div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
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

      {/* ONE Unified Linear List: OFF STAGE */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <div className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider text-emerald-800">
            <BookOpen className="w-4 h-4" />
            <span>OFF STAGE ({offStageProgrammes.length})</span>
          </div>
          <span className="text-[11px] font-semibold text-stone-500">
            Both Teams in One List
          </span>
        </div>
        <div className="space-y-3">
          {offStageProgrammes.map(renderUnifiedProgrammeCard)}
        </div>
      </div>

      {/* ONE Unified Linear List: ON STAGE */}
      <div className="space-y-3 pt-2 border-t border-stone-200">
        <div className="flex items-center justify-between px-1">
          <div className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#A91F35]">
            <Mic className="w-4 h-4" />
            <span>ON STAGE ({onStageProgrammes.length})</span>
          </div>
          <span className="text-[11px] font-semibold text-stone-500">
            Both Teams in One List
          </span>
        </div>
        <div className="space-y-3">
          {onStageProgrammes.map(renderUnifiedProgrammeCard)}
        </div>
      </div>
    </div>
  );
}
