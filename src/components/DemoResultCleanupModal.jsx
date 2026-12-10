import React, { useEffect, useState } from 'react';
import {
  RotateCcw,
  ShieldCheck,
  AlertTriangle,
  Download,
  CheckCircle2,
  X,
  RefreshCw,
  CheckSquare,
  Square
} from 'lucide-react';
import { festivalStore } from '../admin/data/festivalStore';

export default function DemoResultCleanupModal({
  isOpen,
  onClose,
  onRestored,
  actorSession = null
}) {
  const [loading, setLoading] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [auditReport, setAuditReport] = useState(null);
  const [selectedCompIds, setSelectedCompIds] = useState([]);
  const [clearAuditLogs, setClearAuditLogs] = useState(true);
  const [resultBanner, setResultBanner] = useState(null);

  const runInspection = async () => {
    setLoading(true);
    setErrorMsg('');
    setResultBanner(null);
    try {
      const res = await festivalStore.inspectDemoResultCleanup({
        targetCodes: ['SUB-STG-01', 'SUB-STG-02'],
        actorSession
      });
      setAuditReport(res);
      const defaults = res.items
        .filter(item => item.isRecommendedDefault || item.wasReverted || /correction|return/i.test(String(item.rawStatus || '')))
        .map(item => item.competitionId);
      setSelectedCompIds(defaults);
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to inspect live Firebase evaluations and results.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      runInspection();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen) return null;

  const toggleSelect = (cid) => {
    setSelectedCompIds(prev =>
      prev.includes(cid) ? prev.filter(id => id !== cid) : [...prev, cid]
    );
  };

  const handleDownloadBackup = () => {
    if (!auditReport?.backupSnapshot) return;
    const blob = new Blob([JSON.stringify(auditReport.backupSnapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dalenzia_demo_result_backup_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleConfirmRestore = async () => {
    if (selectedCompIds.length === 0) {
      setErrorMsg('Select at least one competition whose test results should be cleared.');
      return;
    }
    const targetNames = (auditReport?.items || [])
      .filter(i => selectedCompIds.includes(i.competitionId))
      .map(i => `${i.code} (${i.title})`)
      .join(', ');

    if (!window.confirm(
      `Confirm cleanup of DEMO RESULT DATA ONLY for:\n${targetNames}\n\n` +
      `Competition programmes, student profiles, registrations, and judge assignments will NOT be deleted. ` +
      `Team points will be recalculated strictly from remaining published results.`
    )) {
      return;
    }

    setExecuting(true);
    setErrorMsg('');
    try {
      const res = await festivalStore.restoreCompetitionsFromDemoResults({
        competitionIds: selectedCompIds,
        clearMatchingAuditLogs: clearAuditLogs,
        actorSession
      });
      setResultBanner(res);
      if (onRestored) onRestored(res);
      await runInspection();
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to clean demo result records.');
    } finally {
      setExecuting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-3xl w-full p-6 border border-stone-200 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 border-b border-stone-100 pb-3">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-black uppercase tracking-wider mb-1">
              <ShieldCheck className="w-3 h-3" />
              <span>Main Admin Data Restoration Utility</span>
            </div>
            <h3 className="font-serif font-black text-lg text-stone-900">
              Remove Demo Results &amp; Restore Original Competition Status
            </h3>
            <p className="text-xs text-stone-600 mt-0.5">
              Preserves all Competition Master programmes, student registrations, and judge assignments. Removes only selected test marks, verification states, posters, and demo points.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-stone-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {resultBanner && (
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-black">Demo Results Cleared Safely</div>
              <div className="mt-0.5">
                Removed <strong>{resultBanner.removedEvaluationsCount}</strong> evaluation sheet(s) &amp;{' '}
                <strong>{resultBanner.removedPostersCount}</strong> result/poster record(s). Restored:{' '}
                <strong>{resultBanner.restoredCompetitions.map(c => `${c.code} (${c.title})`).join(', ')}</strong> to{' '}
                <strong>Pending Judge Marks</strong>.
              </div>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center gap-2 font-semibold">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {loading ? (
          <div className="py-12 text-center text-xs text-stone-500 flex flex-col items-center gap-2">
            <RefreshCw className="w-5 h-5 animate-spin text-[#A91F35]" />
            <span>Inspecting Firebase evaluations, published results, and competition statuses...</span>
          </div>
        ) : auditReport?.items?.length === 0 ? (
          <div className="py-10 text-center space-y-2 bg-[#FAF7F0] rounded-2xl border border-stone-200">
            <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
            <div className="text-sm font-black text-stone-900">All Competitions Clean</div>
            <p className="text-xs text-stone-500 max-w-md mx-auto">
              Zero active evaluation sheets, returned/correction flags, or published demo result entries remain across all {auditReport.totalActiveCompetitions} competitions.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="text-stone-600">
                Found <strong>{auditReport?.items?.length || 0}</strong> competition(s) with non-pending result/evaluation state out of{' '}
                <strong>{auditReport?.totalActiveCompetitions || 0}</strong> preserved programmes.
              </div>
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Recovery Backup JSON</span>
              </button>
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {(auditReport?.items || []).map(item => {
                const checked = selectedCompIds.includes(item.competitionId);
                return (
                  <div
                    key={item.competitionId}
                    onClick={() => toggleSelect(item.competitionId)}
                    className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                      checked
                        ? 'bg-rose-50/70 border-[#A91F35] shadow-2xs'
                        : 'bg-white border-stone-200 hover:border-stone-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        {checked ? (
                          <CheckSquare className="w-4 h-4 text-[#A91F35] shrink-0 mt-0.5" />
                        ) : (
                          <Square className="w-4 h-4 text-stone-400 shrink-0 mt-0.5" />
                        )}
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-[11px] font-black text-[#A91F35]">{item.code}</span>
                            <span className="font-bold text-xs text-stone-900">{item.title}</span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900">
                              {item.rawStatus || item.workflowStatus}
                            </span>
                          </div>
                          <div className="text-[11px] text-stone-500 mt-0.5">
                            Preserved: <strong>{item.participantCount}</strong> Registered Participants •{' '}
                            <strong>{item.assignedJudgesCount}</strong> Assigned Judge(s)
                            {item.candidateNames.length > 0 && (
                              <> • Scored names: <strong>{item.candidateNames.join(', ')}</strong></>
                            )}
                          </div>
                          {item.evidence.length > 0 && (
                            <div className="text-[10px] text-stone-600 mt-1">
                              Evidence: {item.evidence.join(' • ')}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-stone-700 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={clearAuditLogs}
                onChange={(e) => setClearAuditLogs(e.target.checked)}
              />
              <span>Also clear test-session result audit entries linked strictly to the selected competitions</span>
            </label>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-stone-100 text-xs">
          <div className="text-[11px] text-stone-500">
            Safe action: Master programme documents are never deleted.
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 font-bold text-stone-700 cursor-pointer"
            >
              Close
            </button>
            {auditReport?.items?.length > 0 && (
              <button
                type="button"
                disabled={executing || selectedCompIds.length === 0}
                onClick={handleConfirmRestore}
                className="px-5 py-2 rounded-xl bg-[#A91F35] hover:bg-[#851627] text-white font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${executing ? 'animate-spin' : ''}`} />
                <span>{executing ? 'Restoring...' : `Restore Selected (${selectedCompIds.length}) to Pending Judge Marks`}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
