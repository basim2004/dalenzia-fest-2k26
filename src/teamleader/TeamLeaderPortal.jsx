import React, { useState, useEffect } from 'react';
import TeamLeaderLogin from './components/TeamLeaderLogin';
import TeamLeaderLayout from './components/TeamLeaderLayout';
import TeamLeaderDashboard from './components/TeamLeaderDashboard';
import TeamLeaderMyTeam from './components/TeamLeaderMyTeam';
import TeamLeaderStudents from './components/TeamLeaderStudents';
import TeamLeaderProgrammes from './components/TeamLeaderProgrammes';
import TeamLeaderResults from './components/TeamLeaderResults';
import TeamLeaderLeaderboard from './components/TeamLeaderLeaderboard';
import TeamLeaderSchedule from './components/TeamLeaderSchedule';
import TeamLeaderGuests from './components/TeamLeaderGuests';
import TeamLeaderAnnouncements from './components/TeamLeaderAnnouncements';
import TeamLeaderGallery from './components/TeamLeaderGallery';
import TeamLeaderPosters from './components/TeamLeaderPosters';
import TeamLeaderReports from './components/TeamLeaderReports';
import TeamLeaderProfile from './components/TeamLeaderProfile';
import ConvenerHelpdesk from '../components/ConvenerHelpdesk';
import { festivalStore } from '../admin/data/festivalStore';
import { unifiedLogout } from '../services/unifiedAuthService';

const ASSISTANT_LEADER_RESTRICTED_MODULES = new Set(['students', 'programmes', 'reports']);

function resolveTeamLeaderTabFromHash(hashValue = '', isAssistantLeader = false) {
  const hash = String(hashValue || '').toLowerCase();
  let target = 'dashboard';
  if (hash.includes('students')) target = 'students';
  else if (hash.includes('myteam') || hash.includes('squad')) target = 'myteam';
  else if (hash.includes('programmes')) target = 'programmes';
  else if (hash.includes('results')) target = 'results';
  else if (hash.includes('leaderboard')) target = 'leaderboard';
  else if (hash.includes('schedule')) target = 'schedule';
  else if (hash.includes('guests')) target = 'guests';
  else if (hash.includes('announcements')) target = 'announcements';
  else if (hash.includes('gallery')) target = 'gallery';
  else if (hash.includes('posters')) target = 'posters';
  else if (hash.includes('reports')) target = 'reports';
  else if (hash.includes('profile')) target = 'profile';
  else if (hash.includes('helpdesk')) target = 'helpdesk';

  if (isAssistantLeader && ASSISTANT_LEADER_RESTRICTED_MODULES.has(target)) {
    return 'dashboard';
  }
  return target;
}

export default function TeamLeaderPortal({ onNavigatePublic }) {
  const [leaderSession, setLeaderSession] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = sessionStorage.getItem('dalenzia_teamleader_session');
        if (stored === 'logged_out') return null;
        if (stored) return JSON.parse(stored);
      } catch (e) {
        console.error(e);
      }
    }
    return null;
  });

  const isAssistantLeader = Boolean(
    leaderSession?.role === 'ASSISTANT_LEADER' || leaderSession?.isAssistantLeader
  );

  const [activeModule, setActiveModule] = useState(() => {
    if (typeof window !== 'undefined') {
      return resolveTeamLeaderTabFromHash(window.location.hash, isAssistantLeader);
    }
    return 'dashboard';
  });

  const switchModule = (mod) => {
    let safeMod = mod === 'competitions' ? 'dashboard' : mod;
    if (isAssistantLeader && ASSISTANT_LEADER_RESTRICTED_MODULES.has(safeMod)) {
      safeMod = 'dashboard';
    }
    setActiveModule(safeMod);
    if (typeof window !== 'undefined') {
      window.location.hash = safeMod === 'dashboard' ? '#teamleader' : `#teamleader/${safeMod}`;
    }
  };

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.toLowerCase();
      if (hash.includes('/competitions')) {
        window.location.hash = '#teamleader';
        setActiveModule('dashboard');
        return;
      }
      if (hash.startsWith('#teamleader') || hash === '#team') {
        const nextMod = resolveTeamLeaderTabFromHash(hash, isAssistantLeader);
        setActiveModule(nextMod);
        if (isAssistantLeader && nextMod === 'dashboard' && !hash.endsWith('#teamleader')) {
          window.location.hash = '#teamleader';
        }
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [isAssistantLeader]);

  useEffect(() => {
    if (!leaderSession?.teamId) return;
    const scope = { role: 'TEAM_LEADER', teamId: leaderSession.teamId };
    festivalStore.setCloudSyncScope(scope);
    Promise.allSettled([
      festivalStore.refreshCompetitionsFromFirebase(),
      festivalStore.refreshStudentsFromFirebase(scope),
      festivalStore.refreshStudentProgrammeAllocationsFromFirebase(scope)
    ]);
  }, [leaderSession?.teamId]);

  const handleLoginSuccess = (session) => {
    sessionStorage.setItem('dalenzia_teamleader_session', JSON.stringify(session));
    setLeaderSession(session);
    setActiveModule('dashboard');
    if (session?.teamId) {
      festivalStore.setCloudSyncScope({ role: 'TEAM_LEADER', teamId: session.teamId });
    }
  };

  const handleLogout = async () => {
    festivalStore.setCloudSyncScope({ role: 'PUBLIC' });
    await unifiedLogout(['dalenzia_teamleader_session']);
    sessionStorage.setItem('dalenzia_teamleader_session', 'logged_out');
    setLeaderSession(null);
  };

  // If unauthenticated, show dedicated Team Leader Login screen
  if (!leaderSession || !leaderSession.teamId) {
    return <TeamLeaderLogin onLoginSuccess={handleLoginSuccess} onNavigatePublic={onNavigatePublic} />;
  }

  const teamId = leaderSession.teamId;

  return (
    <TeamLeaderLayout
      activeModule={activeModule}
      setActiveModule={switchModule}
      leaderSession={leaderSession}
      onLogout={handleLogout}
      onViewPublicWebsite={onNavigatePublic}
    >
      {activeModule === 'dashboard' ? (
        <TeamLeaderDashboard teamId={teamId} onNavigateModule={switchModule} />
      ) : activeModule === 'myteam' ? (
        <TeamLeaderMyTeam teamId={teamId} onNavigateModule={switchModule} />
      ) : activeModule === 'students' && !isAssistantLeader ? (
        <TeamLeaderStudents teamId={teamId} leaderSession={leaderSession} />
      ) : activeModule === 'programmes' && !isAssistantLeader ? (
        <TeamLeaderProgrammes teamId={teamId} leaderSession={leaderSession} />
      ) : activeModule === 'results' ? (
        <TeamLeaderResults teamId={teamId} />
      ) : activeModule === 'leaderboard' ? (
        <TeamLeaderLeaderboard teamId={teamId} />
      ) : activeModule === 'schedule' ? (
        <TeamLeaderSchedule teamId={teamId} />
      ) : activeModule === 'guests' ? (
        <TeamLeaderGuests />
      ) : activeModule === 'announcements' ? (
        <TeamLeaderAnnouncements teamId={teamId} />
      ) : activeModule === 'gallery' ? (
        <TeamLeaderGallery />
      ) : activeModule === 'posters' ? (
        <TeamLeaderPosters teamId={teamId} leaderSession={leaderSession} />
      ) : activeModule === 'reports' && !isAssistantLeader ? (
        <TeamLeaderReports teamId={teamId} />
      ) : activeModule === 'helpdesk' ? (
        <ConvenerHelpdesk
          portalName={isAssistantLeader ? 'Assistant Leader Portal' : 'Team Leader Portal'}
          userProfile={leaderSession}
        />
      ) : (
        <TeamLeaderProfile teamId={teamId} leaderSession={leaderSession} onLogout={handleLogout} />
      )}
    </TeamLeaderLayout>
  );
}
