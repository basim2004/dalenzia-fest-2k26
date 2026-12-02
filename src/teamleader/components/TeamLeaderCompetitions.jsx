import React from 'react';
import ManualProgrammeAllocationWorkspace from '../../components/ManualProgrammeAllocationWorkspace';

export default function TeamLeaderCompetitions({ teamId, leaderSession = null }) {
  return (
    <ManualProgrammeAllocationWorkspace
      portalRole="TEAM_LEADER"
      teamId={teamId}
      actorSession={leaderSession}
    />
  );
}
