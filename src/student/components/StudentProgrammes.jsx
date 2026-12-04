import React, { useState, useEffect, useMemo } from 'react';
import {
  ShieldCheck, Calendar, Mic, FileText, Users, Download, Printer
} from 'lucide-react';
import { festivalStore } from '../../admin/data/festivalStore';
import { generateStudentSelfParticipationPdf } from '../../services/dalenziaPdfReportService';

export default function StudentProgrammes({ studentSession }) {
  const [storeTick, setStoreTick] = useState(0);
  const studentId = studentSession?.id;

  useEffect(() => {
    const unsub = festivalStore.subscribe(() => setStoreTick(t => t + 1));
    if (studentId) {
      festivalStore.refreshStudentProgrammeAllocationsFromFirebase({ role: 'STUDENT', studentId }).catch(() => {});
    }
    return () => unsub();
  }, []);

  // Strictly scoped to this authenticated student's PUBLISHED allocations only
  const data = useMemo(() => {
    if (!studentId) return null;
    return festivalStore.getPublishedStudentCentralProgrammes(studentId);
  }, [studentId, storeTick]);

  const studentInfo = data?.student || {
    id: studentSession?.id || '',
    chestNo: studentSession?.chestNo || '',
    name: studentSession?.name || 'Student Candidate',
    teamName: studentSession?.teamName || '',
    category: studentSession?.classCategory || ''
  };

  const onStage = data?.onStage || [];
  const offStage = data?.offStage || [];
  const general = data?.general || [];
  const isExplicitNilOnStage = Boolean(data?.isExplicitNilOnStage);
  const totalCount = onStage.length + offStage.length + general.length;

  return (
    <div className="space-y-5">
      {/* Compact Student Credential Header */}
      <div className="bg-white rounded-3xl p-5 border border-stone-200 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full bg-[#A91F35] text-white text-[10px] font-black uppercase tracking-wider">
                My Programmes
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 ${
                  data?.hasAnyPublished
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-stone-100 text-stone-600'
                }`}
              >
                <ShieldCheck className="w-3 h-3" />
                <span>{data?.hasAnyPublished ? 'Synced Official Programmes' : 'No Programmes Assigned Yet'}</span>
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-serif font-black text-stone-900">
              {studentInfo.name}
            </h2>
            <p className="text-xs text-stone-600 mt-0.5">
              Reg No: <strong className="font-mono text-[#A91F35]">{studentInfo.id}</strong> • Chest No:{' '}
              <strong className="font-mono text-[#A91F35]">{studentInfo.chestNo}</strong> • Team:{' '}
              <strong>{studentInfo.teamName}</strong> • Category: <strong>{studentInfo.category}</strong>
            </p>
          </div>

          <div className="flex flex-col sm:items-end gap-2">
            <div className="text-left sm:text-right text-[11px] text-stone-500">
              <div className="font-bold text-stone-800">{totalCount} Assigned Programme(s)</div>
              <div>
                {data?.lastUpdatedAt
                  ? `Updated: ${new Date(data.lastUpdatedAt).toLocaleString()}`
                  : 'Synced with Central Programme System'}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  if (!studentId) return;
                  await festivalStore.refreshStudentProgrammeAllocationsFromFirebase({ role: 'STUDENT', studentId }).catch(() => {});
                  const rep = festivalStore.getStudentReportData(studentId);
                  await generateStudentSelfParticipationPdf({
                    student: rep.student || studentInfo,
                    competitions: rep.competitions || [],
                    programmes: [...onStage, ...offStage, ...general],
                    results: rep.results || [],
                    stats: rep.stats || {},
                    download: true,
                    print: false
                  });
                }}
                className="px-3 py-1.5 rounded-xl bg-[#A91F35] hover:bg-[#851627] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#E6A916]" />
                <span>Download My Report</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!studentId) return;
                  await festivalStore.refreshStudentProgrammeAllocationsFromFirebase({ role: 'STUDENT', studentId }).catch(() => {});
                  const rep = festivalStore.getStudentReportData(studentId);
                  await generateStudentSelfParticipationPdf({
                    student: rep.student || studentInfo,
                    competitions: rep.competitions || [],
                    programmes: [...onStage, ...offStage, ...general],
                    results: rep.results || [],
                    stats: rep.stats || {},
                    download: false,
                    print: true
                  });
                }}
                className="px-3 py-1.5 rounded-xl bg-white border border-stone-200 hover:border-[#A91F35] text-stone-700 hover:text-[#A91F35] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Report</span>
              </button>
            </div>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-stone-100 text-center">
          <div className="p-2.5 rounded-2xl bg-rose-50/70 border border-[#A91F35]/20">
            <div className="text-[10px] font-bold uppercase text-[#A91F35]">ON STAGE</div>
            <div className="text-lg font-black text-stone-900">{isExplicitNilOnStage ? 'Nil' : onStage.length}</div>
          </div>
          <div className="p-2.5 rounded-2xl bg-[#F7F3E9] border border-stone-200">
            <div className="text-[10px] font-bold uppercase text-stone-700">OFF STAGE</div>
            <div className="text-lg font-black text-stone-900">{offStage.length}</div>
          </div>
          <div className="p-2.5 rounded-2xl bg-amber-50/80 border border-[#E6A916]/40">
            <div className="text-[10px] font-bold uppercase text-amber-900">GENERAL</div>
            <div className="text-lg font-black text-stone-900">{general.length}</div>
          </div>
        </div>
      </div>

      {/* Empty Notice if nothing is published yet */}
      {!data?.hasAnyPublished && !isExplicitNilOnStage && (
        <div className="bg-white rounded-3xl p-8 border border-dashed border-stone-200 text-center space-y-2">
          <Calendar className="w-9 h-9 text-stone-300 mx-auto" />
          <div className="text-sm font-bold text-stone-800">No Published Programmes Yet</div>
          <p className="text-xs text-stone-500 max-w-md mx-auto">
            Draft or pending entries remain private until confirmed and published by the Admin or Festival Convener.
          </p>
        </div>
      )}

      {/* SECTION 1: ON STAGE */}
      <div className="bg-white rounded-3xl p-5 border border-stone-200 shadow-2xs space-y-3">
        <div className="flex items-center justify-between border-b border-stone-100 pb-2.5">
          <div className="flex items-center gap-2">
            <Mic className="w-4 h-4 text-[#A91F35]" />
            <h3 className="text-sm font-serif font-black text-stone-900 uppercase tracking-wide">
              ON STAGE
            </h3>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-[#A91F35] text-white text-[10px] font-black">
            {isExplicitNilOnStage ? 'Nil' : `${onStage.length} Item(s)`}
          </span>
        </div>

        {onStage.length === 0 ? (
          <p className="text-xs italic text-stone-500 py-1">
            {isExplicitNilOnStage ? 'Nil (As recorded in official programme allocation)' : 'No published ON STAGE programmes assigned.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {onStage.map(p => (
              <div key={p.programmeId} className="p-3 rounded-2xl bg-rose-50/50 border border-[#A91F35]/20 flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-stone-900">{p.officialName}</div>
                  <div className="text-[10px] text-stone-600 mt-0.5">{p.applicableCategory} • ON STAGE</div>
                  {p.instructions && <div className="text-[10px] text-stone-500 mt-1">{p.instructions}</div>}
                </div>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[9px] font-black shrink-0">
                  {String(p.publicationStatus || 'Active').toUpperCase()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* SECTION 2: OFF STAGE */}
      <div className="bg-white rounded-3xl p-5 border border-stone-200 shadow-2xs space-y-3">
        <div className="flex items-center justify-between border-b border-stone-100 pb-2.5">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#A91F35]" />
            <h3 className="text-sm font-serif font-black text-stone-900 uppercase tracking-wide">
              OFF STAGE
            </h3>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-[#F7F3E9] border border-[#A91F35]/30 text-[#A91F35] text-[10px] font-black">
            {offStage.length} Item(s)
          </span>
        </div>

        {offStage.length === 0 ? (
          <p className="text-xs italic text-stone-500 py-1">No published OFF STAGE programmes assigned.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {offStage.map(p => (
              <div key={p.programmeId} className="p-3 rounded-2xl bg-[#F7F3E9]/70 border border-stone-200 flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-stone-900">{p.officialName}</div>
                  <div className="text-[10px] text-stone-600 mt-0.5">{p.applicableCategory} • OFF STAGE</div>
                  {p.instructions && <div className="text-[10px] text-stone-500 mt-1">{p.instructions}</div>}
                </div>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[9px] font-black shrink-0">
                  {String(p.publicationStatus || 'Active').toUpperCase()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* SECTION 3: GENERAL PROGRAMMES */}
      <div className="bg-white rounded-3xl p-5 border border-stone-200 shadow-2xs space-y-3">
        <div className="flex items-center justify-between border-b border-stone-100 pb-2.5">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#A91F35]" />
            <h3 className="text-sm font-serif font-black text-stone-900 uppercase tracking-wide">
              GENERAL PROGRAMMES
            </h3>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-[#E6A916]/30 text-[#1c1917] text-[10px] font-black">
            {general.length} Item(s)
          </span>
        </div>

        {general.length === 0 ? (
          <p className="text-xs italic text-stone-500 py-1">No programme marked under General Programmes.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {general.map(p => (
              <div key={p.programmeId} className="p-3 rounded-2xl bg-amber-50/60 border border-[#E6A916]/40 flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-stone-900">{p.officialName}</div>
                  <div className="text-[10px] text-stone-600 mt-0.5">General Programme • {studentInfo.teamName}</div>
                  {p.instructions && <div className="text-[10px] text-stone-500 mt-1">{p.instructions}</div>}
                </div>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[9px] font-black shrink-0">
                  {String(p.publicationStatus || 'Active').toUpperCase()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
