import React, { useState, useEffect } from 'react';
import {
  Mic2,
  Plus,
  Edit2,
  Power,
  Shield,
  KeyRound,
  UserCheck,
  UserX,
  FileText,
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  X,
  Save,
  RotateCcw,
  Layers,
  Calendar,
  ClipboardCheck,
  Trash2
} from 'lucide-react';
import { festivalStore } from '../admin/data/festivalStore';
import { OFFICIAL_STAGES } from '../admin/data/officialCharterData';
import OffStageOperationsPanel from './OffStageOperationsPanel';
import { PendingStageProgrammesPanel, OnStageSchedulingPanel } from './PendingAndOnStagePanel';
import { issueAuthorizedStagePortalHandoff } from '../services/stagePortalAccessService';

export default function StageManagementModule({ actorSession = null, portalRole = 'MAIN_ADMIN' }) {
  const [stages, setStages] = useState(() => festivalStore.getProgrammeStages());
  const [controllers, setControllers] = useState(() => festivalStore.getStageControllers());
  const [pendingSummary, setPendingSummary] = useState(() => festivalStore.getPendingStageProgrammes());
  const [preselectedOffStageCompId, setPreselectedOffStageCompId] = useState('');
  const [preselectedOnStageCompId, setPreselectedOnStageCompId] = useState('');
  const [activeSection, setActiveSection] = useState('stages'); // 'stages' | 'controllers' | 'rules' | 'pending_programmes' | 'offstage_scheduling' | 'onstage_scheduling' | 'offstage_attendance'
  const [toast, setToast] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  // Stage Form Modal
  const [stageModalOpen, setStageModalOpen] = useState(false);
  const [editingStageId, setEditingStageId] = useState(null);
  const [stageForm, setStageForm] = useState({
    name: '',
    stageNumber: '',
    code: '',
    venue: '',
    capacity: '300',
    status: 'Active',
    assignedControllerId: '',
    rules: '',
    controllerInstructions: '',
    operationalGuidelines: '',
    importantNotices: ''
  });

  // Controller Account Form Modal
  const [ctrlModalOpen, setCtrlModalOpen] = useState(false);
  const [editingCtrlId, setEditingCtrlId] = useState(null);
  const [ctrlForm, setCtrlForm] = useState({
    name: '',
    username: '',
    password: '',
    phone: '',
    stageId: '',
    status: 'Active'
  });

  // Selected Stage for Rules & Instructions tab
  const [selectedRuleStageId, setSelectedRuleStageId] = useState('');
  const [rulesDraft, setRulesDraft] = useState({
    rules: '',
    controllerInstructions: '',
    operationalGuidelines: '',
    importantNotices: ''
  });

  const actorInfo = {
    role: actorSession?.role || actorSession?.roleKey || portalRole,
    name: actorSession?.name || actorSession?.user || (portalRole === 'CONVENER' ? 'Festival Convener' : 'Main Admin'),
    id: actorSession?.id || actorSession?.uid || portalRole
  };

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const refresh = () => {
    const nextStages = [...festivalStore.getProgrammeStages()];
    const nextCtrls = [...festivalStore.getStageControllers()];
    setStages(nextStages);
    setControllers(nextCtrls);
    setPendingSummary(festivalStore.getPendingStageProgrammes());
  };

  useEffect(() => {
    refresh();
    festivalStore.refreshOperationalCloudData(actorInfo).catch(() => {});
    const unsub = festivalStore.subscribe(refresh);
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!selectedRuleStageId && stages.length > 0) {
      const first = stages[0];
      setSelectedRuleStageId(first.id);
      setRulesDraft({
        rules: first.rules || '',
        controllerInstructions: first.controllerInstructions || '',
        operationalGuidelines: first.operationalGuidelines || '',
        importantNotices: first.importantNotices || ''
      });
    }
  }, [stages, selectedRuleStageId]);

  const handleSelectRuleStage = (stageId) => {
    setSelectedRuleStageId(stageId);
    const st = stages.find(s => s.id === stageId);
    if (st) {
      setRulesDraft({
        rules: st.rules || '',
        controllerInstructions: st.controllerInstructions || '',
        operationalGuidelines: st.operationalGuidelines || '',
        importantNotices: st.importantNotices || ''
      });
    }
  };

  const openAddStageModal = () => {
    setEditingStageId(null);
    setErrorMsg('');
    setStageForm({
      name: '',
      stageNumber: String(stages.length + 1),
      code: '',
      venue: '',
      capacity: '300',
      status: 'Active',
      assignedControllerId: '',
      rules: '',
      controllerInstructions: '',
      operationalGuidelines: '',
      importantNotices: ''
    });
    setStageModalOpen(true);
  };

  const openEditStageModal = (stage) => {
    setEditingStageId(stage.id);
    setErrorMsg('');
    setStageForm({
      name: stage.name || '',
      stageNumber: stage.stageNumber || '',
      code: stage.code || stage.id || '',
      venue: stage.venue || stage.name || '',
      capacity: String(stage.capacity || 300),
      status: stage.status || 'Active',
      assignedControllerId: stage.assignedControllerId || '',
      rules: stage.rules || '',
      controllerInstructions: stage.controllerInstructions || '',
      operationalGuidelines: stage.operationalGuidelines || '',
      importantNotices: stage.importantNotices || ''
    });
    setStageModalOpen(true);
  };

  const handleSaveStage = (e) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      if (editingStageId) {
        festivalStore.updateProgrammeStage(editingStageId, stageForm, actorInfo);
        showToast(`Updated stage "${stageForm.name}".`);
      } else {
        festivalStore.addProgrammeStage(stageForm, actorInfo);
        showToast(`Created stage "${stageForm.name}".`);
      }
      setStageModalOpen(false);
      refresh();
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to save stage.');
    }
  };

  const handleToggleStage = (stage) => {
    try {
      const res = festivalStore.toggleProgrammeStageStatus(stage.id, actorInfo);
      showToast(`Stage "${stage.name}" marked as ${res.stage.status}.`);
      refresh();
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to toggle stage status.');
    }
  };

  const openAddControllerModal = () => {
    setEditingCtrlId(null);
    setErrorMsg('');
    setCtrlForm({
      name: '',
      username: '',
      password: '',
      phone: '',
      stageId: stages[0]?.id || '',
      status: 'Active'
    });
    setCtrlModalOpen(true);
  };

  const openEditControllerModal = (ctrl) => {
    setEditingCtrlId(ctrl.id);
    setErrorMsg('');
    setCtrlForm({
      name: ctrl.name || '',
      username: (ctrl.username || (ctrl.loginUsername || '').replace(/@stagecontroller$/i, '')),
      password: '', // Never display existing passwords
      phone: ctrl.phone || '',
      stageId: ctrl.stageId || '',
      status: ctrl.status || 'Active'
    });
    setCtrlModalOpen(true);
  };

  const handleSaveController = (e) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      festivalStore.upsertStageControllerAccount(
        {
          id: editingCtrlId || undefined,
          ...ctrlForm
        },
        actorInfo
      );
      showToast(editingCtrlId ? `Updated controller "${ctrlForm.name}".` : `Created controller "${ctrlForm.name}".`);
      setCtrlModalOpen(false);
      refresh();
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to save controller account.');
    }
  };

  const handleToggleControllerStatus = (ctrl) => {
    try {
      const res = festivalStore.toggleStageControllerStatus(ctrl.id, actorInfo);
      showToast(`Controller ${ctrl.loginUsername} marked as ${res.status}.`);
      refresh();
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to update controller status.');
    }
  };

  const handleResetControllerPassword = (ctrl) => {
    if (!window.confirm(`Reset password for Stage Controller ${ctrl.name} (${ctrl.loginUsername})?`)) return;
    try {
      festivalStore.resetStageControllerPassword(ctrl.id, actorInfo);
      showToast(`Password reset completed for ${ctrl.loginUsername}.`);
      refresh();
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to reset controller password.');
    }
  };

  const handleDeleteController = (ctrl) => {
    if (!window.confirm(`Remove Stage Controller "${ctrl.name}" (${ctrl.loginUsername})? This will detach any stage assignment for this controller.`)) return;
    setErrorMsg('');
    try {
      festivalStore.deleteStageControllerAccount(ctrl.id, actorInfo);
      showToast(`Removed Stage Controller "${ctrl.name}".`);
      refresh();
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to remove Stage Controller account.');
    }
  };

  const handleSaveRules = (e) => {
    e.preventDefault();
    if (!selectedRuleStageId) return;
    try {
      festivalStore.updateProgrammeStage(selectedRuleStageId, rulesDraft, actorInfo);
      showToast('Stage rules & controller instructions synced to Stage Controller Portal.');
      refresh();
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to save stage instructions.');
    }
  };

  const activeStagesCount = stages.filter(s => (s.status || 'Active') === 'Active').length;
  const activeControllersCount = controllers.filter(c => (c.status || 'Active') === 'Active').length;
  const cloudWarning = festivalStore.getLastCloudSyncError ? festivalStore.getLastCloudSyncError() : '';

  const handleSyncFirebase = async () => {
    setErrorMsg('');
    try {
      const res = await festivalStore.refreshOperationalCloudData(actorInfo);
      refresh();
      if (res?.lastCloudSyncError) {
        setErrorMsg(res.lastCloudSyncError);
      } else {
        showToast(
          `Synced from Firebase: ${res?.counts?.stages ?? 0} Stage(s), ${res?.counts?.offStageSchedules ?? 0} Off Stage Schedule(s).`
        );
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to sync from Firebase.');
    }
  };

  const handleOpenDirectStagePortal = ({ stage, controller, fallbackStageId, fallbackLabel }) => {
    setErrorMsg('');
    const targetStageId = stage?.id || controller?.stageId || fallbackStageId || '';
    if (!targetStageId) {
      setErrorMsg('No assigned stage found for this controller.');
      return;
    }
    try {
      const { url } = issueAuthorizedStagePortalHandoff({
        stageId: targetStageId,
        controllerId: controller?.id || stage?.assignedControllerId || '',
        stageName: stage?.name || controller?.stageName || fallbackLabel || targetStageId,
        controllerName: controller?.name || '',
        loginUsername: controller?.loginUsername || '',
        actorSession,
        portalRole
      });
      const targetFullUrl = `${window.location.origin}/${url}`;
      const win = window.open(targetFullUrl, '_blank');
      if (!win) {
        window.location.hash = url;
      }
      showToast(`Opened ${fallbackLabel || stage?.name || targetStageId} Stage Controller Portal directly.`);
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to open Stage Controller Portal.');
    }
  };

  // Dynamically build Direct Stage Controller Access cards for ALL configured stages (Stage 01, 02, 03, ...)
  const ACCENT_PALETTE = [
    'from-[#A91F35] to-[#7A1426]',
    'from-[#B45309] to-[#78350F]',
    'from-[#0F766E] to-[#115E59]',
    'from-[#4338CA] to-[#312E81]'
  ];
  const directAccessControllers = (stages.length > 0 ? stages : [
    { id: 'STG-01', name: 'Giza (الجيزة)', venue: 'Giza', stageNumber: '01', status: 'Active' },
    { id: 'STG-02', name: 'Saqqara (سقارة)', venue: 'Saqqara', stageNumber: '02', status: 'Active' }
  ]).map((stage, idx) => {
    const numStr = String(stage.stageNumber || (idx + 1)).padStart(2, '0');
    const controller =
      controllers.find((c) => c && (c.id === stage.assignedControllerId || c.stageId === stage.id)) ||
      null;
    return {
      key: stage.id || `stage-${numStr}`,
      title: stage.name || `Stage ${numStr}`,
      stageBadge: `STAGE ${numStr}`,
      defaultStageId: stage.id || `STG-${numStr}`,
      accent: ACCENT_PALETTE[idx % ACCENT_PALETTE.length],
      stage,
      controller
    };
  });

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed top-5 right-5 z-50 px-4 py-3 rounded-2xl bg-emerald-700 text-white text-xs font-bold shadow-xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{toast}</span>
        </div>
      )}

      {/* Header */}
      <div className="bg-gradient-to-r from-[#A91F35] via-[#8B1A2C] to-[#5c0f1b] rounded-3xl p-6 text-white shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-[#E6A916] text-[10px] font-black uppercase tracking-wider border border-white/15">
            <Mic2 className="w-3.5 h-3.5" />
            <span>Existing Stage Controller Portal Management</span>
          </div>
          <h1 className="text-2xl font-serif font-black">Stage Management</h1>
          <p className="text-xs text-stone-200 max-w-2xl">
            Configure genuine festival stages, assign Stage Controller accounts, and publish stage-specific rules &amp; notices directly to the existing Stage Controller Portal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={openAddStageModal}
            className="px-4 py-2 rounded-xl bg-[#E6A916] hover:bg-[#f0b52b] text-[#A91F35] text-xs font-black flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Stage</span>
          </button>
          <button
            type="button"
            onClick={openAddControllerModal}
            className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Shield className="w-3.5 h-3.5 text-[#E6A916]" />
            <span>Add Controller</span>
          </button>
          <button
            type="button"
            onClick={handleSyncFirebase}
            className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            title="Reload Stages, Controllers and Off Stage schedules from Firebase"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#E6A916]" />
            <span>Sync Firebase</span>
          </button>
        </div>
      </div>

      {cloudWarning && (
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{cloudWarning}</span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl p-4 border border-stone-200">
          <div className="text-[10px] font-bold uppercase text-stone-500">Configured Stages</div>
          <div className="text-2xl font-black text-stone-900 mt-0.5">{stages.length}</div>
          <div className="text-[11px] text-emerald-700 font-semibold">{activeStagesCount} Active</div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-stone-200">
          <div className="text-[10px] font-bold uppercase text-stone-500">Stage Controllers</div>
          <div className="text-2xl font-black text-[#A91F35] mt-0.5">{controllers.length}</div>
          <div className="text-[11px] text-stone-500">{activeControllersCount} Active Accounts</div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-stone-200">
          <div className="text-[10px] font-bold uppercase text-stone-500">Rules Published</div>
          <div className="text-2xl font-black text-amber-700 mt-0.5">
            {stages.filter(s => s.rules || s.controllerInstructions || s.importantNotices).length}
          </div>
          <div className="text-[11px] text-stone-500">Synced to Stage Portal</div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-stone-200">
          <div className="text-[10px] font-bold uppercase text-stone-500">Competition Dropdown</div>
          <div className="text-2xl font-black text-emerald-700 mt-0.5">{activeStagesCount}</div>
          <div className="text-[11px] text-stone-500">Live Active Venues</div>
        </div>
      </div>

      {/* Direct Stage Controller Portal Access Cards (FAJR & UFUQ) */}
      <div className="bg-white rounded-3xl p-5 border border-[#E6A916]/35 shadow-xs space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-black uppercase tracking-widest text-[#A91F35] flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-[#E6A916]" />
              <span>Authorized Direct Stage Controller Access ({portalRole === 'CONVENER' ? 'Convener' : 'Admin'})</span>
            </div>
            <h2 className="text-base font-serif font-black text-stone-900 mt-0.5">
              Stage Controllers — All Configured Stages ({directAccessControllers.length})
            </h2>
          </div>
          <span className="text-[11px] font-semibold text-stone-500">
            Opens each stage&apos;s isolated controller dashboard directly without re-login
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {directAccessControllers.map(({ key, title, stageBadge, defaultStageId, accent, stage, controller }) => {
            const resolvedStageName = stage?.name || controller?.stageName || title;
            const resolvedVenue = stage?.venue || stage?.locationDesc || 'Official Festival Stage';
            const resolvedStatus = controller?.status || stage?.status || 'Active';
            const isActive = resolvedStatus === 'Active';
            return (
              <div
                key={key}
                className="rounded-2xl border border-stone-200 bg-[#FAF7F0] p-4 flex flex-col justify-between gap-3.5 hover:border-[#A91F35]/40 transition-all"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${accent} text-white flex items-center justify-center shadow-sm shrink-0`}>
                      <Mic2 className="w-5 h-5 text-[#E6A916]" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-black text-stone-900 tracking-tight">{title}</h3>
                        <span className="px-2 py-0.5 rounded-md bg-[#A91F35]/10 text-[#A91F35] text-[10px] font-black font-mono">
                          {stage?.code || defaultStageId}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-[#E6A916]/20 text-amber-900 text-[10px] font-black">
                          {stageBadge}
                        </span>
                      </div>
                      <div className="text-xs font-bold text-stone-700 mt-0.5 truncate">
                        Assigned Stage: {resolvedStageName}
                      </div>
                      <div className="text-[11px] text-stone-500 truncate">
                        {resolvedVenue}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                      isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-200 text-stone-600'
                    }`}
                  >
                    {resolvedStatus}
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2.5 border-t border-stone-200/80">
                  <div className="text-[11px] text-stone-600 min-w-0">
                    <div className="font-bold text-stone-800 truncate">
                      Controller: {controller?.name || 'Stage Controller'}
                    </div>
                    <div className="font-mono text-[10px] text-stone-500 truncate">
                      {controller?.loginUsername || `${defaultStageId.toLowerCase()}@stagecontroller`}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleOpenDirectStagePortal({
                        stage,
                        controller,
                        fallbackStageId: defaultStageId,
                        fallbackLabel: title
                      })
                    }
                    className="px-4 py-2 rounded-xl bg-[#A91F35] hover:bg-[#8B1A2C] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm transition-all active:scale-95 shrink-0 cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-[#E6A916]" />
                    <span>Open Stage Portal</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex items-center gap-2 bg-white p-2 rounded-2xl border border-stone-200 overflow-x-auto">
        {[
          { id: 'stages', label: `Stage Configuration (${stages.length})`, icon: Layers },
          { id: 'controllers', label: `Controller Accounts (${controllers.length})`, icon: Shield },
          { id: 'rules', label: 'Stage Rules & Instructions', icon: FileText },
          { id: 'offstage_scheduling', label: `Off Stage Scheduling (${pendingSummary.offStageScheduledCount}/${pendingSummary.offStageTotal})`, icon: Calendar },
          { id: 'onstage_scheduling', label: `On Stage Scheduling (${pendingSummary.onStageScheduledCount}/${pendingSummary.onStageTotal})`, icon: Mic2 },
          { id: 'pending_programmes', label: `Pending Programmes (${pendingSummary.totalPending})`, icon: AlertCircle },
          { id: 'offstage_attendance', label: 'Stage Attendance Reports & PDFs', icon: ClipboardCheck }
        ].map(tab => {
          const Icon = tab.icon;
          const active = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSection(tab.id)}
              className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                active ? 'bg-[#A91F35] text-white' : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* TAB 1: STAGE CONFIGURATION */}
      {activeSection === 'stages' && (
        <div className="bg-white rounded-3xl border border-stone-200 overflow-hidden">
          {stages.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <div className="text-sm font-bold text-stone-800">No Genuine Stages Configured Yet</div>
              <p className="text-xs text-stone-500 max-w-md mx-auto">
                Click <strong>Add Stage</strong> above to create official DALENZIA FEST 2K26 stages. Active stages automatically populate the Competition Stage / Venue dropdown.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF7F0] border-b border-stone-200 text-stone-600 font-bold uppercase text-[10px]">
                  <tr>
                    <th className="py-3 px-4">Code / No.</th>
                    <th className="py-3 px-4">Stage Name &amp; Venue</th>
                    <th className="py-3 px-4">Assigned Controller</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {stages.map(st => {
                    const assignedCtrl = controllers.find(c => c.id === st.assignedControllerId || c.stageId === st.id);
                    const isActive = (st.status || 'Active') === 'Active';
                    return (
                      <tr key={st.id} className="hover:bg-[#F7F3E9]/40">
                        <td className="py-3.5 px-4 font-mono font-bold text-[#A91F35]">
                          {st.code || st.id}
                          {st.stageNumber && <div className="text-[10px] text-stone-400">Stage #{st.stageNumber}</div>}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-stone-900">{st.name}</div>
                          <div className="text-[10px] text-stone-500">{st.venue || st.locationDesc || 'Official Venue'}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          {assignedCtrl ? (
                            <div>
                              <div className="font-bold text-stone-800">{assignedCtrl.name}</div>
                              <div className="text-[10px] font-mono text-stone-500">{assignedCtrl.loginUsername}</div>
                            </div>
                          ) : (
                            <span className="text-stone-400 italic">Unassigned</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-200 text-stone-600'
                          }`}>
                            {st.status || 'Active'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right space-x-2 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() =>
                              handleOpenDirectStagePortal({
                                stage: st,
                                controller: assignedCtrl,
                                fallbackStageId: st.id,
                                fallbackLabel: st.name
                              })
                            }
                            className="px-2.5 py-1 rounded-lg bg-[#A91F35] hover:bg-[#8B1A2C] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <ExternalLink className="w-3 h-3 text-[#E6A916]" /> Open Stage Portal
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditStageModal(st)}
                            className="px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Edit2 className="w-3 h-3" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleStage(st)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                              isActive ? 'bg-amber-50 hover:bg-amber-100 text-amber-800' : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            <Power className="w-3 h-3" /> {isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: STAGE CONTROLLER ACCOUNTS */}
      {activeSection === 'controllers' && (
        <div className="bg-white rounded-3xl border border-stone-200 overflow-hidden">
          <div className="p-4 border-b border-stone-100 flex items-center justify-between">
            <div className="text-xs text-stone-500">
              Existing passwords are never displayed or stored in plain text in Firestore. Use Edit or Reset Password for secure credential setup.
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF7F0] border-b border-stone-200 text-stone-600 font-bold uppercase text-[10px]">
                <tr>
                  <th className="py-3 px-4">Controller Name</th>
                  <th className="py-3 px-4">Login Username</th>
                  <th className="py-3 px-4">Assigned Stage</th>
                  <th className="py-3 px-4 text-center">Password Status</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {controllers.map(ctrl => (
                  <tr key={ctrl.id} className="hover:bg-[#F7F3E9]/40">
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-stone-900">{ctrl.name}</div>
                      <div className="text-[10px] font-mono text-stone-400">{ctrl.id}</div>
                    </td>
                    <td className="py-3.5 px-4 font-mono font-bold text-[#A91F35]">{ctrl.loginUsername}</td>
                    <td className="py-3.5 px-4 font-semibold text-stone-700">
                      {stages.find(s => s.id === ctrl.stageId)?.name || ctrl.stageName || ctrl.stageId || 'Unassigned'}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        ctrl.passwordChanged ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'
                      }`}>
                        {ctrl.passwordChanged ? 'Set' : 'Reset Required'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        ctrl.status === 'Active' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                      }`}>
                        {ctrl.status || 'Active'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          handleOpenDirectStagePortal({
                            stage: stages.find(s => s.id === ctrl.stageId) || null,
                            controller: ctrl,
                            fallbackStageId: ctrl.stageId,
                            fallbackLabel: stages.find(s => s.id === ctrl.stageId)?.name || ctrl.stageName || ctrl.name
                          })
                        }
                        className="px-2.5 py-1 rounded-lg bg-[#A91F35] hover:bg-[#8B1A2C] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ExternalLink className="w-3 h-3 text-[#E6A916]" /> Open Stage Portal
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditControllerModal(ctrl)}
                        className="px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-[11px] font-bold cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResetControllerPassword(ctrl)}
                        className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" /> Reset Pass
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleControllerStatus(ctrl)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                          ctrl.status === 'Active' ? 'bg-rose-50 hover:bg-rose-100 text-rose-700' : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {ctrl.status === 'Active' ? <UserX className="w-3 h-3" /> : <UserCheck className="w-3 h-3" />}
                        {ctrl.status === 'Active' ? 'Deactivate' : 'Activate'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteController(ctrl)}
                        className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        title="Remove Stage Controller account"
                      >
                        <Trash2 className="w-3 h-3" /> Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: STAGE RULES & INSTRUCTIONS */}
      {activeSection === 'rules' && (
        <div className="bg-white rounded-3xl p-6 border border-stone-200 space-y-4">
          {stages.length === 0 ? (
            <div className="text-xs text-stone-500 text-center py-8">
              Add at least one genuine stage first to configure stage-specific rules and controller instructions.
            </div>
          ) : (
            <form onSubmit={handleSaveRules} className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-serif font-bold text-base text-stone-900">Stage-Specific Rules &amp; Controller Instructions</h3>
                  <p className="text-xs text-stone-500">Displayed directly inside the assigned Stage Controller&apos;s existing portal.</p>
                </div>
                <select
                  value={selectedRuleStageId}
                  onChange={(e) => handleSelectRuleStage(e.target.value)}
                  className="px-3.5 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0] text-xs font-bold text-stone-800"
                >
                  {stages.map(s => (
                    <option key={s.id} value={s.id}>{s.code || s.id} — {s.name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-stone-700 block mb-1">Stage Rules</label>
                  <textarea
                    rows="3"
                    value={rulesDraft.rules}
                    onChange={(e) => setRulesDraft({ ...rulesDraft, rules: e.target.value })}
                    placeholder="Official stage competition rules..."
                    className="w-full p-3 rounded-xl border border-stone-300 bg-[#FAF7F0] text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-stone-700 block mb-1">Controller Instructions</label>
                  <textarea
                    rows="3"
                    value={rulesDraft.controllerInstructions}
                    onChange={(e) => setRulesDraft({ ...rulesDraft, controllerInstructions: e.target.value })}
                    placeholder="Instructions for the assigned Stage Controller..."
                    className="w-full p-3 rounded-xl border border-stone-300 bg-[#FAF7F0] text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-stone-700 block mb-1">Operational Guidelines</label>
                  <textarea
                    rows="3"
                    value={rulesDraft.operationalGuidelines}
                    onChange={(e) => setRulesDraft({ ...rulesDraft, operationalGuidelines: e.target.value })}
                    placeholder="Calling sequence, reporting desk, and timing guidelines..."
                    className="w-full p-3 rounded-xl border border-stone-300 bg-[#FAF7F0] text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-stone-700 block mb-1">Important Notices</label>
                  <textarea
                    rows="3"
                    value={rulesDraft.importantNotices}
                    onChange={(e) => setRulesDraft({ ...rulesDraft, importantNotices: e.target.value })}
                    placeholder="Urgent or time-sensitive stage notices..."
                    className="w-full p-3 rounded-xl border border-stone-300 bg-[#FAF7F0] text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#A91F35] hover:bg-[#851627] text-white text-xs font-black flex items-center gap-2 cursor-pointer"
                >
                  <Save className="w-4 h-4 text-[#E6A916]" />
                  <span>Save Stage Instructions</span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* TAB 4 & 7: OFF STAGE PROGRAMME SCHEDULING & STAGE ATTENDANCE REPORTS */}
      {(activeSection === 'offstage_scheduling' || activeSection === 'offstage_attendance') && (
        <OffStageOperationsPanel
          actorInfo={actorInfo}
          initialSubView={activeSection === 'offstage_attendance' ? 'attendance' : 'scheduling'}
          initialScheduleCompId={preselectedOffStageCompId}
          onClearInitialScheduleCompId={() => setPreselectedOffStageCompId('')}
          onNavigatePending={() => setActiveSection('pending_programmes')}
        />
      )}

      {/* TAB 5: ON STAGE PROGRAMME SCHEDULING */}
      {activeSection === 'onstage_scheduling' && (
        <OnStageSchedulingPanel
          actorInfo={actorInfo}
          initialScheduleCompId={preselectedOnStageCompId}
          onClearInitialScheduleCompId={() => setPreselectedOnStageCompId('')}
          onNavigatePending={() => setActiveSection('pending_programmes')}
        />
      )}

      {/* TAB 6: PENDING PROGRAMMES (OFF STAGE & ON STAGE) */}
      {activeSection === 'pending_programmes' && (
        <PendingStageProgrammesPanel
          onScheduleProgramme={(item) => {
            const targetId = item?.competitionId || item?.id || '';
            if (item?.competitionType === 'OFF STAGE') {
              setPreselectedOffStageCompId(targetId);
              setActiveSection('offstage_scheduling');
            } else {
              setPreselectedOnStageCompId(targetId);
              setActiveSection('onstage_scheduling');
            }
          }}
        />
      )}

      {/* STAGE ADD/EDIT MODAL */}
      {stageModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 border border-stone-200 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="font-serif font-bold text-base text-stone-900">
                {editingStageId ? 'Edit Stage Configuration' : 'Add Official Festival Stage'}
              </h3>
              <button type="button" onClick={() => setStageModalOpen(false)} className="p-1.5 rounded-lg hover:bg-stone-100">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveStage} className="space-y-3 text-xs">
              {!editingStageId && (
                <div className="p-2.5 rounded-2xl bg-[#FAF7F0] border border-stone-200 space-y-1.5">
                  <div className="text-[10px] font-black uppercase text-stone-500">Confirmed Official Stages (Quick Fill)</div>
                  <div className="flex flex-wrap gap-2">
                    {OFFICIAL_STAGES.map(os => (
                      <button
                        key={os.id}
                        type="button"
                        onClick={() =>
                          setStageForm(prev => ({
                            ...prev,
                            name: os.name,
                            stageNumber: os.stageNumber,
                            code: os.code,
                            color: os.color,
                            arabicName: os.arabicName
                          }))
                        }
                        className="px-3 py-1 rounded-xl border text-[11px] font-black flex items-center gap-1.5 cursor-pointer bg-white hover:bg-stone-50"
                        style={{ borderColor: os.color, color: os.color === '#E6A916' ? '#92400e' : os.color }}
                      >
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: os.color }} />
                        <span>{os.displayName} • {os.colorName}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div>
                <label className="font-bold text-stone-700 block mb-1">Stage Name *</label>
                <input
                  type="text"
                  required
                  value={stageForm.name}
                  onChange={(e) => setStageForm({ ...stageForm, name: e.target.value })}
                  placeholder="Enter official stage name"
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-stone-700 block mb-1">Stage Number</label>
                  <input
                    type="text"
                    value={stageForm.stageNumber}
                    onChange={(e) => setStageForm({ ...stageForm, stageNumber: e.target.value })}
                    placeholder="e.g. 01"
                    className="w-full px-3.5 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0]"
                  />
                </div>
                <div>
                  <label className="font-bold text-stone-700 block mb-1">Stage Code</label>
                  <input
                    type="text"
                    disabled={Boolean(editingStageId)}
                    value={stageForm.code}
                    onChange={(e) => setStageForm({ ...stageForm, code: e.target.value.toUpperCase() })}
                    placeholder="e.g. STG-01"
                    className="w-full px-3.5 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0] font-mono disabled:opacity-60"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-stone-700 block mb-1">Venue / Location</label>
                  <input
                    type="text"
                    value={stageForm.venue}
                    onChange={(e) => setStageForm({ ...stageForm, venue: e.target.value })}
                    placeholder="Physical venue / hall"
                    className="w-full px-3.5 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0]"
                  />
                </div>
                <div>
                  <label className="font-bold text-stone-700 block mb-1">Assigned Controller</label>
                  <select
                    value={stageForm.assignedControllerId}
                    onChange={(e) => setStageForm({ ...stageForm, assignedControllerId: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0]"
                  >
                    <option value="">Unassigned</option>
                    {controllers.map(c => (
                      <option key={c.id} value={c.id}>{c.name} ({c.loginUsername})</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-stone-100">
                <button type="button" onClick={() => setStageModalOpen(false)} className="px-4 py-2 rounded-xl bg-stone-100 font-bold text-stone-700">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#A91F35] text-white font-black cursor-pointer">
                  Save Stage
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONTROLLER ACCOUNT ADD/EDIT MODAL */}
      {ctrlModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-stone-200 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif font-bold text-base text-stone-900">
                {editingCtrlId ? 'Edit Stage Controller Account' : 'Create Stage Controller Account'}
              </h3>
              <button type="button" onClick={() => setCtrlModalOpen(false)} className="p-1.5 rounded-lg hover:bg-stone-100">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveController} className="space-y-3 text-xs">
              {errorMsg && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-bold text-[11px]">
                  {errorMsg}
                </div>
              )}
              <div>
                <label className="font-bold text-stone-700 block mb-1">Controller Name *</label>
                <input
                  type="text"
                  required
                  value={ctrlForm.name}
                  onChange={(e) => setCtrlForm({ ...ctrlForm, name: e.target.value })}
                  placeholder="Official full name"
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0]"
                />
              </div>
              <div>
                <label className="font-bold text-stone-700 block mb-1">Username *</label>
                <div className="flex items-center">
                  <input
                    type="text"
                    required
                    value={ctrlForm.username}
                    onChange={(e) => setCtrlForm({ ...ctrlForm, username: e.target.value })}
                    placeholder="e.g. stage03 or irfan (no @)"
                    className="w-full px-3.5 py-2 rounded-l-xl border border-stone-300 bg-[#FAF7F0] font-mono"
                  />
                  <span className="px-3 py-2 bg-stone-200 border border-l-0 border-stone-300 rounded-r-xl font-mono text-[11px] font-bold text-stone-700">
                    @stagecontroller
                  </span>
                </div>
                <p className="text-[10px] text-stone-500 mt-1">
                  Use only letters, numbers, dot, underscore or hyphen (do not include <code>@</code>).
                </p>
              </div>
              <div>
                <label className="font-bold text-stone-700 block mb-1">
                  {editingCtrlId ? 'New Password (Leave blank to keep existing)' : 'Secure Password (Min 6 chars)'}
                </label>
                <input
                  type="password"
                  value={ctrlForm.password}
                  onChange={(e) => setCtrlForm({ ...ctrlForm, password: e.target.value })}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0]"
                />
              </div>
              <div>
                <label className="font-bold text-stone-700 block mb-1">Assigned Stage</label>
                <select
                  value={ctrlForm.stageId}
                  onChange={(e) => setCtrlForm({ ...ctrlForm, stageId: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300 bg-[#FAF7F0]"
                >
                  <option value="">Select Configured Stage</option>
                  {stages.map(s => (
                    <option key={s.id} value={s.id}>{s.code || s.id} — {s.name}</option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-stone-100">
                <button type="button" onClick={() => setCtrlModalOpen(false)} className="px-4 py-2 rounded-xl bg-stone-100 font-bold text-stone-700">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#A91F35] text-white font-black cursor-pointer">
                  Save Controller
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
