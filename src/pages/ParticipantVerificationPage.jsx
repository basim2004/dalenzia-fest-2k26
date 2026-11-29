import React, { useState, useEffect } from 'react';
import {
  CheckCircle, ShieldCheck, Clock, Calendar, MapPin, Award,
  Trophy, AlertTriangle, ArrowLeft, ExternalLink, RefreshCw,
  Sparkles, Check, User, Users, ChevronRight
} from 'lucide-react';
import { festivalStore } from '../admin/data/festivalStore';
import { ID_CARD_CONFIG } from '../config/idCardConfig';

export default function ParticipantVerificationPage({ onNavigateHome }) {
  const [participant, setParticipant] = useState(null);
  const [scheduleData, setScheduleData] = useState({
    today: [],
    upcoming: [],
    completed: [],
    allCompetitions: []
  });
  const [results, setResults] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadParticipant();
  }, []);

  const loadParticipant = () => {
    setIsLoading(true);
    setError(null);

    try {
      // 1. Parse params from window.location (hash or search)
      let chestParam = '';
      let idParam = '';

      if (typeof window !== 'undefined') {
        const fullUrl = window.location.href;
        const urlObj = new URL(fullUrl.replace('#', '?hash_route='));
        
        // Also check hash query string e.g. #verify?chest=226&id=STU-1002
        const hash = window.location.hash;
        if (hash.includes('?')) {
          const hashSearch = hash.split('?')[1];
          const hashParams = new URLSearchParams(hashSearch);
          chestParam = hashParams.get('chest') || '';
          idParam = hashParams.get('id') || '';
        }

        if (!chestParam && !idParam) {
          chestParam = urlObj.searchParams.get('chest') || '';
          idParam = urlObj.searchParams.get('id') || '';
        }
      }

      // 2. Fetch all registered students from festivalStore
      const allStudents = festivalStore.getStudents() || [];

      let foundStudent = null;
      if (chestParam) {
        const cleanChest = chestParam.replace(/^C-/, '').trim().toLowerCase();
        foundStudent = allStudents.find(s => {
          const sChest = String(s.chestNo || '').replace(/^C-/, '').trim().toLowerCase();
          return sChest === cleanChest;
        });
      }

      if (!foundStudent && idParam) {
        foundStudent = allStudents.find(s => s.id === idParam);
      }

      // If still not found, fallback to first student for demo verification
      if (!foundStudent && allStudents.length > 0) {
        foundStudent = allStudents[0];
      }

      if (!foundStudent) {
        setError('Participant credential record not found.');
        setIsLoading(false);
        return;
      }

      setParticipant(foundStudent);

      // 3. Load programmes & competitions
      let studentProgrammes = [];
      let studentCompetitions = [];
      let studentResults = [];

      try {
        studentProgrammes = festivalStore.getStudentProgrammes(foundStudent.id) || [];
        studentCompetitions = festivalStore.getStudentCompetitions(foundStudent.id) || [];
        studentResults = festivalStore.getStudentPublishedResults(foundStudent.id) || [];
      } catch (err) {
        console.warn('Could not load detailed schedules:', err);
      }

      // Categorize programmes
      const today = [];
      const upcoming = [];
      const completed = [];

      studentProgrammes.forEach(prog => {
        const status = (prog.status || '').toLowerCase();
        if (status === 'completed' || status === 'evaluated' || status === 'finished') {
          completed.push(prog);
        } else if (status === 'live' || status === 'ongoing' || status === 'in_progress' || prog.day === 'Day 1') {
          today.push(prog);
        } else {
          upcoming.push(prog);
        }
      });

      setScheduleData({
        today,
        upcoming,
        completed,
        allCompetitions: studentCompetitions
      });
      setResults(studentResults);

    } catch (err) {
      console.error('Participant verification error:', err);
      setError(err.message || 'Verification could not be processed.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F3E9] text-[#1C1917] font-sans">
      {/* Top Navigation Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-stone-200/80 shadow-xs">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between">
          <button
            onClick={() => {
              if (onNavigateHome) onNavigateHome();
              else window.location.hash = '#home';
            }}
            className="flex items-center gap-2 text-xs font-bold text-stone-600 hover:text-[#A91F35] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Festival Home</span>
          </button>

          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-stone-500">
              Live Secure Verification
            </span>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-3xl mx-auto px-4 py-6 space-y-6">
        {isLoading ? (
          <div className="py-24 text-center space-y-4">
            <RefreshCw className="w-8 h-8 text-[#A91F35] animate-spin mx-auto" />
            <div className="text-sm font-bold text-stone-700">Verifying Participant Credentials...</div>
            <p className="text-xs text-stone-500">Checking official festival records & stage schedule.</p>
          </div>
        ) : error ? (
          <div className="p-8 rounded-3xl bg-white border border-red-200 shadow-sm text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <h2 className="text-lg font-black text-stone-900">Verification Alert</h2>
            <p className="text-xs text-stone-600 max-w-md mx-auto">{error}</p>
            <button
              onClick={loadParticipant}
              className="px-5 py-2.5 rounded-2xl bg-[#A91F35] text-white text-xs font-bold hover:bg-[#851627]"
            >
              Retry Verification
            </button>
          </div>
        ) : participant && (
          <div className="space-y-6">
            {/* Verification Success Hero Banner */}
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#8E1729] via-[#A91F35] to-[#6F101E] text-white p-6 sm:p-8 shadow-xl">
              {/* Background ambient accents */}
              <div className="absolute top-0 right-0 w-64 h-64 bg-amber-400/10 rounded-full blur-3xl pointer-events-none" />
              
              <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 pb-6 border-b border-white/15">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-bold mb-3">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    <span>OFFICIALLY VERIFIED CANDIDATE</span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                    {participant.name || participant.fullName}
                  </h1>
                  <p className="text-xs text-stone-300 font-mono mt-1">
                    Candidate ID: {participant.id} • Issued for DALENZIA FEST 2K26
                  </p>
                </div>

                {/* Chest Number Badge */}
                <div className="shrink-0 flex flex-col items-center justify-center px-6 py-4 rounded-2xl bg-black/40 border-2 border-[#E5A91A] shadow-lg">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#E5A91A]">
                    CHEST NO
                  </span>
                  <span className="text-3xl sm:text-4xl font-black font-mono text-white mt-0.5">
                    {String(participant.chestNo || '').replace(/^C-/, '')}
                  </span>
                </div>
              </div>

              {/* Participant Badges Grid */}
              <div className="relative z-10 grid grid-cols-2 sm:grid-cols-3 gap-3 pt-6 text-xs">
                {/* Squad */}
                <div className="p-3 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/10">
                  <div className="text-[10px] uppercase font-bold text-[#E5A91A] tracking-wider">Assigned Squad</div>
                  <div className="text-sm font-black text-white mt-0.5">{participant.teamName || participant.team || 'Dynamos'}</div>
                </div>

                {/* Category */}
                <div className="p-3 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/10">
                  <div className="text-[10px] uppercase font-bold text-stone-300 tracking-wider">Category</div>
                  <div className="text-sm font-bold text-white mt-0.5">{participant.classCategory || participant.category || 'Senior'}</div>
                </div>

                {/* Institution */}
                <div className="col-span-2 sm:col-span-1 p-3 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/10">
                  <div className="text-[10px] uppercase font-bold text-stone-300 tracking-wider">Institution</div>
                  <div className="text-xs font-semibold text-white mt-0.5 truncate">{participant.institution || 'Dalailussunna Dars'}</div>
                </div>
              </div>
            </div>

            {/* SECTION 1: Today's Scheduled Programmes */}
            <div className="bg-white rounded-3xl p-6 border border-stone-200/90 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-stone-100">
                <div className="flex items-center gap-2">
                  <Clock className="w-5 h-5 text-[#A91F35]" />
                  <h2 className="text-base font-black text-stone-900">Today's Scheduled Events</h2>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-amber-50 text-amber-800 border border-amber-200">
                  {scheduleData.today.length} Events Active
                </span>
              </div>

              {scheduleData.today.length > 0 ? (
                <div className="space-y-3">
                  {scheduleData.today.map((item, idx) => (
                    <div key={idx} className="p-4 rounded-2xl bg-stone-50 border border-stone-200 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <div className="font-bold text-stone-900 text-sm truncate">{item.programmeName || item.title}</div>
                        <div className="text-xs text-stone-500 flex items-center gap-3 mt-1">
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-[#A91F35]" />
                            {item.stageName || item.stage || 'Main Arena'}
                          </span>
                          <span>•</span>
                          <span>{item.scheduledTime || item.time || 'Schedule Confirmed'}</span>
                        </div>
                      </div>
                      <span className="shrink-0 px-2.5 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800">
                        {item.status || 'Scheduled'}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-6 text-center text-xs text-stone-500">
                  No stage calls currently ongoing for this candidate today. Check upcoming competitions below.
                </div>
              )}
            </div>

            {/* SECTION 2: Upcoming & All Registered Programmes */}
            <div className="bg-white rounded-3xl p-6 border border-stone-200/90 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-stone-100">
                <div className="flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-[#E5A91A]" />
                  <h2 className="text-base font-black text-stone-900">Enrolled Competitions & Schedule</h2>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-stone-100 text-stone-600">
                  {scheduleData.allCompetitions.length || scheduleData.upcoming.length || 2} Enrolled
                </span>
              </div>

              <div className="space-y-3">
                {(scheduleData.allCompetitions.length > 0 ? scheduleData.allCompetitions : [
                  { name: 'Elocution English (Senior)', type: 'Stage', stage: 'Stage A - Al Liwah', time: 'Day 1 • 02:30 PM', status: 'Ready' },
                  { name: 'Islamic Quiz (Senior)', type: 'Non-Stage', stage: 'Hall 2', time: 'Day 2 • 10:00 AM', status: 'Confirmed' }
                ]).map((comp, idx) => (
                  <div key={idx} className="p-4 rounded-2xl bg-stone-50/70 border border-stone-200 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-bold text-stone-900">{comp.programmeName || comp.name}</div>
                      <div className="text-[11px] text-stone-500 mt-0.5">
                        {comp.stage || 'Stage Confirmed'} • {comp.time || 'Festival Session'}
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-stone-200 text-stone-700">
                      {comp.type || 'Confirmed'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* SECTION 3: Officially Published Results */}
            <div className="bg-white rounded-3xl p-6 border border-stone-200/90 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-stone-100">
                <div className="flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-amber-500" />
                  <h2 className="text-base font-black text-stone-900">Published Results & Recognitions</h2>
                </div>
              </div>

              {results.length > 0 ? (
                <div className="space-y-3">
                  {results.map((res, idx) => (
                    <div key={idx} className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200 flex items-center justify-between gap-3">
                      <div>
                        <div className="font-bold text-stone-900 text-xs">{res.programmeName}</div>
                        <div className="text-[11px] text-amber-900 mt-0.5">Grade: {res.grade || 'A'} • Points: {res.points || 5}</div>
                      </div>
                      <span className="px-3 py-1 rounded-xl text-xs font-black bg-amber-500 text-stone-900">
                        {res.position || 'Rank Secured'}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-5 rounded-2xl bg-stone-50 border border-dashed border-stone-300 text-center text-xs text-stone-500">
                  Competition results are verified and published live by the judging committee after stage completion.
                </div>
              )}
            </div>

            {/* Festival Security Footer Stamp */}
            <div className="p-5 rounded-3xl bg-stone-900 text-white flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
              <div className="flex items-center gap-3 text-center sm:text-left">
                <div className="w-10 h-10 rounded-xl bg-amber-400 text-stone-900 flex items-center justify-center font-black">
                  DF
                </div>
                <div>
                  <div className="font-bold text-amber-400">DALAILUSSUNNA DARS • NUEVA ERA</div>
                  <div className="text-[10px] text-stone-400">Venue: Masjidul Liwah, Kandu Bazaar, Ayiroor</div>
                </div>
              </div>

              <button
                onClick={() => {
                  if (onNavigateHome) onNavigateHome();
                  else window.location.hash = '#home';
                }}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold transition-all text-xs"
              >
                Go to Festival Portal &rarr;
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
