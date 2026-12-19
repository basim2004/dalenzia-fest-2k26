import React, { useState, useEffect } from 'react';
import StageControllerLogin from './components/StageControllerLogin';
import StageControllerLayout from './components/StageControllerLayout';
import StageControllerDashboard from './components/StageControllerDashboard';
import StageScheduleView from './components/StageScheduleView';
import StageCompetitions from './components/StageCompetitions';
import CodeLetterManagement from './components/CodeLetterManagement';
import LiveRandomDraw from './components/LiveRandomDraw';
import JudgeCoordination from './components/JudgeCoordination';
import StageReports from './components/StageReports';
import StageSettings from './components/StageSettings';
import OffStageAttendanceManager from './components/OffStageAttendanceManager';
import ConvenerHelpdesk from '../components/ConvenerHelpdesk';
import { festivalStore } from '../admin/data/festivalStore';
import {
  STAGE_DIRECT_SESSION_KEY,
  consumeAuthorizedStagePortalHandoff
} from '../services/stagePortalAccessService';

const STAGE_SESSION_KEY = 'dalanzia_stage_controller_session';

export default function StageControllerPortal({ onNavigatePublic }) {
  // Session state: prioritize single-use Admin/Convener direct handoff, then tab-isolated direct session, then standard login
  const [session, setSession] = useState(() => {
    try {
      const handoffSession = consumeAuthorizedStagePortalHandoff(
        typeof window !== 'undefined' ? window.location.hash : ''
      );
      if (handoffSession) return handoffSession;

      const tabDirect = sessionStorage.getItem(STAGE_DIRECT_SESSION_KEY);
      if (tabDirect) return JSON.parse(tabDirect);

      const saved = localStorage.getItem(STAGE_SESSION_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // Ignore
    }
    return null;
  });

  const [activeTab, setActiveTab] = useState('dashboard');
  const [selectedCompetitionId, setSelectedCompetitionId] = useState(null);
  const [refreshProfileKey, setRefreshProfileKey] = useState(0);

  // Listen for direct-access handoff hash changes
  useEffect(() => {
    const onHash = () => {
      const handoffSession = consumeAuthorizedStagePortalHandoff(window.location.hash);
      if (handoffSession) {
        setSession(handoffSession);
        setActiveTab('dashboard');
      }
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Sync session (tab-isolated for direct access; localStorage for standard controller login) & scope Firebase listeners
  useEffect(() => {
    if (session) {
      if (session.isDirectAccess) {
        sessionStorage.setItem(STAGE_DIRECT_SESSION_KEY, JSON.stringify(session));
      } else {
        localStorage.setItem(STAGE_SESSION_KEY, JSON.stringify(session));
      }
      const scope = {
        role: 'STAGE_CONTROLLER',
        stageId: session.stageId || '',
        controllerId: session.id || ''
      };
      festivalStore.setCloudSyncScope(scope);
      festivalStore.refreshOperationalCloudData(scope).catch(() => {});
    } else {
      sessionStorage.removeItem(STAGE_DIRECT_SESSION_KEY);
      localStorage.removeItem(STAGE_SESSION_KEY);
      festivalStore.setCloudSyncScope({ role: 'PUBLIC' });
    }
  }, [session]);

  const handleLoginSuccess = (controllerData) => {
    sessionStorage.removeItem(STAGE_DIRECT_SESSION_KEY);
    setSession(controllerData);
    setActiveTab('dashboard');
  };

  const handleLogout = () => {
    const wasDirect = Boolean(session?.isDirectAccess);
    setSession(null);
    sessionStorage.removeItem(STAGE_DIRECT_SESSION_KEY);
    if (!wasDirect) {
      localStorage.removeItem(STAGE_SESSION_KEY);
    }
  };

  // Navigations between modules
  const handleLaunchDraw = (competitionId) => {
    setSelectedCompetitionId(competitionId);
    setActiveTab('draw');
  };

  const handleManageCodes = (competitionId) => {
    setSelectedCompetitionId(competitionId);
    setActiveTab('codes');
  };

  if (!session) {
    return (
      <StageControllerLogin 
        onLoginSuccess={handleLoginSuccess} 
        onNavigatePublic={onNavigatePublic} 
      />
    );
  }

  // Get live stage profile
  const stageProfile = festivalStore.getStageControllerProfile(session.stageId) || session;

  return (
    <StageControllerLayout
      activeTab={activeTab}
      activeModule={activeTab}
      setActiveTab={setActiveTab}
      setActiveModule={setActiveTab}
      stageInfo={stageProfile}
      stageSession={stageProfile}
      onLogout={handleLogout}
      onViewPublicWebsite={onNavigatePublic}
      onOpenLiveDisplay={() => window.open('#stagedisplay', '_blank')}
    >
      {activeTab === 'dashboard' && (
        <StageControllerDashboard
          stageId={session.stageId}
          stageInfo={stageProfile}
          stageSession={stageProfile}
          onNavigate={setActiveTab}
          onNavigateTab={setActiveTab}
          onLaunchDraw={handleLaunchDraw}
        />
      )}

      {activeTab === 'schedule' && (
        <StageScheduleView
          stageId={session.stageId}
          stageInfo={stageProfile}
          stageSession={stageProfile}
          onNavigate={setActiveTab}
        />
      )}

      {activeTab === 'competitions' && (
        <StageCompetitions
          stageId={session.stageId}
          stageInfo={stageProfile}
          stageSession={stageProfile}
          onNavigate={setActiveTab}
          onNavigateTab={setActiveTab}
          onLaunchDraw={handleLaunchDraw}
          onSelectCompForDraw={handleLaunchDraw}
          onManageCodes={handleManageCodes}
        />
      )}

      {activeTab === 'attendance' && (
        <OffStageAttendanceManager
          stageId={session.stageId}
          stageInfo={stageProfile}
          stageSession={stageProfile}
          controllerSession={session}
        />
      )}

      {activeTab === 'codes' && (
        <CodeLetterManagement
          stageId={session.stageId}
          stageInfo={stageProfile}
          stageSession={stageProfile}
          onNavigateToDraw={handleLaunchDraw}
        />
      )}

      {activeTab === 'draw' && (
        <LiveRandomDraw
          stageId={session.stageId}
          stageInfo={stageProfile}
          stageSession={stageProfile}
          preselectedCompId={selectedCompetitionId}
        />
      )}

      {activeTab === 'judges' && (
        <JudgeCoordination
          stageId={session.stageId}
          stageInfo={stageProfile}
          stageSession={stageProfile}
        />
      )}

      {activeTab === 'reports' && (
        <StageReports
          stageId={session.stageId}
          stageInfo={stageProfile}
          stageSession={stageProfile}
        />
      )}

      {activeTab === 'settings' && (
        <StageSettings
          stageId={session.stageId}
          stageInfo={stageProfile}
          stageSession={stageProfile}
          onLogout={handleLogout}
          onProfileUpdated={() => setRefreshProfileKey(prev => prev + 1)}
        />
      )}

      {activeTab === 'helpdesk' && (
        <ConvenerHelpdesk
          portalName="Stage Controller Portal"
          userProfile={session}
        />
      )}
    </StageControllerLayout>
  );
}
