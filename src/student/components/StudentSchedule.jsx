import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  CalendarDays, Clock, MapPin, Trophy, Calendar,
  CheckCircle2, Sparkles, Filter, ChevronRight, Download, Bell
} from 'lucide-react';
import { festivalStore } from '../../admin/data/festivalStore';
import { generateProgrammeSchedulePdf } from '../../services/dalenziaPdfReportService';

export default function StudentSchedule({ studentSession }) {
  const [schedule, setSchedule] = useState([]);
  const [scheduleAlerts, setScheduleAlerts] = useState([]);
  const [selectedDay, setSelectedDay] = useState('all');

  const studentId = studentSession?.id;

  useEffect(() => {
    const loadSchedule = () => {
      if (!studentId) return;
      try {
        const data = festivalStore.getStudentSchedule(studentId);
        setSchedule(data);
        const alerts = (festivalStore.getStudentNotifications(studentId) || []).filter(
          n => n.type === 'Schedule'
        );
        setScheduleAlerts(alerts);
      } catch (e) {
        console.error('Failed to load student schedule:', e);
      }
    };

    loadSchedule();
    const unsub = festivalStore.subscribe(loadSchedule);
    return () => unsub();
  }, [studentId]);

  const filteredItems = useMemo(() => {
    return schedule.filter((item) => {
      if (selectedDay === 'day1') return String(item.date).includes('21') || item.day === 'Day 01';
      if (selectedDay === 'day2') return String(item.date).includes('22') || item.day === 'Day 02';
      if (selectedDay === 'day3') return String(item.date).includes('23') || item.day === 'Day 03';
      if (selectedDay === 'pre') {
        return !['Day 01', 'Day 02', 'Day 03'].includes(item.day) &&
          !String(item.date).includes('21') &&
          !String(item.date).includes('22') &&
          !String(item.date).includes('23');
      }
      return true;
    });
  }, [schedule, selectedDay]);

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-stone-200/90 shadow-2xs">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-black uppercase text-[#A91F35] bg-[#A91F35]/10 px-2.5 py-0.5 rounded-full">
              Official Festival Schedule
            </span>
            <span className="text-xs font-mono font-bold text-stone-500">
              21, 22, 23 DECEMBER 2026
            </span>
          </div>
          <h2 className="text-xl font-serif font-black text-stone-900">
            My Personalized Festival Schedule
          </h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Combined chronological timeline of official festival events and your category competitions across all 3 days.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <button
            onClick={() => generateProgrammeSchedulePdf({
              scheduleItems: schedule.map(s => ({
                ...s,
                programmeTitle: s.title || s.programmeTitle,
                startTime: s.startTime || s.time,
                venue: s.venue || s.stage
              })),
              dayFilter: selectedDay,
              generatedBy: `STUDENT SCHEDULE (${studentSession?.chestNo || studentId || ''})`,
              download: true,
              filename: `DALENZIA_2K26_Student_${studentSession?.chestNo || 'My'}_Schedule.pdf`
            })}
            className="px-3.5 py-2 rounded-xl bg-[#A91F35] hover:bg-[#8e172a] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#E6A916]" />
            <span>Schedule PDF</span>
          </button>

          {/* 3-Day Filter Tabs */}
          <div className="flex flex-wrap rounded-xl bg-stone-100 p-1 border border-stone-200 text-xs font-bold gap-1">
          <button
            onClick={() => setSelectedDay('all')}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              selectedDay === 'all' ? 'bg-white text-[#A91F35] shadow-xs' : 'text-stone-600 hover:text-[#A91F35]'
            }`}
          >
            All Events ({schedule.length})
          </button>
          <button
            onClick={() => setSelectedDay('day1')}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              selectedDay === 'day1' ? 'bg-white text-[#A91F35] shadow-xs' : 'text-stone-600 hover:text-[#A91F35]'
            }`}
          >
            Day 01 (Dec 21)
          </button>
          <button
            onClick={() => setSelectedDay('day2')}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              selectedDay === 'day2' ? 'bg-white text-[#A91F35] shadow-xs' : 'text-stone-600 hover:text-[#A91F35]'
            }`}
          >
            Day 02 (Dec 22)
          </button>
          <button
            onClick={() => setSelectedDay('day3')}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              selectedDay === 'day3' ? 'bg-white text-[#A91F35] shadow-xs' : 'text-stone-600 hover:text-[#A91F35]'
            }`}
          >
            Day 03 (Dec 23)
          </button>
          <button
            onClick={() => setSelectedDay('pre')}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              selectedDay === 'pre' ? 'bg-white text-[#A91F35] shadow-xs' : 'text-stone-600 hover:text-[#A91F35]'
            }`}
          >
            Off Stage / Pre-Fest
          </button>
          </div>
        </div>
      </div>

      {/* Live Schedule Change Alerts */}
      {scheduleAlerts.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-black text-amber-900">
            <Bell className="w-4 h-4 text-[#A91F35]" />
            <span>Schedule Notifications</span>
          </div>
          <div className="space-y-1">
            {scheduleAlerts.slice(0, 3).map((alertItem) => (
              <div key={alertItem.id} className="text-[11px] text-amber-900/90">
                • <strong>{alertItem.title}:</strong> {alertItem.message}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Timeline View */}
      {filteredItems.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-dashed border-stone-200 shadow-2xs">
          <CalendarDays className="w-12 h-12 text-stone-300 mx-auto mb-3" />
          <h3 className="text-base font-serif font-black text-stone-800">Schedule Not Yet Available</h3>
          <p className="text-xs text-stone-500 mt-1 max-w-sm mx-auto">
            No active sessions are scheduled for this filter. Your schedule updates dynamically as new stage slots or programme registrations are confirmed.
          </p>
        </div>
      ) : (
        <div className="relative pl-6 sm:pl-8 border-l-2 border-[#A91F35]/30 space-y-6 my-4 ml-4">
          {filteredItems.map((item) => {
            const isComp = item.kind === 'Competition';
            return (
              <div key={item.id} className="relative group">
                {/* Timeline Node Dot */}
                <div className={`absolute -left-[31px] sm:-left-[39px] top-1.5 w-6 h-6 rounded-full border-4 border-[#F7F3E9] flex items-center justify-center text-[10px] font-bold ${
                  isComp ? 'bg-[#A91F35] text-white' : 'bg-[#E6A916] text-[#A91F35]'
                }`}>
                  {isComp ? <Trophy className="w-3 h-3" /> : <Calendar className="w-3 h-3" />}
                </div>

                {/* Event Card */}
                <div className="bg-white rounded-3xl p-5 border border-stone-200/80 shadow-2xs hover:border-[#A91F35]/40 hover:shadow-xs transition-all">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 mb-2 border-b border-stone-100">
                    <div className="flex items-center gap-2">
                      <span className={`px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider ${
                        isComp ? 'bg-[#A91F35]/10 text-[#A91F35]' : 'bg-[#E6A916]/20 text-[#A91F35]'
                      }`}>
                        {item.kind}
                      </span>
                      <span className="text-xs font-bold text-stone-500 font-mono">
                        {item.subtitle}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 text-xs font-bold text-stone-700">
                      <span className="flex items-center gap-1 text-[#A91F35]">
                        <Clock className="w-3.5 h-3.5" /> {item.timeDisplay || item.time || 'Schedule Pending'}
                      </span>
                      <span className="text-stone-300">•</span>
                      <span>{item.date || 'Schedule Pending'}</span>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h3 className="text-base font-serif font-black text-stone-900">
                        {item.title}
                      </h3>
                      <div className="flex items-center gap-1.5 text-xs text-stone-500 mt-1">
                        <MapPin className="w-3.5 h-3.5 text-stone-400" />
                        <span>{item.venue}</span>
                      </div>
                      {item.instructions && (
                        <div className="text-[11px] text-stone-600 mt-1.5 bg-[#FAF7F0] px-2.5 py-1 rounded-lg border border-stone-200/70">
                          <strong>Instructions:</strong> {item.instructions}
                        </div>
                      )}
                    </div>

                    <span className={`px-3 py-1 rounded-full text-xs font-bold shrink-0 self-start sm:self-auto ${
                      item.status === 'Completed'
                        ? 'bg-blue-100 text-blue-800'
                        : item.status === 'Ongoing'
                        ? 'bg-amber-100 text-amber-800 animate-pulse'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}>
                      {item.status}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
