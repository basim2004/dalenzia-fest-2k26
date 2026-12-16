import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

globalThis.__DALENZIA_ISOLATED_TEST__ = true;

async function main() {
  const ROOT = process.cwd();

  // 1. UI checks for StageCompetitions.jsx
  const stageCompsSrc = fs.readFileSync(path.join(ROOT, 'src/stagecontroller/components/StageCompetitions.jsx'), 'utf8');
  assert.ok(stageCompsSrc.includes('Scratch Card'), 'StageCompetitions must display Scratch Card button');
  assert.ok(!stageCompsSrc.includes('Call to Stage'), 'Call to Stage button must be completely removed');
  assert.ok(!stageCompsSrc.includes('Random Draw'), 'Random Draw button must be replaced with Scratch Card');

  // 2. UI checks for LiveRandomDraw.jsx (Scratch Card)
  const scratchSrc = fs.readFileSync(path.join(ROOT, 'src/stagecontroller/components/LiveRandomDraw.jsx'), 'utf8');
  assert.ok(scratchSrc.includes('destination-out'), 'Must implement interactive canvas scratch-off foil');
  assert.ok(scratchSrc.includes('executeRandomCodeDraw'), 'Must use official festivalStore atomic draw');
  assert.ok(scratchSrc.includes('getCompetitionCodeAssignments'), 'Must fetch actual assigned Code Letters');
  assert.ok(scratchSrc.includes('Next Scratch Card'), 'Must provide Next Scratch Card button');
  assert.ok(scratchSrc.includes('Completed'), 'Must display draw progress (X / Y Completed)');
  assert.ok(scratchSrc.includes('window.confirm'), 'Must confirm before resetting draw sequence');
  assert.ok(!scratchSrc.includes('participantName') && !scratchSrc.includes('studentName'), 'Scratch Card must NEVER reveal participant names');

  // 3. UI checks for OffStageAttendanceManager.jsx (No Remarks / Notes)
  const attSrc = fs.readFileSync(path.join(ROOT, 'src/stagecontroller/components/OffStageAttendanceManager.jsx'), 'utf8');
  assert.ok(!attSrc.includes('Remarks (Optional)'), 'Remarks column must be completely removed');
  assert.ok(!attSrc.includes('Programme Attendance Notes'), 'Programme Attendance Notes section must be completely removed');
  assert.ok(!attSrc.includes('Optional note...'), 'No replacement note input may remain');
  assert.ok(attSrc.includes('Mark Unmarked as Present'), 'Must preserve Mark Unmarked as Present');
  assert.ok(attSrc.includes('Save Attendance') && attSrc.includes('Submit Final Attendance'), 'Must preserve Save & Submit Final Attendance');
  assert.ok(attSrc.includes('HIKMORA') && attSrc.includes('NAJMOVA'), 'Must preserve HIKMORA & NAJMOVA summaries');

  // 4. Functional store test: real Code Letter draw, duplicate prevention & persistence
  const { festivalStore } = await import('../src/admin/data/festivalStore.js');
  festivalStore.data.programmeStages = [
    { id: 'STG-01', code: 'STG-01', stageNumber: '01', name: 'FAJR', venue: 'FAJR', status: 'Active' }
  ];
  const comp = festivalStore.data.programmeAssignments[0];
  assert.ok(comp, 'Competition must exist');
  comp.stageId = 'STG-01';
  comp.participants = festivalStore.data.registeredStudents.slice(0, 3).map((s) => ({
    studentId: s.id,
    name: s.name,
    chestNo: s.chestNo,
    teamId: s.teamId,
    teamName: s.teamName
  }));

  // Assign official code letters via existing store logic
  const assignRes = festivalStore.generateParticipantCodes(comp.id, 'STG-01', 'A', 'Stage Controller');
  const assignedList = festivalStore.getCompetitionCodeAssignments(comp.id, 'STG-01');
  assert.ok(assignRes.success || assignedList.length > 0, 'Must have assigned Code Letters');
  const totalCodes = assignedList.length;

  const session = festivalStore.getOrCreateDrawSession('STG-01', comp.id, 'Stage Controller');
  const drawnCodes = new Set();
  for (let i = 0; i < totalCodes; i += 1) {
    const r = festivalStore.executeRandomCodeDraw(session.id, `scratch_test_${i}_${Date.now()}`, 'Stage Controller');
    assert.equal(r.success, true, `Draw #${i + 1} must succeed`);
    assert.ok(r.drawnResult?.codeLetter, 'Must reveal real assigned Code Letter');
    assert.ok(!drawnCodes.has(r.drawnResult.codeLetter), 'Must prevent duplicate draws');
    drawnCodes.add(r.drawnResult.codeLetter);
  }
  assert.equal(drawnCodes.size, totalCodes, 'All eligible candidates drawn once');

  // Attempting an extra draw after all eligible candidates are drawn must NOT produce a duplicate result
  const extra = festivalStore.executeRandomCodeDraw(session.id, `scratch_extra_${Date.now()}`, 'Stage Controller');
  assert.equal(extra.drawnResult, undefined, 'Must not draw any extra candidate once all eligible candidates are drawn');
  assert.equal(extra.remainingCount, 0, 'Remaining count must be 0 when draw sequence is complete');

  // Verify persistence when fetching session again (simulating refresh)
  const persisted = festivalStore.getOrCreateDrawSession('STG-01', comp.id, 'Stage Controller');
  assert.equal(persisted.drawnSequence.length, totalCodes, 'Completed draws must persist across reload');

  console.log('ALL SCRATCH CARD & ATTENDANCE UI TESTS PASSED!');
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
