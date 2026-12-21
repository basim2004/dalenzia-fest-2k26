import React, { useState } from 'react';
import { CalendarDays, Download, X, Layers } from 'lucide-react';
import { festivalStore } from '../admin/data/festivalStore';
import {
  fetchStagesAndOffStageRegistryFromConfig,
  fetchSchedulesFromFirebase
} from '../firebase/firebaseService';
import { generateDayScheduleMatrixPdf } from '../services/dalenziaPdfReportService';

export default function DayScheduleMatrixPdfButton({
  defaultDate = 'all',
  lockedTeamId = null,
  lockedTeamName = '',
  label = 'Timetable PDF',
  className = ''
}) {
  const [open, setOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState(defaultDate || 'all');
  const [teamId, setTeamId] = useState(lockedTeamId || 'all');
  const [includeOffStage, setIncludeOffStage] = useState(true);
  const [includeEvents, setIncludeEvents] = useState(true);
  const [generating, setGenerating] = useState(false);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const baseData = festivalStore.loadData() || {};
      let mergedData = { ...baseData };
      try {
        const [cloudRes, masterScheds] = await Promise.all([
          fetchStagesAndOffStageRegistryFromConfig(),
          fetchSchedulesFromFirebase()
        ]);
        if (cloudRes?.success && cloudRes.data) {
          const cd = cloudRes.data;
          if (Array.isArray(cd.stages) && cd.stages.length > 0) mergedData.stages = cd.stages;
          if (Array.isArray(cd.onStageSchedules) && cd.onStageSchedules.length > 0) {
            mergedData.onStageSchedules = cd.onStageSchedules;
          }
          if (Array.isArray(cd.offStageSchedules) && cd.offStageSchedules.length > 0) {
            mergedData.offStageSchedules = cd.offStageSchedules;
          }
        }
        if (Array.isArray(masterScheds) && masterScheds.length > 0) {
          mergedData.programmeSchedules = masterScheds;
        }
      } catch {
        // Fallback to local store snapshot
      }

      await generateDayScheduleMatrixPdf({
        storeData: mergedData,
        selectedDate,
        teamId: lockedTeamId || teamId,
        teamName: lockedTeamName || (teamId === 'team-1' ? 'NAJMOVA' : teamId === 'team-2' ? 'HIKMORA' : ''),
        includeOffStage,
        includeEvents,
        download: true
      });
      setOpen(false);
    } catch (err) {
      alert(err?.message || 'Failed to generate Timetable PDF');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          className ||
          'px-3.5 py-2 rounded-xl bg-[#A91F35] hover:bg-[#851627] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-all cursor-pointer'
        }
      >
        <CalendarDays className="w-3.5 h-3.5 text-[#E6A916]" />
        <span>{label}</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-[120] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-stone-200 shadow-2xl w-full max-w-md overflow-hidden">
            <div className="bg-[#A91F35] text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#E6A916]" />
                <div>
                  <h3 className="text-sm font-bold font-serif">DALENZIA 2K26 Timetable PDF</h3>
                  <p className="text-[11px] text-white/80">Stage 01 | Stage 02 | Stage 03 Day Schedule Matrix</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/15 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1.5">Select Festival Day</label>
                <select
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#F7F3E9]/60 border border-stone-300 text-xs font-bold text-stone-800 focus:outline-none focus:border-[#A91F35]"
                >
                  <option value="all">Full Schedule — All Scheduled Days in 1 PDF</option>
                  <option value="Dec 21, 2026">21 Dec. 2026 · Monday (Day 01)</option>
                  <option value="Dec 22, 2026">22 Dec. 2026 · Tuesday (Day 02)</option>
                  <option value="Dec 23, 2026">23 Dec. 2026 · Wednesday (Day 03)</option>
                  <option value="Dec 20, 2026">20 Dec. 2026 · Sunday</option>
                </select>
              </div>

              {!lockedTeamId && (
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1.5">Participant Roster Filter</label>
                  <select
                    value={teamId}
                    onChange={(e) => setTeamId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#F7F3E9]/60 border border-stone-300 text-xs font-bold text-stone-800 focus:outline-none focus:border-[#A91F35]"
                  >
                    <option value="all">All Teams (NAJMOVA & HIKMORA)</option>
                    <option value="team-1">Team NAJMOVA Only</option>
                    <option value="team-2">Team HIKMORA Only</option>
                  </select>
                </div>
              )}

              <div className="space-y-2">
                <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-stone-50 border border-stone-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeOffStage}
                    onChange={(e) => setIncludeOffStage(e.target.checked)}
                    className="rounded border-stone-300 text-[#A91F35] focus:ring-[#A91F35]"
                  />
                  <span className="text-xs font-semibold text-stone-700">
                    Include Off-Stage programmes along with On-Stage
                  </span>
                </label>

                <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-stone-50 border border-stone-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeEvents}
                    onChange={(e) => setIncludeEvents(e.target.checked)}
                    className="rounded border-stone-300 text-[#A91F35] focus:ring-[#A91F35]"
                  />
                  <span className="text-xs font-semibold text-stone-700">
                    Include Events & Master Schedule (Inauguration, Cultural, Sessions)
                  </span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-stone-600 bg-stone-100 hover:bg-stone-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleGenerate}
                  disabled={generating}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#A91F35] hover:bg-[#851627] flex items-center gap-1.5 shadow-sm disabled:opacity-60 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#E6A916]" />
                  <span>{generating ? 'Generating PDF...' : 'Download Timetable PDF'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
