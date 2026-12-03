import React, { useState, useEffect } from 'react';
import { Trophy, AlertCircle, X, CheckCircle2 } from 'lucide-react';
import { festivalStore } from '../admin/data/festivalStore';
import { normalizeCategoryName, normalizeClassification } from '../admin/data/scoringEngine';

const DEFAULT_STAGES = [
  'Cordova Grand Stage (Stage 01)',
  'Al-Farabi Heritage Hall (Stage 02)',
  'Ibn Khaldun Academic Hall (Stage 03)',
  'Media Studio Preview Room',
  'Open Amphitheatre'
];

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
    category: 'Senior',
    type: 'Individual',
    eligibility: 'Dazzlers & Dynamos',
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
      const normCat = normalizeCategoryName(editingCompetition.category, { migrateLegacy: true });
      const normCls = normalizeClassification(
        editingCompetition.classification || editingCompetition.format,
        normCat
      );
      const isGeneral = normCls === 'General';
      setFormData({
        title: editingCompetition.title || editingCompetition.competitionTitle || '',
        code: editingCompetition.code || editingCompetition.competitionCode || '',
        classification: normCls,
        category: isGeneral ? 'General' : (['Sub Junior', 'Junior', 'Senior'].includes(normCat) ? normCat : 'Senior'),
        type: isGeneral ? 'Group' : (editingCompetition.type === 'Group' ? 'Group' : 'Individual'),
        eligibility: editingCompetition.eligibility || 'Dazzlers & Dynamos',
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
        category: 'Senior',
        type: 'Individual',
        eligibility: 'Dazzlers & Dynamos',
        venue: '',
        date: '',
        time: '',
        maxParticipants: '',
        rules: 'Official Dalenzia Fest 2K26 Charter judging guidelines apply.'
      });
    }
  }, [isOpen, editingCompetition]);

  if (!isOpen) return null;

  const isGeneral = formData.classification === 'General';
  const stageOptions = Array.isArray(stages) && stages.length > 0
    ? stages.map(s => (typeof s === 'string' ? s : s.name)).filter(Boolean)
    : DEFAULT_STAGES;

  const handleClassificationChange = (nextCls) => {
    const gen = nextCls === 'General';
    setFormData(prev => ({
      ...prev,
      classification: nextCls,
      category: gen ? 'General' : (prev.category === 'General' ? 'Senior' : prev.category),
      type: gen ? 'Group' : prev.type
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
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
        category: isGeneral ? 'General' : formData.category,
        type: isGeneral ? 'Group' : formData.type,
        eligibility: formData.eligibility,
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
                onChange={(e) => handleClassificationChange(e.target.value)}
                className="w-full bg-[#FAF7F0] px-3.5 py-2 rounded-xl border border-stone-300 text-xs font-bold text-stone-900 focus:outline-none focus:border-[#A91F35]"
              >
                <option value="Stage">ON STAGE</option>
                <option value="Off Stage">OFF STAGE</option>
                <option value="General">GENERAL</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-stone-700">Student Category *</label>
              {isGeneral ? (
                <input
                  type="text"
                  disabled
                  value="GENERAL (All Houses / Team Item)"
                  className="w-full bg-stone-100 px-3.5 py-2 rounded-xl border border-stone-200 text-xs font-bold text-stone-600"
                />
              ) : (
                <select
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="w-full bg-[#FAF7F0] px-3.5 py-2 rounded-xl border border-stone-300 text-xs font-bold text-stone-900 focus:outline-none focus:border-[#A91F35]"
                >
                  <option value="Sub Junior">SUB JUNIOR</option>
                  <option value="Junior">JUNIOR</option>
                  <option value="Senior">SENIOR</option>
                </select>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-stone-700">Participation Type *</label>
              {isGeneral ? (
                <input
                  type="text"
                  disabled
                  value="Group / Team (15 - 10 - 5 Pts)"
                  className="w-full bg-stone-100 px-3.5 py-2 rounded-xl border border-stone-200 text-xs font-bold text-stone-600"
                />
              ) : (
                <select
                  value={formData.type}
                  onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                  className="w-full bg-[#FAF7F0] px-3.5 py-2 rounded-xl border border-stone-300 text-xs font-bold text-stone-900 focus:outline-none focus:border-[#A91F35]"
                >
                  <option value="Individual">Individual (5 - 3 - 1 Pts)</option>
                  <option value="Group">Group (15 - 10 - 5 Pts)</option>
                </select>
              )}
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-stone-700">Team Applicability *</label>
              <select
                value={formData.eligibility}
                onChange={(e) => setFormData({ ...formData, eligibility: e.target.value })}
                className="w-full bg-[#FAF7F0] px-3.5 py-2 rounded-xl border border-stone-300 text-xs font-bold text-stone-900 focus:outline-none focus:border-[#A91F35]"
              >
                <option value="Dazzlers & Dynamos">Dazzlers &amp; Dynamos (All Teams)</option>
                <option value="Dazzlers Only">Dazzlers Only</option>
                <option value="Dynamos Only">Dynamos Only</option>
              </select>
            </div>
          </div>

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
              {stageOptions.map((name, idx) => (
                <option key={`${name}-${idx}`} value={name}>{name}</option>
              ))}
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
