import React from 'react';
import JudgeManagementModule from '../../admin/components/JudgeManagementModule';

/**
 * Convener Portal Judge Management Control Centre
 * Renders the unified JudgeManagementModule inside the existing Convener Judge Management route
 * with Convener authorization, zero separate pages or duplicate workflows.
 */
export default function ConvenerJudges({ convenerSession }) {
  return (
    <JudgeManagementModule
      initialTab="dashboard"
      actorSession={convenerSession}
      portalRole="convener"
    />
  );
}
