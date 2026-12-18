import React, { useState, useEffect } from 'react';
import {
  X,
  Download,
  FileText,
  Copy,
  Check,
  ExternalLink,
  QrCode,
  Loader2,
  ShieldCheck,
  Users
} from 'lucide-react';
import {
  OFFICIAL_TEAM_LEADER_PORTAL_LOGIN_URL,
  TEAM_LEADER_BADGE_OFFICIAL_PNG_URL,
  TEAM_LEADER_BADGE_SPEC,
  ASSISTANT_LEADER_BADGE_OFFICIAL_PNG_URL,
  ASSISTANT_LEADER_BADGE_SPEC,
  renderOfficialTeamLeaderBadgeDataUrl,
  downloadOfficialTeamLeaderBadgePng,
  downloadOfficialTeamLeaderBadgePdf,
  renderOfficialAssistantLeaderBadgeDataUrl,
  downloadOfficialAssistantLeaderBadgePng,
  downloadOfficialAssistantLeaderBadgePdf
} from '../../services/teamLeaderBadgeService';

export default function TeamLeaderBadgeQrModal({ isOpen, onClose, initialTab = 'team_leader' }) {
  const [badgeType, setBadgeType] = useState(initialTab); // 'team_leader' | 'assistant_leader'
  const [teamLeaderDataUrl, setTeamLeaderDataUrl] = useState(TEAM_LEADER_BADGE_OFFICIAL_PNG_URL);
  const [asstLeaderDataUrl, setAsstLeaderDataUrl] = useState(ASSISTANT_LEADER_BADGE_OFFICIAL_PNG_URL);
  const [rendering, setRendering] = useState(false);
  const [busyAction, setBusyAction] = useState('');
  const [copied, setCopied] = useState(false);

  const isAssistantTab = badgeType === 'assistant_leader';
  const activeSpec = isAssistantTab ? ASSISTANT_LEADER_BADGE_SPEC : TEAM_LEADER_BADGE_SPEC;
  const activePreviewUrl = isAssistantTab ? asstLeaderDataUrl : teamLeaderDataUrl;

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setRendering(true);
    Promise.allSettled([
      renderOfficialTeamLeaderBadgeDataUrl(OFFICIAL_TEAM_LEADER_PORTAL_LOGIN_URL),
      renderOfficialAssistantLeaderBadgeDataUrl(OFFICIAL_TEAM_LEADER_PORTAL_LOGIN_URL)
    ])
      .then(([tlRes, alRes]) => {
        if (cancelled) return;
        if (tlRes.status === 'fulfilled' && tlRes.value) setTeamLeaderDataUrl(tlRes.value);
        if (alRes.status === 'fulfilled' && alRes.value) setAsstLeaderDataUrl(alRes.value);
      })
      .finally(() => {
        if (!cancelled) setRendering(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleCopyUrl = () => {
    navigator.clipboard?.writeText(OFFICIAL_TEAM_LEADER_PORTAL_LOGIN_URL).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadPng = async () => {
    setBusyAction('png');
    try {
      if (isAssistantTab) {
        await downloadOfficialAssistantLeaderBadgePng(OFFICIAL_TEAM_LEADER_PORTAL_LOGIN_URL);
      } else {
        await downloadOfficialTeamLeaderBadgePng(OFFICIAL_TEAM_LEADER_PORTAL_LOGIN_URL);
      }
    } finally {
      setBusyAction('');
    }
  };

  const handleDownloadPdf = async () => {
    setBusyAction('pdf');
    try {
      if (isAssistantTab) {
        await downloadOfficialAssistantLeaderBadgePdf(OFFICIAL_TEAM_LEADER_PORTAL_LOGIN_URL);
      } else {
        await downloadOfficialTeamLeaderBadgePdf(OFFICIAL_TEAM_LEADER_PORTAL_LOGIN_URL);
      }
    } finally {
      setBusyAction('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl shadow-2xl border border-stone-200 max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-[#7A1426] to-[#A91F35] text-white px-5 py-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[10px] font-extrabold uppercase tracking-widest text-[#E6A916] flex items-center gap-1.5">
              <QrCode className="w-3.5 h-3.5" />
              <span>
                OFFICIAL LEADER BADGES · {activeSpec.widthPx}×{activeSpec.heightPx} PX · {activeSpec.dpi} DPI
              </span>
            </div>
            <h3 className="font-serif font-bold text-base sm:text-lg truncate">
              DALENZIA 2K26 Approved Team Leader &amp; Assistant Leader Badges
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Badge Type Switcher */}
        <div className="bg-white border-b border-stone-200 px-5 py-2.5 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setBadgeType('team_leader')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
              !isAssistantTab
                ? 'bg-[#A91F35] text-white shadow-xs'
                : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
            }`}
          >
            <Users className="w-3.5 h-3.5 text-[#E6A916]" />
            <span>Team Leader Badge</span>
          </button>
          <button
            type="button"
            onClick={() => setBadgeType('assistant_leader')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
              isAssistantTab
                ? 'bg-[#A91F35] text-white shadow-xs'
                : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
            }`}
          >
            <QrCode className="w-3.5 h-3.5 text-[#E6A916]" />
            <span>Assistant Leader Badge</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 bg-[#F7F3E9] grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Exact Pixel-Preserved Badge Preview */}
          <div className="lg:col-span-6 flex flex-col items-center">
            <div className="w-full max-w-[320px] rounded-2xl overflow-hidden shadow-2xl border border-stone-300 bg-white relative">
              {rendering && (
                <div className="absolute inset-0 bg-white/70 flex items-center justify-center z-10">
                  <Loader2 className="w-6 h-6 animate-spin text-[#A91F35]" />
                </div>
              )}
              <img
                src={activePreviewUrl}
                alt={
                  isAssistantTab
                    ? 'Official DALENZIA 2K26 Assistant Leader Badge with Scannable Common Team Leader Portal Login QR'
                    : 'Official DALENZIA 2K26 Team Leader Badge with Scannable Team Leader Portal Login QR'
                }
                className="w-full h-auto block"
              />
            </div>
            <p className="text-[11px] text-stone-500 mt-2 text-center font-medium">
              Approved artwork preserved pixel-for-pixel · Only QR destination updated
            </p>
          </div>

          {/* Right: QR Destination Info & Print Downloads */}
          <div className="lg:col-span-6 space-y-4">
            <div className="rounded-2xl bg-white border border-stone-200 p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#A91F35]">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Common Team Leader Portal Login URL</span>
              </div>
              <p className="text-xs text-stone-600 leading-relaxed">
                {isAssistantTab ? (
                  <>
                    Assistant Leaders scan this badge to open the exact same{' '}
                    <strong>Team Leader Portal Login</strong> page. After authenticating with their
                    Assistant Leader account, they receive their dedicated{' '}
                    <strong>Assistant Leader role-based view</strong> scoped strictly to their
                    assigned team (without Team Leader or Admin write privileges).
                  </>
                ) : (
                  <>
                    All Team Leaders use this common QR code to open the live{' '}
                    <strong>Team Leader Portal Login</strong> page and sign in with their registered
                    credentials to manage their assigned team dashboard (NAJMOVA or HIKMORA).
                  </>
                )}
              </p>

              <div className="p-3 rounded-xl bg-[#FAF7F0] border border-[#E6A916]/45 flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-[#A91F35] truncate">
                  {OFFICIAL_TEAM_LEADER_PORTAL_LOGIN_URL}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-stone-100 border border-stone-200 text-[11px] font-bold text-stone-700 inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copied ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                  <a
                    href={OFFICIAL_TEAM_LEADER_PORTAL_LOGIN_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 rounded-lg bg-[#A91F35] hover:bg-[#8E182B] text-white"
                    title="Open Team Leader Portal Login"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-stone-200 p-4 space-y-3">
              <div className="text-xs font-extrabold uppercase tracking-wider text-stone-800">
                Print-Ready {isAssistantTab ? 'Assistant Leader' : 'Team Leader'} Badge Export (300 DPI)
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px] text-stone-600 bg-stone-50 p-3 rounded-xl border border-stone-200/70">
                <div>
                  <span className="text-stone-400 block">Resolution</span>
                  <strong className="font-mono text-stone-800">
                    {activeSpec.widthPx} × {activeSpec.heightPx} px
                  </strong>
                </div>
                <div>
                  <span className="text-stone-400 block">Print Size (300 DPI)</span>
                  <strong className="font-mono text-stone-800">
                    {activeSpec.widthMm} × {activeSpec.heightMm} mm
                  </strong>
                </div>
              </div>

              <button
                type="button"
                disabled={busyAction !== ''}
                onClick={handleDownloadPng}
                className="w-full py-2.5 px-4 rounded-xl bg-[#A91F35] hover:bg-[#8E182B] text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
              >
                {busyAction === 'png' ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#E6A916]" />
                ) : (
                  <Download className="w-4 h-4 text-[#E6A916]" />
                )}
                <span>
                  Download High-Res {isAssistantTab ? 'Assistant Leader' : 'Team Leader'} Badge (PNG)
                </span>
              </button>

              <button
                type="button"
                disabled={busyAction !== ''}
                onClick={handleDownloadPdf}
                className="w-full py-2.5 px-4 rounded-xl bg-[#F7F3E9] hover:bg-[#E6A916]/25 border border-[#A91F35]/25 text-[#A91F35] text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {busyAction === 'pdf' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <FileText className="w-4 h-4" />
                )}
                <span>
                  Download Print-Ready {isAssistantTab ? 'Assistant Leader' : 'Team Leader'} Badge (300 DPI PDF)
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
