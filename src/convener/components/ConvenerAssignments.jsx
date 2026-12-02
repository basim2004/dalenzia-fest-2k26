import React from 'react';
import ManualProgrammeAllocationWorkspace from '../../components/ManualProgrammeAllocationWorkspace';

export default function ConvenerAssignments({ convenerSession = null }) {
  return (
    <ManualProgrammeAllocationWorkspace
      portalRole="CONVENER"
      actorSession={convenerSession}
    />
  );
}
