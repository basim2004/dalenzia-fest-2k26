import React, { useState } from 'react';
import { CalendarDays, Download, X, Layers } from 'lucide-react';
import { festivalStore } from '../admin/data/festivalStore';
import { fetchStagesAndOffStageRegistryFromConfig } from '../firebase/firebaseService';
import {
  generateDayScheduleMatrixPdf,
  generateStageWiseFullDaysSchedulePdf
} from '../services/dalenziaPdfReportService';

export default function DayScheduleMatrixPdfButton({
  defaultDate = 'all',
  lockedTeamId = null,
  lockedTeamName = '',
  label = 'Day Schedule PDF',
  className = ''
}) {
  const [open, setOpen] = useState(false);
  const [pdfLayout, setPdfLayout] = useState('matrix'); // 'matrix' (Artalive Day Matrix) | 'stage_table' (Stage-wise Full Days)
  const [selectedDate, setSelectedDate] = useState(defaultDate || 'all');
  const [teamId, setTeamId] = useState(lockedTeamId || 'all');
  const [includeOffStage, setIncludeOffStage] = useState(true);
  const [generating, setGenerating] = useState(false);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      // Always pull the latest live schedules from Firebase so every scheduled day is included
      const baseData = festivalStore.loadData() || {};
      let mergedData = { ...baseData };
      try {
        const cloudRes = await fetchStagesAndOffStageRegistryFromConfig();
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
      } catch {
        // Fallback to local store snapshot
      }

      if (pdfLayout === 'stage_table') {
        await generateStageWiseFullDaysSchedulePdf({
          storeData: mergedData,
          selectedDate,
          includeOffStage,
          download: true
        });
      } else {
        await generateDayScheduleMatrixPdf({
          storeData: mergedData,
          selectedDate,
          teamId: lockedTeamId || teamId,
          teamName: lockedTeamName || (teamId === 'team-1' ? 'NAJMOVA' : teamId === 'team-2' ? 'HIKMORA' : ''),
          includeOffStage,
          download: true
        });
      }
      setOpen(false);
    } catch (err) {
      alert(err?.message || 'Failed to generate Schedule PDF');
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
                  <h3 className="text-sm font-bold font-serif">Full Days Schedule PDF</h3>
                  <p className="text-[11px] text-white/80">All scheduled days in one printable PDF (DALENZIA 2K26)</p>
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
                <label className="block text-xs font-bold text-stone-700 mb-1.5">PDF Model / Format</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPdfLayout('matrix')}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      pdfLayout === 'matrix'
                        ? 'bg-[#A91F35]/10 border-[#A91F35] text-[#A91F35]'
                        : 'bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    <div className="text-xs font-black">Day Matrix Grid</div>
                    <div className="text-[10px] opacity-80">Stage 01 | 02 | 03 + Names</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPdfLayout('stage_table')}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      pdfLayout === 'stage_table'
                        ? 'bg-[#A91F35]/10 border-[#A91F35] text-[#A91F35]'
                        : 'bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    <div className="text-xs font-black">Stage Full Table</div>
                    <div className="text-[10px] opacity-80">Time | Item | Category</div>
                  </button>
                </div>
              </div>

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

              {pdfLayout === 'matrix' && !lockedTeamId && (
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

              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-stone-50 border border-stone-200 cursor-pointer">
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
                  <span>{generating ? 'Generating PDF...' : 'Download Full Schedule PDF'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
