import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Sparkles,
  RotateCcw,
  CheckCircle2,
  Volume2,
  VolumeX,
  ArrowRight,
  ShieldAlert,
  Users,
  Clock,
  Hand,
  Award
} from 'lucide-react';
import { festivalStore } from '../../admin/data/festivalStore';

// Web Audio API synthesizer for subtle scratch & reveal chime
class ScratchSoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.lastTickAt = 0;
  }

  init() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  playScratchTick() {
    if (!this.enabled) return;
    const now = Date.now();
    if (now - this.lastTickAt < 75) return;
    this.lastTickAt = now;
    this.init();
    if (!this.ctx) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(340 + Math.random() * 140, this.ctx.currentTime);
      gain.gain.setValueAtTime(0.035, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.04);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.04);
    } catch {
      // silent fallback
    }
  }

  playRevealChime() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    try {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime + idx * 0.08);
        gain.gain.setValueAtTime(0.11, this.ctx.currentTime + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + idx * 0.08 + 0.36);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(this.ctx.currentTime + idx * 0.08);
        osc.stop(this.ctx.currentTime + idx * 0.08 + 0.36);
      });
    } catch {
      // silent fallback
    }
  }
}

const sound = new ScratchSoundEngine();

const CARD_W = 520;
const CARD_H = 300;
const REVEAL_THRESHOLD = 0.38; // Auto-complete reveal once 38% of foil is scratched

function formatTimeShort(ts) {
  if (!ts) return '—';
  try {
    return new Date(ts).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    });
  } catch {
    return String(ts);
  }
}

export default function LiveRandomDraw({ stageId, stageInfo, preselectedCompId }) {
  const [competitions, setCompetitions] = useState(() => festivalStore.getStageCompetitions(stageId));
  const [selectedCompId, setSelectedCompId] = useState(() => preselectedCompId || competitions[0]?.id || '');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  // Active scratch card state
  const [activeCardResult, setActiveCardResult] = useState(null); // { codeLetter, orderNumber, drawnAt, ... }
  const [cardRevealed, setCardRevealed] = useState(false);
  const [scratchPercent, setScratchPercent] = useState(0);
  const [cardKey, setCardKey] = useState(0);

  const canvasRef = useRef(null);
  const isDrawingRef = useRef(false);
  const activeCardResultRef = useRef(null);
  const strokeCountRef = useRef(0);

  useEffect(() => {
    sound.enabled = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    const sync = () => {
      setCompetitions(festivalStore.getStageCompetitions(stageId));
      setRefreshTrigger((v) => v + 1);
    };
    const unsub = festivalStore.subscribe(sync);
    return () => unsub();
  }, [stageId]);

  useEffect(() => {
    if (preselectedCompId) {
      setSelectedCompId(preselectedCompId);
    }
  }, [preselectedCompId]);

  const selectedComp = useMemo(() => {
    return competitions.find((c) => c.id === selectedCompId) || competitions[0] || null;
  }, [competitions, selectedCompId]);

  // Fetch or create persistent draw session in festivalStore
  const session = useMemo(() => {
    if (!selectedComp) return null;
    return festivalStore.getOrCreateDrawSession(stageId, selectedComp.id, stageInfo?.name || 'Stage Controller');
  }, [selectedComp, stageId, stageInfo?.name, refreshTrigger]);

  // Official Participant Code Letter assignments (never generates fake codes)
  const codeAssignments = useMemo(() => {
    if (!selectedComp) return [];
    return festivalStore.getCompetitionCodeAssignments(selectedComp.id, stageId) || [];
  }, [selectedComp, stageId, refreshTrigger]);

  const drawnResults = useMemo(() => {
    if (!session || !Array.isArray(session.drawnSequence)) return [];
    return session.drawnSequence;
  }, [session]);

  const undrawnList = useMemo(() => {
    return codeAssignments.filter((c) => !c.drawn);
  }, [codeAssignments]);

  const totalEligible = codeAssignments.length;
  const completedCount = drawnResults.length;
  const isAllCompleted = totalEligible > 0 && undrawnList.length === 0 && !activeCardResult;

  // Reset active scratch surface when switching competitions
  useEffect(() => {
    setActiveCardResult(null);
    activeCardResultRef.current = null;
    setCardRevealed(false);
    setScratchPercent(0);
    setErrorMessage('');
    setCardKey((k) => k + 1);
  }, [selectedComp?.id]);

  // Paint metallic DALENZIA gold-crimson foil onto canvas whenever a fresh scratch card is ready
  const paintFoilOverlay = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, CARD_W, CARD_H);

    // Rich metallic gold foil gradient
    const grad = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
    grad.addColorStop(0, '#D4940A');
    grad.addColorStop(0.32, '#F5CB5C');
    grad.addColorStop(0.55, '#E6A916');
    grad.addColorStop(0.82, '#F7D774');
    grad.addColorStop(1, '#C58608');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CARD_W, CARD_H);

    // Subtle diagonal metallic shimmer lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 2;
    for (let x = -CARD_H; x < CARD_W + CARD_H; x += 22) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + CARD_H, CARD_H);
      ctx.stroke();
    }

    // Inner crimson border frame
    ctx.strokeStyle = 'rgba(169, 31, 53, 0.45)';
    ctx.lineWidth = 3;
    ctx.strokeRect(14, 14, CARD_W - 28, CARD_H - 28);

    // Center foil callout
    ctx.fillStyle = '#520B17';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 13px system-ui, -apple-system, sans-serif';
    ctx.fillText('DALENZIA FEST 2K26 · OFFICIAL CODE LETTER', CARD_W / 2, CARD_H / 2 - 36);

    ctx.font = '900 28px Georgia, serif';
    ctx.fillStyle = '#7A1426';
    ctx.fillText('SCRATCH HERE', CARD_W / 2, CARD_H / 2 + 2);

    ctx.font = '700 12px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = 'rgba(82, 11, 23, 0.78)';
    ctx.fillText('Drag or swipe across the gold foil to reveal Code Letter', CARD_W / 2, CARD_H / 2 + 38);
  }, []);

  useEffect(() => {
    if (!cardRevealed && totalEligible > 0 && (undrawnList.length > 0 || activeCardResult)) {
      paintFoilOverlay();
    }
  }, [cardKey, cardRevealed, totalEligible, undrawnList.length, activeCardResult, paintFoilOverlay]);

  // Atomically draw & persist the next eligible undrawn participant's real Code Letter on first scratch touch
  const ensureAtomicDrawForCurrentCard = useCallback(() => {
    if (activeCardResultRef.current) return activeCardResultRef.current;
    if (!session) {
      setErrorMessage('Draw session is not initialized.');
      return null;
    }
    if (undrawnList.length === 0) {
      setErrorMessage('All eligible candidates have already been drawn.');
      return null;
    }

    const idempotencyKey = `scratch_${session.id}_${drawnResults.length + 1}_${Date.now()}`;
    const res = festivalStore.executeRandomCodeDraw(
      session.id,
      idempotencyKey,
      stageInfo?.name || 'Stage Controller'
    );
    if (!res?.success || !res.drawnResult) {
      setErrorMessage(res?.error || 'Unable to draw next eligible Code Letter.');
      return null;
    }
    activeCardResultRef.current = res.drawnResult;
    setActiveCardResult(res.drawnResult);
    setRefreshTrigger((v) => v + 1);
    return res.drawnResult;
  }, [session, undrawnList.length, drawnResults.length, stageInfo?.name]);

  const computeClearedRatio = (ctx) => {
    const imgData = ctx.getImageData(0, 0, CARD_W, CARD_H).data;
    let cleared = 0;
    const step = 16; // sample every 4th pixel for 60fps smoothness
    let sampled = 0;
    for (let i = 3; i < imgData.length; i += step) {
      sampled += 1;
      if (imgData[i] < 40) cleared += 1;
    }
    return sampled > 0 ? cleared / sampled : 0;
  };

  const scratchAtClientPoint = (clientX, clientY) => {
    if (cardRevealed) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const drawn = ensureAtomicDrawForCurrentCard();
    if (!drawn) return;

    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * CARD_W;
    const y = ((clientY - rect.top) / rect.height) * CARD_H;

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 34, 0, Math.PI * 2);
    ctx.fill();

    sound.playScratchTick();
    strokeCountRef.current += 1;

    if (strokeCountRef.current % 4 === 0) {
      const ratio = computeClearedRatio(ctx);
      setScratchPercent(Math.min(100, Math.round(ratio * 100)));
      if (ratio >= REVEAL_THRESHOLD) {
        ctx.clearRect(0, 0, CARD_W, CARD_H);
        setScratchPercent(100);
        setCardRevealed(true);
        isDrawingRef.current = false;
        sound.playRevealChime();
      }
    }
  };

  const handlePointerDown = (e) => {
    if (cardRevealed || isAllCompleted || totalEligible === 0) return;
    e.preventDefault();
    isDrawingRef.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    scratchAtClientPoint(e.clientX, e.clientY);
  };

  const handlePointerMove = (e) => {
    if (!isDrawingRef.current || cardRevealed) return;
    e.preventDefault();
    scratchAtClientPoint(e.clientX, e.clientY);
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
  };

  const handleNextScratchCard = () => {
    setActiveCardResult(null);
    activeCardResultRef.current = null;
    setCardRevealed(false);
    setScratchPercent(0);
    strokeCountRef.current = 0;
    setErrorMessage('');
    setCardKey((k) => k + 1);
  };

  const handleResetSession = () => {
    if (!session) return;
    const confirmed = window.confirm(
      `Reset Scratch Card Draw sequence for "${selectedComp?.competitionTitle || selectedComp?.title}"?\n\nThis will clear the ${completedCount} completed draw(s) and return all eligible candidates to the undrawn pool.`
    );
    if (!confirmed) return;

    const reason = window.prompt(
      'Enter authorized reason for resetting this Scratch Card Draw sequence (recorded in audit log):'
    );
    if (!reason || !reason.trim()) return;

    const res = festivalStore.reopenOrResetDrawSession(
      session.id,
      reason.trim(),
      stageInfo?.name || 'Stage Controller'
    );
    if (res?.success) {
      handleNextScratchCard();
      setRefreshTrigger((v) => v + 1);
    } else {
      setErrorMessage(res?.error || 'Unable to reset draw sequence.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Programme Selector */}
      <div className="rounded-3xl bg-gradient-to-r from-[#7A1426] via-[#A91F35] to-[#6D1121] text-white p-6 shadow-md border border-[#E6A916]/35">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#E6A916]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>DALENZIA 2K26 · ANONYMOUS SCRATCH CARD DRAW</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-serif font-black tracking-tight">
              Code Letter Scratch Card
            </h2>
            <p className="text-xs text-[#F7F3E9]/85">
              Scratch the official gold foil to reveal each candidate’s assigned Code Letter. Participant names remain strictly hidden.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={selectedComp?.id || ''}
              onChange={(e) => setSelectedCompId(e.target.value)}
              className="px-3.5 py-2 rounded-xl bg-white text-stone-900 text-xs font-bold border border-[#E6A916]/40 max-w-xs"
            >
              {competitions.map((c) => (
                <option key={c.id} value={c.id}>
                  [{c.competitionCode || c.code}] {c.competitionTitle || c.title}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              className="p-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white cursor-pointer"
              title={soundEnabled ? 'Mute sound' : 'Enable sound'}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4 text-[#E6A916]" /> : <VolumeX className="w-4 h-4" />}
            </button>

            {completedCount > 0 && (
              <button
                type="button"
                onClick={handleResetSession}
                className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#E6A916]" />
                <span>Reset Sequence</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {errorMessage && (
        <div className="rounded-2xl bg-rose-50 border border-[#A91F35]/30 px-4 py-3 text-xs font-bold text-[#A91F35] flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Draw Progress Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="rounded-2xl bg-white border border-[#A91F35]/15 p-4 shadow-2xs flex items-center justify-between">
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-stone-500">
              Draw Progress
            </div>
            <div className="text-2xl font-black text-[#A91F35] mt-0.5">
              {completedCount} / {totalEligible} Completed
            </div>
          </div>
          <Award className="w-7 h-7 text-[#E6A916]" />
        </div>
        <div className="rounded-2xl bg-white border border-stone-200 p-4 shadow-2xs flex items-center justify-between">
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-stone-500">
              Remaining Scratch Cards
            </div>
            <div className="text-2xl font-black text-stone-900 mt-0.5">{undrawnList.length}</div>
          </div>
          <Users className="w-7 h-7 text-stone-400" />
        </div>
        <div className="rounded-2xl bg-white border border-emerald-200 p-4 shadow-2xs flex items-center justify-between">
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
              Persistence Status
            </div>
            <div className="text-sm font-extrabold text-emerald-800 mt-1">
              Auto-Saved · Refresh Safe
            </div>
          </div>
          <CheckCircle2 className="w-7 h-7 text-emerald-600" />
        </div>
      </div>

      {/* Main Scratch Card Stage + Revealed Code History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Interactive Scratch Card Arena */}
        <div className="lg:col-span-7 rounded-3xl bg-white border border-[#A91F35]/15 shadow-sm p-6 sm:p-8 flex flex-col items-center space-y-5">
          {totalEligible === 0 ? (
            <div className="py-12 text-center space-y-2 max-w-md">
              <ShieldAlert className="w-10 h-10 text-[#A91F35]/50 mx-auto" />
              <h3 className="text-base font-serif font-bold text-stone-900">
                No Participant Code Letters Assigned Yet
              </h3>
              <p className="text-xs text-stone-600">
                Assign official Participant Code Letters first under Participant Code Letters. Scratch Card draws strictly from assigned official codes.
              </p>
            </div>
          ) : isAllCompleted ? (
            <div className="py-10 text-center space-y-4 max-w-md">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto shadow-xs">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <div className="space-y-1">
                <span className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-emerald-700">
                  DRAW SEQUENCE COMPLETE
                </span>
                <h3 className="text-2xl font-serif font-black text-stone-900">
                  All {totalEligible} / {totalEligible} Code Letters Drawn
                </h3>
                <p className="text-xs text-stone-600">
                  Every eligible candidate for <strong>{selectedComp?.competitionTitle || selectedComp?.title}</strong> has been drawn once and saved reliably.
                </p>
              </div>
              <button
                type="button"
                onClick={handleResetSession}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#F7F3E9] hover:bg-[#A91F35] text-[#A91F35] hover:text-white border border-[#A91F35]/25 text-xs font-extrabold transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Completed Draw Sequence</span>
              </button>
            </div>
          ) : (
            <>
              <div className="text-center space-y-1">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F7F3E9] border border-[#E6A916]/50 text-[11px] font-extrabold text-[#A91F35]">
                  <Hand className="w-3.5 h-3.5 text-[#E6A916]" />
                  <span>
                    {cardRevealed
                      ? `Draw #${String(activeCardResult?.orderNumber || completedCount).padStart(2, '0')} Revealed`
                      : `Scratch Card #${String(completedCount + (activeCardResult ? 0 : 1)).padStart(2, '0')} of ${String(totalEligible).padStart(2, '0')}`}
                  </span>
                </span>
                <h3 className="text-lg font-serif font-bold text-stone-900">
                  {selectedComp?.competitionTitle || selectedComp?.title}
                </h3>
              </div>

              {/* Large Interactive Scratch Card */}
              <div
                key={cardKey}
                className="relative w-full max-w-[520px] aspect-[520/300] rounded-3xl overflow-hidden shadow-xl border-4 border-[#E6A916] bg-gradient-to-br from-[#520B17] via-[#A91F35] to-[#6E1222] select-none touch-none"
              >
                {/* Underneath Revealed Layer — STRICTLY CODE LETTER ONLY (No Participant Name!) */}
                <div className="absolute inset-0 flex flex-col items-center justify-center text-white p-6 text-center">
                  <span className="text-[11px] font-extrabold uppercase tracking-[0.26em] text-[#E6A916]">
                    OFFICIAL ASSIGNED CODE LETTER
                  </span>
                  <div className="text-7xl sm:text-8xl font-serif font-black tracking-wider text-white drop-shadow-md my-2">
                    {activeCardResult?.codeLetter || '•••'}
                  </div>
                  <span className="text-[11px] font-bold text-[#F7F3E9]/80">
                    Order #{String(activeCardResult?.orderNumber || completedCount + 1).padStart(2, '0')} · Anonymous Stage Entry
                  </span>
                </div>

                {/* Interactive Scratch Foil Canvas */}
                {!cardRevealed && (
                  <canvas
                    ref={canvasRef}
                    width={CARD_W}
                    height={CARD_H}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerUp}
                    className="absolute inset-0 w-full h-full cursor-crosshair touch-none"
                  />
                )}
              </div>

              {/* Progress / Next Card CTA */}
              <div className="w-full max-w-[520px] flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
                <div className="text-xs font-semibold text-stone-600">
                  {cardRevealed
                    ? 'Code Letter saved & locked against duplicate draws.'
                    : `Scratched: ${scratchPercent}% — keep scratching to reveal`}
                </div>

                {cardRevealed && (
                  <button
                    type="button"
                    onClick={handleNextScratchCard}
                    className="w-full sm:w-auto px-6 py-2.5 rounded-full bg-[#A91F35] hover:bg-[#8E182B] text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                  >
                    <span>{undrawnList.length > 0 ? 'Next Scratch Card' : 'Finish Sequence'}</span>
                    <ArrowRight className="w-4 h-4 text-[#E6A916]" />
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        {/* Completed Draw Sequence Log (Strictly Code Letters Only — Zero Names!) */}
        <div className="lg:col-span-5 rounded-3xl bg-white border border-stone-200 shadow-2xs p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-stone-100">
            <div>
              <h3 className="text-sm font-serif font-black text-stone-900">
                Revealed Code Letters ({completedCount} / {totalEligible})
              </h3>
              <p className="text-[11px] text-stone-500">
                Strictly anonymous — participant names are never shown.
              </p>
            </div>
          </div>

          {drawnResults.length === 0 ? (
            <div className="py-10 text-center text-xs text-stone-400 italic">
              No scratch cards revealed yet for this programme.
            </div>
          ) : (
            <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {[...drawnResults].reverse().map((item, idx) => (
                <div
                  key={`${item.codeLetter}-${item.orderNumber || idx}`}
                  className="rounded-2xl bg-[#F7F3E9]/80 border border-[#A91F35]/15 px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-8 h-8 rounded-xl bg-[#A91F35] text-[#E6A916] font-mono font-black text-xs flex items-center justify-center">
                      #{String(item.orderNumber || drawnResults.length - idx).padStart(2, '0')}
                    </span>
                    <div>
                      <div className="text-lg font-serif font-black text-stone-900 leading-none">
                        Code {item.codeLetter}
                      </div>
                      <div className="text-[10px] font-semibold text-stone-500 mt-0.5 inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>{formatTimeShort(item.drawnAt || item.timestamp)}</span>
                      </div>
                    </div>
                  </div>

                  <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-extrabold">
                    Drawn
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
