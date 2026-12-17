import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Play,
  Pause,
  Square,
  Bell,
  BellOff,
  RotateCcw,
  Clock,
  Volume2,
  VolumeX
} from 'lucide-react';

function playBrassBell(repeatCount = 2) {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    for (let i = 0; i < repeatCount; i += 1) {
      const start = now + i * 0.42;
      const osc = ctx.createOscillator();
      const harmonic = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      harmonic.type = 'triangle';
      osc.frequency.setValueAtTime(880, start);
      harmonic.frequency.setValueAtTime(1760, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.28, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.38);
      osc.connect(gain);
      harmonic.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      harmonic.start(start);
      osc.stop(start + 0.4);
      harmonic.stop(start + 0.4);
    }
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, repeatCount * 480 + 250);
  } catch {
    // Non-fatal audio fallback
  }
}

export function formatElapsedTime(totalSeconds) {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function JudgePerformanceTimerBar({
  competitionId,
  candidates = [],
  activeCandidateKey,
  onSelectCandidate,
  recordedTimes = {},
  onRecordTime,
  externalStartTrigger = null
}) {
  const [limitMinutes, setLimitMinutes] = useState(5);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [bellRinging, setBellRinging] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const warningPlayedRef = useRef(false);
  const limitPlayedRef = useRef(false);
  const bellIntervalRef = useRef(null);

  const activeCandidate =
    candidates.find((c) => c.idKey === activeCandidateKey) || candidates[0] || null;
  const activeKey = activeCandidate?.idKey || '';
  const limitSeconds = Math.max(1, Number(limitMinutes) || 5) * 60;
  const isOverLimit = elapsedSeconds >= limitSeconds;

  const stopBellLoop = useCallback(() => {
    if (bellIntervalRef.current) {
      clearInterval(bellIntervalRef.current);
      bellIntervalRef.current = null;
    }
    setBellRinging(false);
  }, []);

  // Reset timer when competition changes
  useEffect(() => {
    setIsRunning(false);
    setElapsedSeconds(0);
    warningPlayedRef.current = false;
    limitPlayedRef.current = false;
    stopBellLoop();
  }, [competitionId, stopBellLoop]);

  // Allow clicking "Start Time Now" directly from any candidate row
  useEffect(() => {
    if (!externalStartTrigger?.key) return;
    stopBellLoop();
    warningPlayedRef.current = false;
    limitPlayedRef.current = false;
    setElapsedSeconds(0);
    setIsRunning(true);
  }, [externalStartTrigger, stopBellLoop]);

  // Main 1-second tick loop
  useEffect(() => {
    if (!isRunning) return undefined;
    const timer = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isRunning]);

  // Warning chime (1 min remaining) & Final Time Limit Bell
  useEffect(() => {
    if (!isRunning) return;

    // Gentle 1-minute warning chime (only when limit >= 2 minutes)
    if (
      limitSeconds >= 120 &&
      elapsedSeconds === limitSeconds - 60 &&
      !warningPlayedRef.current
    ) {
      warningPlayedRef.current = true;
      if (soundEnabled) playBrassBell(1);
    }

    // Time limit reached -> start Bell Alert
    if (elapsedSeconds >= limitSeconds && !limitPlayedRef.current) {
      limitPlayedRef.current = true;
      setBellRinging(true);
      if (soundEnabled) playBrassBell(3);
      if (bellIntervalRef.current) clearInterval(bellIntervalRef.current);
      bellIntervalRef.current = setInterval(() => {
        if (soundEnabled) playBrassBell(2);
      }, 4500);
    }
  }, [elapsedSeconds, limitSeconds, isRunning, soundEnabled]);

  useEffect(() => {
    return () => {
      if (bellIntervalRef.current) clearInterval(bellIntervalRef.current);
    };
  }, []);

  const handleStartNow = () => {
    if (!activeKey) return;
    if (isOverLimit) {
      setElapsedSeconds(0);
      warningPlayedRef.current = false;
      limitPlayedRef.current = false;
      stopBellLoop();
    }
    setIsRunning(true);
  };

  const handlePause = () => {
    setIsRunning(false);
    stopBellLoop();
  };

  const handleStopAndSave = () => {
    setIsRunning(false);
    stopBellLoop();
    if (activeKey && elapsedSeconds > 0 && onRecordTime) {
      onRecordTime(activeKey, {
        seconds: elapsedSeconds,
        formatted: formatElapsedTime(elapsedSeconds),
        limitMinutes,
        exceeded: elapsedSeconds > limitSeconds,
        recordedAt: new Date().toISOString()
      });
    }
  };

  const handleReset = () => {
    setIsRunning(false);
    stopBellLoop();
    setElapsedSeconds(0);
    warningPlayedRef.current = false;
    limitPlayedRef.current = false;
  };

  return (
    <div
      className={`rounded-2xl border p-4 sm:p-5 transition-all space-y-4 ${
        bellRinging
          ? 'bg-rose-50 border-[#A91F35] ring-2 ring-[#A91F35]/40 shadow-md'
          : isRunning
          ? 'bg-[#FAF7F0] border-[#E6A916] shadow-sm'
          : 'bg-white border-stone-200'
      }`}
    >
      {/* Top Row: Title + Candidate Code Selector + Time Limit */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              bellRinging
                ? 'bg-[#A91F35] text-[#E6A916] animate-bounce'
                : 'bg-[#A91F35]/10 text-[#A91F35]'
            }`}
          >
            {bellRinging ? <Bell className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
          </div>
          <div>
            <div className="text-[10px] font-black uppercase tracking-widest text-[#A91F35]">
              Judge Live Performance Timer &amp; Bell
            </div>
            <div className="text-xs font-bold text-stone-700">
              {activeCandidate ? (
                <>
                  Timing Code Letter:{' '}
                  <span className="px-2 py-0.5 rounded-md bg-[#A91F35] text-white font-mono font-black">
                    {activeCandidate.codeLetter || '—'}
                  </span>{' '}
                  <span className="text-stone-500 font-normal">({activeCandidate.name})</span>
                </>
              ) : (
                'Select a participant to time performance'
              )}
            </div>
          </div>
        </div>

        {/* Time Limit Presets + Sound Toggle */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold text-stone-500">Time Limit:</span>
          {[3, 5, 7, 10].map((m) => (
            <button
              key={m}
              type="button"
              disabled={isRunning}
              onClick={() => setLimitMinutes(m)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border transition-all cursor-pointer disabled:opacity-50 ${
                limitMinutes === m
                  ? 'bg-[#A91F35] text-white border-[#A91F35]'
                  : 'bg-stone-50 text-stone-700 border-stone-200 hover:border-[#A91F35]/40'
              }`}
            >
              {m}m
            </button>
          ))}
          <input
            type="number"
            min={1}
            max={60}
            disabled={isRunning}
            value={limitMinutes}
            onChange={(e) => setLimitMinutes(Math.max(1, Math.min(60, Number(e.target.value) || 1)))}
            className="w-14 px-2 py-1 rounded-lg bg-stone-50 border border-stone-200 text-xs font-mono font-bold text-center text-stone-800 disabled:opacity-50"
            title="Custom Time Limit (minutes)"
          />
          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            className="p-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 cursor-pointer"
            title={soundEnabled ? 'Mute Bell Sound' : 'Enable Bell Sound'}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 text-[#A91F35]" /> : <VolumeX className="w-4 h-4 text-stone-400" />}
          </button>
        </div>
      </div>

      {/* Code Letter Quick Switcher Pills (A, B, C, D...) */}
      {candidates.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {candidates.map((cand) => {
            const selected = cand.idKey === activeKey;
            const rec = recordedTimes[cand.idKey];
            return (
              <button
                key={cand.idKey}
                type="button"
                disabled={isRunning && !selected}
                onClick={() => {
                  if (onSelectCandidate) onSelectCandidate(cand.idKey);
                  setElapsedSeconds(rec?.seconds || 0);
                  warningPlayedRef.current = false;
                  limitPlayedRef.current = false;
                  stopBellLoop();
                }}
                className={`px-2.5 py-1 rounded-xl text-xs font-extrabold border transition-all cursor-pointer disabled:opacity-45 inline-flex items-center gap-1.5 ${
                  selected
                    ? 'bg-[#A91F35] text-white border-[#A91F35] shadow-xs'
                    : 'bg-white text-stone-700 border-stone-200 hover:border-[#A91F35]/40'
                }`}
              >
                <span className="font-mono">{cand.codeLetter || '—'}</span>
                {rec?.formatted && (
                  <span
                    className={`text-[10px] font-mono px-1.5 py-0.5 rounded-md ${
                      selected ? 'bg-white/20 text-[#E6A916]' : 'bg-stone-100 text-stone-600'
                    }`}
                  >
                    {rec.formatted}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Stopwatch Readout & Action Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-stone-200/80">
        <div className="flex items-center gap-4">
          <div
            className={`font-mono text-3xl sm:text-4xl font-black tracking-tight ${
              isOverLimit ? 'text-[#A91F35]' : isRunning ? 'text-stone-900' : 'text-stone-700'
            }`}
          >
            {formatElapsedTime(elapsedSeconds)}
          </div>
          <div className="text-[11px] font-bold">
            {bellRinging ? (
              <span className="px-2.5 py-1 rounded-full bg-[#A91F35] text-[#E6A916] uppercase tracking-wider animate-pulse">
                Time Limit Reached · Bell Ringing
              </span>
            ) : isOverLimit ? (
              <span className="text-[#A91F35]">
                Over Limit (+{formatElapsedTime(elapsedSeconds - limitSeconds)})
              </span>
            ) : (
              <span className="text-stone-500">
                Remaining: <strong className="font-mono text-stone-800">{formatElapsedTime(limitSeconds - elapsedSeconds)}</strong>
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {bellRinging && (
            <button
              type="button"
              onClick={handleStopAndSave}
              className="px-4 py-2 rounded-xl bg-[#A91F35] hover:bg-[#8E182B] text-white text-xs font-black inline-flex items-center gap-1.5 shadow-md cursor-pointer"
            >
              <BellOff className="w-4 h-4 text-[#E6A916]" />
              <span>Bell Off &amp; Stop ({formatElapsedTime(elapsedSeconds)})</span>
            </button>
          )}

          {!isRunning ? (
            <button
              type="button"
              disabled={!activeKey}
              onClick={handleStartNow}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-40"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Time Start Now</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handlePause}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-stone-900 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Pause className="w-3.5 h-3.5" />
              <span>Pause</span>
            </button>
          )}

          {!bellRinging && (isRunning || elapsedSeconds > 0) && (
            <button
              type="button"
              onClick={handleStopAndSave}
              className="px-4 py-2 rounded-xl bg-[#A91F35] hover:bg-[#8E182B] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Square className="w-3.5 h-3.5 fill-current text-[#E6A916]" />
              <span>Stop &amp; Save Time</span>
            </button>
          )}

          {elapsedSeconds > 0 && !isRunning && (
            <button
              type="button"
              onClick={handleReset}
              className="p-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-600 cursor-pointer"
              title="Reset Timer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
