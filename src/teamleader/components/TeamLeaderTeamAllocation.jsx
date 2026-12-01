import React, { useState, useEffect, useMemo } from 'react';
import {
  Search, Printer, Download, Info
} from 'lucide-react';
import { festivalStore } from '../../admin/data/festivalStore';
import { exportStudentProgrammesPdf, exportGeneralRosterPdf } from '../../services/programmeReportPdfService';

export default function TeamLeaderTeamAllocation({ teamId }) {
  const [storeTick, setStoreTick] = useState(0);
  const [viewMode, setViewMode] = useState('students'); // 'students' | 'general'
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all'); // 'all' | 'ON_STAGE' | 'OFF_STAGE' | 'GENERAL'

  useEffect(() => {
    const unsub = festivalStore.subscribe(() => setStoreTick(t => t + 1));
    return () => unsub();
  }, []);

  // Strictly scoped to this Team Leader's own teamId & PUBLISHED programmes only
  const data = useMemo(
    () => festivalStore.getPublishedTeamProgrammeAllocations(teamId),
    [teamId, storeTick]
  );

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.studentAllocations.filter(row => {
      if (categoryFilter !== 'all' && row.category !== categoryFilter) return false;

      if (typeFilter === 'ON_STAGE' && row.onStage.length === 0 && !row.isExplicitNilOnStage) return false;
      if (typeFilter === 'OFF_STAGE' && row.offStage.length === 0) return false;
      if (typeFilter === 'GENERAL' && row.general.length === 0) return false;

      if (q) {
        const hitName = row.name.toLowerCase().includes(q) || (row.chestNo || '').toLowerCase().includes(q);
        const hitProg =
          row.onStage.some(p => p.officialName.toLowerCase().includes(q)) ||
          row.offStage.some(p => p.officialName.toLowerCase().includes(q)) ||
          row.general.some(p => p.officialName.toLowerCase().includes(q));
        return hitName || hitProg;
      }
      return true;
    });
  }, [data.studentAllocations, searchQuery, categoryFilter, typeFilter]);

  const filteredGeneralRoster = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.generalRoster.filter(row => {
      if (categoryFilter !== 'all' && row.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        row.officialName.toLowerCase().includes(q) ||
        (row.chestNo || '').toLowerCase().includes(q) ||
        row.assignedGeneralProgrammes.some(g => g.officialName.toLowerCase().includes(q))
      );
    });
  }, [data.generalRoster, searchQuery, categoryFilter]);

  const teamLabel = data.team?.displayName || data.team?.name || 'My Team';

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white rounded-3xl p-5 border border-stone-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full bg-[#A91F35] text-white text-[10px] font-black uppercase tracking-wider">
              My Team – Programme Allocation
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-[#E6A916]/20 text-[#A91F35] text-[10px] font-bold">
              Published Official Allocations Only
            </span>
          </div>
          <h2 className="text-lg sm:text-xl font-serif font-black text-stone-900">
            {teamLabel} — Official Student Programme List
          </h2>
          <p className="text-xs text-stone-600 mt-0.5">
            Synchronized directly from Central Programme Management. Official edits are managed by Admin / Convener.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() =>
              exportStudentProgrammesPdf({
                title: `${teamLabel} — Official Programme Allocations`,
                subtitle: `${data.summary.totalStudents} Students • Published Central Allocations`,
                studentRows: filteredStudents,
                filename: `Dalenzia_2K26_${teamId}_Programme_Allocations.pdf`
              })
            }
            className="px-3.5 py-2 rounded-xl bg-[#A91F35] hover:bg-[#8a182b] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print / Download PDF</span>
          </button>
          <button
            onClick={() =>
              exportGeneralRosterPdf({
                teamName: teamLabel,
                rosterRows: data.generalRoster,
                filename: `Dalenzia_2K26_${teamId}_General_Roster.pdf`
              })
            }
            className="px-3.5 py-2 rounded-xl bg-[#E6A916] hover:bg-[#d69b0f] text-[#1c1917] text-xs font-black flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>General Roster PDF</span>
          </button>
        </div>
      </div>

      {/* Team Summary KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl p-3.5 border border-stone-200 shadow-2xs">
          <div className="text-[10px] font-bold uppercase text-stone-500">Team Members</div>
          <div className="text-xl font-black text-stone-900 mt-0.5">{data.summary.totalStudents}</div>
        </div>
        <div className="bg-rose-50/50 rounded-2xl p-3.5 border border-[#A91F35]/20 shadow-2xs">
          <div className="text-[10px] font-bold uppercase text-[#A91F35]">ON STAGE Entries</div>
          <div className="text-xl font-black text-stone-900 mt-0.5">{data.summary.onStageEntries}</div>
        </div>
        <div className="bg-white rounded-2xl p-3.5 border border-stone-200 shadow-2xs">
          <div className="text-[10px] font-bold uppercase text-stone-600">OFF STAGE Entries</div>
          <div className="text-xl font-black text-stone-900 mt-0.5">{data.summary.offStageEntries}</div>
        </div>
        <div className="bg-amber-50/60 rounded-2xl p-3.5 border border-[#E6A916]/40 shadow-2xs">
          <div className="text-[10px] font-bold uppercase text-amber-900">GENERAL Entries</div>
          <div className="text-xl font-black text-stone-900 mt-0.5">
            {data.summary.generalEntries}{' '}
            <span className="text-[11px] font-semibold text-stone-500">({data.summary.generalMarkedMembers} members)</span>
          </div>
        </div>
      </div>

      {/* Controls & Search */}
      <div className="bg-white rounded-2xl p-4 border border-stone-200 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search student or programme..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-200 bg-[#F7F3E9]/40 text-xs"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={e => setCategoryFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-stone-200 bg-[#F7F3E9]/40 text-xs font-semibold"
          >
            <option value="all">All Categories</option>
            <option value="Sub Junior">Sub Junior</option>
            <option value="Junior">Junior</option>
            <option value="Senior">Senior</option>
          </select>

          {viewMode === 'students' && (
            <select
              value={typeFilter}
              onChange={e => setTypeFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-stone-200 bg-[#F7F3E9]/40 text-xs font-semibold"
            >
              <option value="all">All Programme Types</option>
              <option value="ON_STAGE">A. ON STAGE</option>
              <option value="OFF_STAGE">B. OFF STAGE</option>
              <option value="GENERAL">C. GENERAL PROGRAMMES</option>
            </select>
          )}
        </div>

        <div className="flex rounded-xl bg-[#F7F3E9] p-1 border border-stone-200 text-xs font-bold self-start lg:self-auto">
          <button
            onClick={() => setViewMode('students')}
            className={`px-3 py-1.5 rounded-lg cursor-pointer ${viewMode === 'students' ? 'bg-[#A91F35] text-white' : 'text-stone-700'}`}
          >
            Student-Wise List
          </button>
          <button
            onClick={() => setViewMode('general')}
            className={`px-3 py-1.5 rounded-lg cursor-pointer ${viewMode === 'general' ? 'bg-[#A91F35] text-white' : 'text-stone-700'}`}
          >
            General Team Roster (23)
          </button>
        </div>
      </div>

      {/* View 1: Student-Wise Programme List */}
      {viewMode === 'students' ? (
        filteredStudents.length === 0 || (data.summary.onStageEntries + data.summary.offStageEntries + data.summary.generalEntries === 0 && !searchQuery) ? (
          <div className="bg-white rounded-3xl p-8 border border-dashed border-stone-200 text-center space-y-2">
            <Info className="w-8 h-8 text-stone-300 mx-auto" />
            <div className="text-sm font-bold text-stone-800">
              {data.summary.onStageEntries + data.summary.offStageEntries + data.summary.generalEntries === 0
                ? 'No Published Programme Allocations Yet'
                : 'No team students match your filters'}
            </div>
            <p className="text-xs text-stone-500 max-w-md mx-auto">
              Programmes appear here automatically as soon as the Main Admin or Convener publishes them from Central Programme Management.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredStudents.map(row => (
              <div key={row.studentId} className="bg-white rounded-2xl p-4 border border-stone-200 shadow-2xs space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-lg bg-[#A91F35] text-white font-mono text-[11px] font-black">
                      {row.chestNo}
                    </span>
                    <span className="font-bold text-stone-900 text-sm">{row.name}</span>
                    <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[10px] font-bold">
                      {row.category}
                    </span>
                  </div>
                  <div className="text-[11px] font-semibold text-stone-500">
                    ON: {row.onStage.length} • OFF: {row.offStage.length} • GEN: {row.general.length}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs">
                  {(typeFilter === 'all' || typeFilter === 'ON_STAGE') && (
                    <div className="p-2.5 rounded-xl bg-[#F7F3E9]/60 border border-stone-200/70">
                      <div className="text-[10px] font-black uppercase text-[#A91F35] mb-1">ON STAGE ({row.onStage.length})</div>
                      {row.onStage.length === 0 ? (
                        <span className="text-[11px] italic text-stone-500">
                          {row.isExplicitNilOnStage ? 'Nil' : 'No published items'}
                        </span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {row.onStage.map(p => (
                            <span key={p.programmeId} className="px-2 py-0.5 rounded-md bg-[#A91F35] text-white text-[10px] font-semibold">
                              {p.officialName}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {(typeFilter === 'all' || typeFilter === 'OFF_STAGE') && (
                    <div className="p-2.5 rounded-xl bg-[#F7F3E9]/60 border border-stone-200/70">
                      <div className="text-[10px] font-black uppercase text-stone-700 mb-1">OFF STAGE ({row.offStage.length})</div>
                      {row.offStage.length === 0 ? (
                        <span className="text-[11px] italic text-stone-400">No published items</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {row.offStage.map(p => (
                            <span key={p.programmeId} className="px-2 py-0.5 rounded-md bg-white border border-[#A91F35] text-[#A91F35] text-[10px] font-semibold">
                              {p.officialName}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {(typeFilter === 'all' || typeFilter === 'GENERAL') && (
                    <div className="p-2.5 rounded-xl bg-[#F7F3E9]/60 border border-stone-200/70">
                      <div className="text-[10px] font-black uppercase text-amber-800 mb-1">GENERAL PROGRAMMES ({row.general.length})</div>
                      {row.general.length === 0 ? (
                        <span className="text-[11px] italic text-stone-400">No programme marked</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {row.general.map(p => (
                            <span key={p.programmeId} className="px-2 py-0.5 rounded-md bg-[#E6A916]/30 text-[#1c1917] text-[10px] font-bold">
                              {p.officialName}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        /* View 2: General Programmes 23-Member Roster */
        <div className="bg-white rounded-3xl border border-stone-200 overflow-hidden divide-y divide-stone-100">
          {filteredGeneralRoster.map(row => (
            <div key={`${row.serialNo}-${row.pdfName}`} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-[220px]">
                <span className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-black shrink-0 ${
                  row.assignedGeneralProgrammes.length > 0 ? 'bg-[#A91F35] text-white' : 'bg-stone-200 text-stone-600'
                }`}>
                  {row.serialNo}
                </span>
                <div>
                  <div className="text-xs font-bold text-stone-900">{row.officialName}</div>
                  <div className="text-[10px] text-stone-500">{row.chestNo} • {row.category}</div>
                </div>
              </div>
              <div className="flex-1 flex flex-wrap gap-1.5">
                {row.assignedGeneralProgrammes.length === 0 ? (
                  <span className="text-xs italic text-stone-400">No programme marked</span>
                ) : (
                  row.assignedGeneralProgrammes.map(g => (
                    <span key={g.programmeId} className="px-2.5 py-1 rounded-full bg-[#E6A916]/25 text-[#1c1917] text-[11px] font-bold">
                      {g.officialName}
                    </span>
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
