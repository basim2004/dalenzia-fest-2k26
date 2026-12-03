import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  X,
  Eye
} from 'lucide-react';
import { festivalStore } from '../../admin/data/festivalStore';
import UnifiedCompetitionFormModal from '../../components/UnifiedCompetitionFormModal';

export default function ConvenerEvents({ convenerSession = null }) {
  const [competitions, setCompetitions] = useState(() => festivalStore.getCompetitions({ sortBy: 'order', sortOrder: 'asc' }));
  const [stages, setStages] = useState(() => festivalStore.getProgrammeStages());
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClassification, setSelectedClassification] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [rosterComp, setRosterComp] = useState(null);

  useEffect(() => {
    festivalStore.refreshCompetitionsFromFirebase().catch(() => {});
    const unsub = festivalStore.subscribe(() => {
      setCompetitions([...festivalStore.getCompetitions({ sortBy: 'order', sortOrder: 'asc' })]);
      setStages([...festivalStore.getProgrammeStages()]);
    });
    return () => unsub();
  }, []);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingComp, setEditingComp] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const reloadData = () => {
    setCompetitions([...festivalStore.getCompetitions({ sortBy: 'order', sortOrder: 'asc' })]);
  };

  const filteredCompetitions = useMemo(() => {
    return competitions.filter(c => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        q === '' ||
        (c.title || c.competitionTitle || '').toLowerCase().includes(q) ||
        (c.code || c.competitionCode || '').toLowerCase().includes(q) ||
        (c.venue || '').toLowerCase().includes(q) ||
        (c.participants || []).some(p => (p.name || '').toLowerCase().includes(q) || (p.chestNo || '').toLowerCase().includes(q));

      const matchesCls = selectedClassification === 'all' || (c.classification || '').toLowerCase() === selectedClassification.toLowerCase();
      const matchesCat = selectedCategory === 'all' || (c.category || '').toLowerCase() === selectedCategory.toLowerCase();
      return matchesSearch && matchesCls && matchesCat;
    });
  }, [competitions, searchQuery, selectedClassification, selectedCategory]);

  const openCreateModal = () => {
    setEditingComp(null);
    setIsModalOpen(true);
  };

  const openEditModal = (comp) => {
    setEditingComp(comp);
    setIsModalOpen(true);
  };

  const handleDeleteCustomComp = async (comp) => {
    if (comp.isOfficialCharter) return;
    if (!window.confirm(`Permanently delete competition "${comp.title || comp.competitionTitle}" (${comp.code || comp.competitionCode}) from Firebase?`)) {
      return;
    }
    try {
      await festivalStore.deleteCompetition(
        comp.id || comp.competitionId,
        false,
        convenerSession || { role: 'CONVENER', name: 'Festival Convener' }
      );
      reloadData();
      showToast(`Deleted "${comp.title || comp.competitionTitle}" from Firebase.`);
    } catch (err) {
      alert(err.message || 'Failed to delete competition.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-stone-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-serif font-bold text-stone-900">Competitions & Event Directory ({competitions.length})</h2>
          <p className="text-xs text-stone-500">Central official competition directory, participant rosters, arenas & judge alignment</p>
        </div>
        <button
          onClick={openCreateModal}
          className="px-4 py-2.5 rounded-2xl bg-[#A91F35] text-white hover:bg-[#8B1A2C] text-xs font-bold shadow-md flex items-center gap-2 self-start sm:self-auto transition-all active:scale-95"
        >
          <Plus className="w-4 h-4" />
          <span>Add Competition Event</span>
        </button>
      </div>

      {/* Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-800 text-xs font-bold flex items-center justify-between shadow-xs"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{toastMessage}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Search and Category Filter */}
      <div className="bg-white rounded-2xl p-4 border border-stone-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search competitions by code, title, venue, or student name..."
            className="w-full pl-10 pr-4 py-2 bg-[#F7F3E9]/50 border border-stone-300 rounded-xl text-xs font-medium text-stone-800 placeholder-stone-400 focus:outline-none focus:border-[#A91F35]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedClassification}
            onChange={(e) => setSelectedClassification(e.target.value)}
            className="px-3 py-2 bg-[#F7F3E9]/50 border border-stone-300 rounded-xl text-xs font-bold text-stone-700 focus:outline-none focus:border-[#A91F35]"
          >
            <option value="all">All Classifications</option>
            <option value="Stage">ON STAGE</option>
            <option value="Off Stage">OFF STAGE</option>
            <option value="General">GENERAL</option>
          </select>

          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-3 py-2 bg-[#F7F3E9]/50 border border-stone-300 rounded-xl text-xs font-bold text-stone-700 focus:outline-none focus:border-[#A91F35]"
          >
            <option value="all">All Categories</option>
            <option value="Sub Junior">Sub Junior</option>
            <option value="Junior">Junior</option>
            <option value="Senior">Senior</option>
            <option value="General">General</option>
          </select>
        </div>
      </div>

      {/* Competitions Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredCompetitions.map((comp) => (
          <div
            key={comp.id || comp.competitionId}
            className="bg-white rounded-3xl p-5 border border-stone-200 shadow-xs hover:border-[#A91F35]/40 transition-all flex flex-col justify-between space-y-4"
          >
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="px-2 py-0.5 rounded-md bg-[#A91F35]/10 text-[#A91F35] font-mono font-bold text-[10px]">
                    {comp.code || comp.competitionCode}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-stone-100 text-stone-700 font-bold text-[10px]">
                    {comp.classification === 'Stage' ? 'ON STAGE' : comp.classification === 'Off Stage' ? 'OFF STAGE' : 'GENERAL'}
                  </span>
                </div>
                <h3 className="font-bold text-stone-900 text-sm mt-1.5 line-clamp-1">
                  {comp.title || comp.competitionTitle}
                </h3>
                <div className="text-[10px] text-stone-500 font-medium">{comp.category} • {comp.type || 'Individual'}</div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  onClick={() => openEditModal(comp)}
                  className="p-1.5 rounded-lg text-stone-400 hover:text-[#A91F35] hover:bg-stone-100 transition-colors"
                  title="Edit Event"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                {!comp.isOfficialCharter && (
                  <button
                    onClick={() => handleDeleteCustomComp(comp)}
                    className="p-1.5 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                    title="Delete Custom Competition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-[#F7F3E9]/60 border border-stone-200/60 space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-stone-500 font-medium">Stage & Venue</span>
                <span className="font-bold text-stone-800 line-clamp-1">{comp.venue || 'Not Configured'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-stone-500 font-medium">Date & Timing</span>
                <span className="font-mono text-stone-700">
                  {comp.date ? `${comp.date}${comp.time ? ` (${comp.time})` : ''}` : 'Not Scheduled'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-stone-500 font-medium">Enrolled Candidates</span>
                <span className="font-mono font-bold text-stone-900">
                  {comp.participants?.length || 0} {comp.maxParticipants ? `/ ${comp.maxParticipants}` : 'Registered'}
                </span>
              </div>
              <div className="flex items-center justify-between text-[10px] text-stone-600">
                <span>Dazzlers: <strong>{comp.dazzlersCount ?? (comp.participants || []).filter(p => p.teamId === 'team-1').length}</strong></span>
                <span>Dynamos: <strong>{comp.dynamosCount ?? (comp.participants || []).filter(p => p.teamId === 'team-2').length}</strong></span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-stone-500 font-medium">Assigned Jury</span>
                <span className={`font-mono font-bold ${comp.assignedJudgeIds?.length > 0 ? 'text-[#047857]' : 'text-amber-700'}`}>
                  {comp.assignedJudgeIds?.length > 0 ? `${comp.assignedJudgeIds.length} Judges` : 'Not Assigned'}
                </span>
              </div>
            </div>

            <div className="pt-2 border-t border-stone-100 flex items-center justify-between text-xs">
              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                comp.isPublished ? 'bg-emerald-50 text-emerald-800' : comp.status === 'Under Verification' ? 'bg-amber-50 text-amber-800' : 'bg-stone-100 text-stone-700'
              }`}>
                {comp.isPublished ? 'Published Result' : comp.status || 'Upcoming'}
              </span>

              <button
                onClick={() => setRosterComp(comp)}
                className="px-2.5 py-1 rounded-xl bg-stone-900 hover:bg-[#A91F35] text-white text-[10px] font-bold flex items-center gap-1 transition-colors"
              >
                <Eye className="w-3 h-3" />
                View Roster ({comp.participants?.length || 0})
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Roster Modal */}
      {rosterComp && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 shadow-2xl max-w-2xl w-full max-h-[85vh] flex flex-col border border-stone-200">
            <div className="flex items-start justify-between pb-3 border-b border-stone-100">
              <div>
                <span className="text-[10px] font-mono font-bold text-[#A91F35]">{rosterComp.code}</span>
                <h3 className="font-serif font-bold text-lg text-stone-900">{rosterComp.title}</h3>
                <p className="text-xs text-stone-500">
                  {rosterComp.classification} • {rosterComp.category} • {rosterComp.participants?.length || 0} Participant(s)
                </p>
              </div>
              <button onClick={() => setRosterComp(null)} className="p-1.5 rounded-lg text-stone-400 hover:text-stone-800">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto py-4 flex-1">
              {(rosterComp.participants || []).length === 0 ? (
                <div className="p-8 text-center text-xs text-stone-500 bg-stone-50 rounded-2xl border border-stone-200">
                  No participants currently registered for this competition.
                </div>
              ) : (
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-stone-50 border-b border-stone-200 text-[10px] uppercase text-stone-600 font-bold">
                      <th className="p-2.5">#</th>
                      <th className="p-2.5">Reg ID</th>
                      <th className="p-2.5">Chest No</th>
                      <th className="p-2.5">Student Name</th>
                      <th className="p-2.5">Team</th>
                      <th className="p-2.5">Category</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {rosterComp.participants.map((pt, idx) => (
                      <tr key={`${pt.studentId}-${idx}`} className="hover:bg-stone-50">
                        <td className="p-2.5 text-stone-400 font-mono">{idx + 1}</td>
                        <td className="p-2.5 font-mono text-stone-600">{pt.studentId}</td>
                        <td className="p-2.5 font-mono font-bold text-[#A91F35]">{pt.chestNo}</td>
                        <td className="p-2.5 font-bold text-stone-900">{pt.name}</td>
                        <td className="p-2.5 text-stone-700">{pt.teamName}</td>
                        <td className="p-2.5 text-stone-600">{pt.category || rosterComp.category}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Unified Competition Creation / Edit Modal (Shared with Admin Panel) */}
      <UnifiedCompetitionFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        editingCompetition={editingComp}
        actorSession={convenerSession}
        defaultRole="CONVENER"
        stages={stages}
        onSaved={(savedComp, isEdit) => {
          reloadData();
          if (savedComp) {
            showToast(
              isEdit
                ? `Updated "${savedComp.competitionTitle}" (${savedComp.competitionCode}) in Firebase.`
                : `Saved "${savedComp.competitionTitle}" (${savedComp.competitionCode}) to Firebase — synced across Convener & Admin.`
            );
          }
        }}
      />
    </div>
  );
}
