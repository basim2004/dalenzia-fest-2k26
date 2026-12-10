import React, { useState, useEffect } from 'react';
import { Trophy, AlertCircle, X, CheckCircle2 } from 'lucide-react';
import { festivalStore } from '../admin/data/festivalStore';
import {
  OFFICIAL_STUDENT_CATEGORIES,
  resolveCompetitionTaxonomy,
  resolveEligibleTeamIds
} from '../admin/data/scoringEngine';

export default function UnifiedCompetitionFormModal({
  isOpen,
  onClose,
  editingCompetition = null,
  actorSession = null,
  defaultRole = 'CONVENER',
  stages = [],
  onSaved
}) {
  const [formData, setFormData] = useState({
    title: '',
    code: '',
    classification: 'Stage',
    category: 'STUDENTS',
    studentAgeCategory: 'Sub Junior',
    type: 'Individual',
    requiredMembers: '',
    maxEntriesPerTeam: '',
    eligibleTeamIds: ['team-1', 'team-2'],
    venue: '',
    date: '',
    time: '',
    maxParticipants: '',
    rules: 'Official Dalenzia Fest 2K26 Charter judging guidelines apply.'
  });
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setFormError('');
    setIsSaving(false);

    if (editingCompetition) {
      const tax = resolveCompetitionTaxonomy(editingCompetition);
      const isGenItem = tax.competitionCategory === 'GENERAL';
      const effectiveCat = isGenItem ? 'GENERAL' : 'STUDENTS';
      const effectiveAgeCat = isGenItem
        ? ''
        : (OFFICIAL_STUDENT_CATEGORIES.includes(tax.studentAgeCategory) ? tax.studentAgeCategory : 'Sub Junior');
      const rawType = String(editingCompetition.type || '').trim();
      const effectiveType = ['Individual', 'Group', 'Team'].includes(rawType)
        ? rawType
        : (isGenItem ? 'Group' : 'Individual');
      const eligibleIds = resolveEligibleTeamIds(editingCompetition);

      setFormData({
        title: editingCompetition.title || editingCompetition.competitionTitle || '',
        code: editingCompetition.code || editingCompetition.competitionCode || '',
        classification: tax.classification,
        category: effectiveCat,
        studentAgeCategory: effectiveAgeCat,
        type: effectiveType,
        requiredMembers: editingCompetition.requiredMembers ? String(editingCompetition.requiredMembers) : '',
        maxEntriesPerTeam: editingCompetition.maxEntriesPerTeam ? String(editingCompetition.maxEntriesPerTeam) : '',
        eligibleTeamIds: eligibleIds,
        venue: editingCompetition.venue || '',
        date: editingCompetition.date || '',
        time: editingCompetition.time || '',
        maxParticipants: editingCompetition.maxParticipants || '',
        rules: editingCompetition.rules || 'Official Dalenzia Fest 2K26 Charter judging guidelines apply.'
      });
    } else {
      setFormData({
        title: '',
        code: '',
        classification: 'Stage',
        category: 'STUDENTS',
        studentAgeCategory: 'Sub Junior',
        type: 'Individual',
        requiredMembers: '',
        maxEntriesPerTeam: '',
        eligibleTeamIds: ['team-1', 'team-2'],
        venue: '',
        date: '',
        time: '',
        maxParticipants: '',
        rules: 'Official Dalenzia Fest 2K26 Charter judging guidelines apply.'
      });
    }
  }, [isOpen, editingCompetition]);

  if (!isOpen) return null;

  const isGeneralCategory = formData.category === 'GENERAL';
  const isGroupOrTeam = formData.type === 'Group' || formData.type === 'Team';
  const DEMO_STAGE_REGEX = /cordova grand stage|al-farabi heritage hall|ibn khaldun academic hall|media studio preview room|open amphitheatre/i;
  const liveActiveStages = (festivalStore.getActiveStages ? festivalStore.getActiveStages() : [])
    .map(s => (typeof s === 'string' ? s : s.name))
    .filter(n => n && !DEMO_STAGE_REGEX.test(n));
  const propActiveStages = Array.isArray(stages)
    ? stages
        .filter(s => typeof s === 'string' || (s.status || 'Active') === 'Active')
        .map(s => (typeof s === 'string' ? s : s.name))
        .filter(n => n && !DEMO_STAGE_REGEX.test(n))
    : [];
  const stageOptionsSet = new Set([...liveActiveStages, ...propActiveStages]);
  if (editingCompetition?.venue && String(editingCompetition.venue).trim() && !DEMO_STAGE_REGEX.test(String(editingCompetition.venue))) {
    stageOptionsSet.add(String(editingCompetition.venue).trim());
  }
  const stageOptions = Array.from(stageOptionsSet);

  const handleCategoryChange = (nextCat) => {
    const gen = nextCat === 'GENERAL';
    setFormData(prev => ({
      ...prev,
      category: nextCat,
      studentAgeCategory: gen
        ? ''
        : (OFFICIAL_STUDENT_CATEGORIES.includes(prev.studentAgeCategory) ? prev.studentAgeCategory : 'Sub Junior'),
      type: gen && !['Individual', 'Group', 'Team'].includes(prev.type) ? 'Group' : prev.type,
      maxEntriesPerTeam: gen && !prev.maxEntriesPerTeam ? '2' : prev.maxEntriesPerTeam
    }));
  };

  const handleParticipationTypeChange = (nextType) => {
    setFormData(prev => ({
      ...prev,
      type: nextType,
      requiredMembers: nextType === 'Individual' ? (prev.category === 'GENERAL' ? '1' : '') : prev.requiredMembers,
      maxEntriesPerTeam: nextType === 'Team' && !prev.maxEntriesPerTeam ? '1' : prev.maxEntriesPerTeam
    }));
  };

  const toggleTeamEligibility = (teamId) => {
    setFormData(prev => {
      const exists = prev.eligibleTeamIds.includes(teamId);
      const next = exists
        ? prev.eligibleTeamIds.filter(id => id !== teamId)
        : [...prev.eligibleTeamIds, teamId];
      return { ...prev, eligibleTeamIds: next };
    });
  };

  const deriveEligibilityLabel = (teamIds) => {
    const hasDz = teamIds.includes('team-1');
    const hasDy = teamIds.includes('team-2');
    if (hasDz && hasDy) return 'VICTORIA & PHOENIX';
    if (hasDz) return 'VICTORIA Only';
    if (hasDy) return 'PHOENIX Only';
    return 'VICTORIA & PHOENIX';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!isGeneralCategory && !OFFICIAL_STUDENT_CATEGORIES.includes(formData.studentAgeCategory)) {
      setFormError('Please select a Student Age Category (SUB JUNIOR, JUNIOR, or SENIOR).');
      return;
    }

    if (!Array.isArray(formData.eligibleTeamIds) || formData.eligibleTeamIds.length === 0) {
      setFormError('Select at least one eligible festival team (VICTORIA and/or PHOENIX).');
      return;
    }

    if (isGroupOrTeam && formData.requiredMembers !== '') {
      const parsedReq = parseInt(formData.requiredMembers, 10);
      if (!Number.isFinite(parsedReq) || parsedReq < 1) {
        setFormError('Members per entry must be a positive number.');
        return;
      }
    }

    setIsSaving(true);

    const actor = actorSession || {
      role: defaultRole,
      name: defaultRole === 'MAIN_ADMIN' ? 'Main Admin' : 'Festival Convener'
    };

    try {
      const payload = {
        title: formData.title,
        code: formData.code,
        classification: formData.classification,
        competitionCategory: isGeneralCategory ? 'GENERAL' : 'STUDENTS',
        studentAgeCategory: isGeneralCategory ? null : formData.studentAgeCategory,
        category: isGeneralCategory ? 'General' : formData.studentAgeCategory,
        type: formData.type,
        requiredMembers: formData.type === 'Individual'
          ? (isGeneralCategory ? 1 : null)
          : (formData.requiredMembers !== '' ? parseInt(formData.requiredMembers, 10) : null),
        maxEntriesPerTeam: formData.maxEntriesPerTeam !== '' ? parseInt(formData.maxEntriesPerTeam, 10) : undefined,
        eligibleTeamIds: formData.eligibleTeamIds,
        eligibility: deriveEligibilityLabel(formData.eligibleTeamIds),
        venue: formData.venue,
        date: formData.date,
        time: formData.time,
        maxParticipants: formData.maxParticipants,
        rules: formData.rules
      };

      const res = editingCompetition
        ? await festivalStore.updateCompetition(
            editingCompetition.id || editingCompetition.competitionId,
            payload,
            actor
          )
        : await festivalStore.addCompetition(payload, actor);

      if (onSaved) {
        onSaved(res?.competition, Boolean(editingCompetition));
      }
      onClose();
    } catch (err) {
      setFormError(err.message || 'Failed to synchronize competition with Firebase.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl p-4 sm:p-7 shadow-2xl max-w-lg w-full border border-stone-200 space-y-4 my-4 sm:my-8 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-stone-100 pb-3">
          <div className="flex items-center gap-2.5 text-[#A91F35]">
            <div className="w-9 h-9 rounded-2xl bg-[#A91F35]/10 flex items-center justify-center">
              <Trophy className="w-5 h-5 text-[#A91F35]" />
            </div>
            <div>
              <h3 className="font-serif font-bold text-base text-stone-900">
                {editingCompetition
                  ? `Edit Competition (${editingCompetition.code || editingCompetition.competitionCode})`
                  : 'Create Official Competition'}
              </h3>
              <p className="text-[11px] text-stone-500">
                Unified Admin & Convener Firebase Competition Master
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            className="p-1.5 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-100 disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {formError && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-2xl font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 space-y-1">
              <label className="text-[11px] font-bold text-stone-700">Competition Name *</label>
              <input
                type="text"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="e.g. Arabic Speech / Essay Writing"
                required
                className="w-full bg-[#FAF7F0] px-3.5 py-2 rounded-xl border border-stone-300 text-xs font-semibold text-stone-900 focus:outline-none focus:border-[#A91F35]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-stone-700">Code (Auto if blank)</label>
              <input
                type="text"
                value={formData.code}
                onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                placeholder="e.g. STG-SR-01"
                className="w-full bg-[#FAF7F0] px-3 py-2 rounded-xl border border-stone-300 text-xs font-mono font-bold text-stone-900 focus:outline-none focus:border-[#A91F35]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-stone-700">Competition Type *</label>
              <select
                value={formData.classification}
                onChange={(e) => setFormData({ ...formData, classification: e.target.value })}
                className="w-full bg-[#FAF7F0] px-3.5 py-2 rounded-xl border border-stone-300 text-xs font-bold text-stone-900 focus:outline-none focus:border-[#A91F35]"
              >
                <option value="Stage">ON STAGE</option>
                <option value="Off Stage">OFF STAGE</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-stone-700">Competition Category *</label>
              <select
                value={formData.category}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="w-full bg-[#FAF7F0] px-3.5 py-2 rounded-xl border border-stone-300 text-xs font-bold text-stone-900 focus:outline-none focus:border-[#A91F35]"
              >
                <option value="STUDENTS">STUDENTS</option>
                <option value="GENERAL">GENERAL</option>
              </select>
            </div>
          </div>

          {isGeneralCategory ? (
            <div className="p-3 rounded-2xl bg-amber-50/90 border border-[#E6A916]/50 text-[11px] text-amber-950 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#A91F35] shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">General Category — All Age Categories Eligible</div>
                <div className="text-amber-900/90 mt-0.5">
                  Students from <strong>Sub Junior, Junior &amp; Senior</strong> are all eligible while preserving their original student profile categories.
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-1 p-3 rounded-2xl bg-[#FAF7F0] border border-[#A91F35]/20">
              <label className="text-[11px] font-bold text-stone-700">Student Age Category *</label>
              <select
                required
                value={formData.studentAgeCategory}
                onChange={(e) => setFormData(prev => ({ ...prev, studentAgeCategory: e.target.value }))}
                className="w-full bg-white px-3.5 py-2 rounded-xl border border-stone-300 text-xs font-bold text-stone-900 focus:outline-none focus:border-[#A91F35]"
              >
                <option value="Sub Junior">SUB JUNIOR</option>
                <option value="Junior">JUNIOR</option>
                <option value="Senior">SENIOR</option>
              </select>
              <p className="text-[10px] text-stone-500 pt-0.5">
                Only students registered under <strong>{formData.studentAgeCategory}</strong> will be eligible for enrolment.
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-stone-700">Participation Type *</label>
              <select
                value={formData.type}
                onChange={(e) => handleParticipationTypeChange(e.target.value)}
                className="w-full bg-[#FAF7F0] px-3.5 py-2 rounded-xl border border-stone-300 text-xs font-bold text-stone-900 focus:outline-none focus:border-[#A91F35]"
              >
                <option value="Individual">Individual (5 - 3 - 1 Pts)</option>
                <option value="Group">Group (15 - 10 - 5 Pts)</option>
                <option value="Team">Team (15 - 10 - 5 Pts)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-stone-700">Team Applicability *</label>
              <div className="grid grid-cols-2 gap-2 pt-0.5">
                {[
                  { id: 'team-1', name: 'VICTORIA' },
                  { id: 'team-2', name: 'PHOENIX' }
                ].map((t) => {
                  const active = formData.eligibleTeamIds.includes(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => toggleTeamEligibility(t.id)}
                      className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        active
                          ? 'bg-[#A91F35] text-white border-[#A91F35] shadow-2xs'
                          : 'bg-[#FAF7F0] text-stone-600 border-stone-300 hover:border-[#A91F35]'
                      }`}
                    >
                      <span>{t.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {(isGeneralCategory || isGroupOrTeam) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-2xl bg-[#F7F3E9]/70 border border-stone-200">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-stone-700">
                  {formData.type === 'Individual' ? 'Members Per Entry' : 'Allowed Members Per Group / Team'}
                </label>
                {formData.type === 'Individual' ? (
                  <input
                    type="text"
                    disabled
                    value="1 Member (Individual)"
                    className="w-full bg-stone-100 px-3 py-2 rounded-xl border border-stone-200 text-xs font-bold text-stone-600"
                  />
                ) : (
                  <input
                    type="number"
                    min="1"
                    max="46"
                    value={formData.requiredMembers}
                    onChange={(e) => setFormData({ ...formData, requiredMembers: e.target.value })}
                    placeholder="Official member count"
                    className="w-full bg-white px-3 py-2 rounded-xl border border-stone-300 text-xs font-semibold text-stone-900 focus:outline-none focus:border-[#A91F35]"
                  />
                )}
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-stone-700">Max Entries Per Team</label>
                <input
                  type="number"
                  min="1"
                  max="10"
                  value={formData.maxEntriesPerTeam}
                  onChange={(e) => setFormData({ ...formData, maxEntriesPerTeam: e.target.value })}
                  placeholder={formData.type === 'Team' ? '1' : formData.type === 'Group' ? '2' : '3'}
                  className="w-full bg-white px-3 py-2 rounded-xl border border-stone-300 text-xs font-semibold text-stone-900 focus:outline-none focus:border-[#A91F35]"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-stone-700">Date</label>
              <select
                value={formData.date}
                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                className="w-full bg-[#FAF7F0] px-3 py-2 rounded-xl border border-stone-300 text-xs font-semibold text-stone-900 focus:outline-none focus:border-[#A91F35]"
              >
                <option value="">Not Scheduled</option>
                <option value="Dec 21, 2026">Dec 21, 2026</option>
                <option value="Dec 22, 2026">Dec 22, 2026</option>
                <option value="Dec 23, 2026">Dec 23, 2026</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-stone-700">Time</label>
              <input
                type="text"
                value={formData.time}
                onChange={(e) => setFormData({ ...formData, time: e.target.value })}
                placeholder="Optional (e.g. 02:00 PM)"
                className="w-full bg-[#FAF7F0] px-3 py-2 rounded-xl border border-stone-300 text-xs font-semibold text-stone-900 focus:outline-none focus:border-[#A91F35]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-stone-700">Max Capacity</label>
              <input
                type="number"
                value={formData.maxParticipants}
                onChange={(e) => setFormData({ ...formData, maxParticipants: e.target.value })}
                min="1"
                max="100"
                placeholder="Optional"
                className="w-full bg-[#FAF7F0] px-3 py-2 rounded-xl border border-stone-300 text-xs font-semibold text-stone-900 focus:outline-none focus:border-[#A91F35]"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold text-stone-700">Stage / Venue</label>
            <select
              value={formData.venue}
              onChange={(e) => setFormData({ ...formData, venue: e.target.value })}
              className="w-full bg-[#FAF7F0] px-3.5 py-2 rounded-xl border border-stone-300 text-xs font-semibold text-stone-900 focus:outline-none focus:border-[#A91F35]"
            >
              <option value="">Not Configured</option>
              {stageOptions.length === 0 ? (
                <option value="" disabled>No stages have been added yet.</option>
              ) : (
                stageOptions.map((name, idx) => (
                  <option key={`${name}-${idx}`} value={name}>{name}</option>
                ))
              )}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold text-stone-700">Rules &amp; Guidelines</label>
            <textarea
              value={formData.rules}
              onChange={(e) => setFormData({ ...formData, rules: e.target.value })}
              rows="2"
              placeholder="Official adjudication criteria and timing guidelines..."
              className="w-full bg-[#FAF7F0] p-3 rounded-xl border border-stone-300 text-xs font-semibold text-stone-900 focus:outline-none focus:border-[#A91F35]"
            />
          </div>

          <div className="pt-3 flex items-center justify-end gap-2 border-t border-stone-100">
            <button
              type="button"
              disabled={isSaving}
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-stone-600 hover:bg-stone-100 disabled:opacity-40"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 rounded-xl bg-[#A91F35] text-white text-xs font-bold hover:bg-[#8B1A2C] disabled:opacity-50 transition-all flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{isSaving ? 'Saving to Firebase...' : editingCompetition ? 'Save Updates' : 'Create Competition'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
