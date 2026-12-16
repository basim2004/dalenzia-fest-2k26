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

function resolveTeamLeaderTabFromHash(hashValue = '') {
  const hash = String(hashValue || '').toLowerCase();
  if (hash.includes('students')) return 'students';
  if (hash.includes('myteam') || hash.includes('squad')) return 'myteam';
  if (hash.includes('programmes')) return 'programmes';
  if (hash.includes('results')) return 'results';
  if (hash.includes('leaderboard')) return 'leaderboard';
  if (hash.includes('schedule')) return 'schedule';
  if (hash.includes('guests')) return 'guests';
  if (hash.includes('announcements')) return 'announcements';
  if (hash.includes('gallery')) return 'gallery';
  if (hash.includes('posters')) return 'posters';
  if (hash.includes('reports')) return 'reports';
  if (hash.includes('profile')) return 'profile';
  if (hash.includes('helpdesk')) return 'helpdesk';
  return 'dashboard';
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

  const [activeModule, setActiveModule] = useState(() => {
    if (typeof window !== 'undefined') {
      return resolveTeamLeaderTabFromHash(window.location.hash);
    }
    return 'dashboard';
  });

  const switchModule = (mod) => {
    const safeMod = mod === 'competitions' ? 'dashboard' : mod;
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
        setActiveModule(resolveTeamLeaderTabFromHash(hash));
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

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
      ) : activeModule === 'students' ? (
        <TeamLeaderStudents teamId={teamId} leaderSession={leaderSession} />
      ) : activeModule === 'programmes' ? (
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
      ) : activeModule === 'reports' ? (
        <TeamLeaderReports teamId={teamId} />
      ) : activeModule === 'helpdesk' ? (
        <ConvenerHelpdesk portalName="Team Leader Portal" userProfile={leaderSession} />
      ) : (
        <TeamLeaderProfile teamId={teamId} leaderSession={leaderSession} onLogout={handleLogout} />
      )}
    </TeamLeaderLayout>
  );
}
