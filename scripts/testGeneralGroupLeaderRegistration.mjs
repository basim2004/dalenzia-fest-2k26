import { festivalStore } from '../src/admin/data/festivalStore.js';
import { resolveCompetitionTaxonomy, isGroupOrGeneralProgramme } from '../src/admin/data/scoringEngine.js';

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

async function run() {
  const mockCloudAllocs = new Map();
  const mockCloudComps = new Map();
  const mockCloudEvals = new Map();
  const mockCloudPublished = new Map();

  globalThis.__DALENZIA_ISOLATED_TEST__ = true;
  globalThis.__DALENZIA_MOCK_FIRESTORE_ADAPTER__ = {
    async syncCompetition(docId, data) {
      mockCloudComps.set(docId, { id: docId, ...JSON.parse(JSON.stringify(data)) });
      return { success: true, id: docId };
    },
    async saveAllocation(alloc) {
      mockCloudAllocs.set(alloc.id, JSON.parse(JSON.stringify(alloc)));
      return { success: true, id: alloc.id };
    },
    async deleteAllocation(id) {
      mockCloudAllocs.delete(id);
      return { success: true, id };
    },
    async syncEvaluation(docId, data) {
      mockCloudEvals.set(docId, { id: docId, ...JSON.parse(JSON.stringify(data)) });
      return { success: true, id: docId };
    },
    async syncPublishedResult(docId, data) {
      mockCloudPublished.set(docId, { id: docId, ...JSON.parse(JSON.stringify(data)) });
      return { success: true, id: docId };
    }
  };

  festivalStore.data = festivalStore.loadData();

  const adminActor = { role: 'MAIN_ADMIN', name: 'Main Admin', id: 'ADM-01' };
  const convenerActor = { role: 'CONVENER', name: 'Festival Convener', id: 'CNV-01' };
  const judgeActor = { role: 'JUDGE', name: 'Chief Adjudicator', id: 'JDG-1001' };

  const students = festivalStore.getRegisteredStudents();
  const dzSubJr = students.find(s => s.teamId === 'team-1' && s.classCategory === 'Sub Junior');
  const dzJr = students.find(s => s.teamId === 'team-1' && s.classCategory === 'Junior');
  const dySr = students.find(s => s.teamId === 'team-2' && s.classCategory === 'Senior');
  const dyJr = students.find(s => s.teamId === 'team-2' && s.classCategory === 'Junior');
  assert(dzSubJr && dzJr && dySr && dyJr, 'Sample students exist across teams and age categories');

  // Create/use all 4 General combinations cleanly:
  // 1. General – On Stage – Individual
  // 2. General – On Stage – Group (maxEntriesPerTeam = 1 to test duplicate team prevention)
  // 3. General – Off Stage – Individual
  // 4. General – Off Stage – Group
  const genOnIndRes = await festivalStore.addCompetition({
    title: 'General On Stage Solo Speech',
    competitionCategory: 'GENERAL',
    classification: 'ON STAGE',
    type: 'Individual',
    maxEntriesPerTeam: 2
  }, adminActor);
  const genOnGrpRes = await festivalStore.addCompetition({
    title: 'General On Stage Group Nasheed',
    competitionCategory: 'GENERAL',
    classification: 'ON STAGE',
    type: 'Group',
    requiredMembers: 5,
    maxEntriesPerTeam: 1
  }, convenerActor);
  const genOffIndRes = await festivalStore.addCompetition({
    title: 'General Off Stage Essay',
    competitionCategory: 'GENERAL',
    classification: 'OFF STAGE',
    type: 'Individual',
    maxEntriesPerTeam: 2
  }, adminActor);
  const genOffGrpRes = await festivalStore.addCompetition({
    title: 'General Off Stage Magazine Design',
    competitionCategory: 'GENERAL',
    classification: 'OFF STAGE',
    type: 'Group',
    requiredMembers: 4,
    maxEntriesPerTeam: 1
  }, convenerActor);

  const genOnInd = genOnIndRes.competition;
  const genOnGrp = genOnGrpRes.competition;
  const genOffInd = genOffIndRes.competition;
  const genOffGrp = genOffGrpRes.competition;

  assert(!isGroupOrGeneralProgramme(genOnInd) && !isGroupOrGeneralProgramme(genOffInd), 'General Individual items use Individual mode');
  assert(isGroupOrGeneralProgramme(genOnGrp) && isGroupOrGeneralProgramme(genOffGrp), 'General Group items use Group mode');

  // Test 1 & 3: General On Stage & Off Stage Individual registration
  await festivalStore.enrollMultipleParticipantsForCompetition(genOnInd.id, [dzSubJr.id, dySr.id], adminActor);
  await festivalStore.enrollMultipleParticipantsForCompetition(genOffInd.id, [dzJr.id, dyJr.id], convenerActor);
  assert(festivalStore.getCompetitionById(genOnInd.id).participants.length === 2, 'General On Stage Individual enrolled 2 scholars');
  assert(festivalStore.getCompetitionById(genOffInd.id).participants.length === 2, 'General Off Stage Individual enrolled 2 scholars');

  // Test 2 & 4: General On Stage & Off Stage Group Leader-Only registration (NO extra member names/counts required!)
  const dzGrpOnReg = await festivalStore.registerGeneralTeamEntry({
    competitionId: genOnGrp.id,
    teamId: dzSubJr.teamId,
    leaderStudentId: dzSubJr.id
  }, adminActor);
  const dyGrpOnReg = await festivalStore.registerGeneralTeamEntry({
    competitionId: genOnGrp.id,
    teamId: dySr.teamId,
    leaderStudentId: dySr.id
  }, convenerActor);
  assert(dzGrpOnReg.success && dyGrpOnReg.success, 'General On Stage Group registered with 1 leader per team without requiring other members');

  // Duplicate team prevention when maxEntriesPerTeam === 1
  let dupTeamBlocked = false;
  try {
    await festivalStore.registerGeneralTeamEntry({
      competitionId: genOnGrp.id,
      teamId: dzJr.teamId,
      leaderStudentId: dzJr.id
    }, adminActor);
  } catch (err) {
    dupTeamBlocked = err.message.includes('Duplicate team registration prevented');
  }
  assert(dupTeamBlocked, 'Duplicate team registration blocked on 1-entry-per-team Group item');

  await festivalStore.registerGeneralTeamEntry({
    competitionId: genOffGrp.id,
    teamId: dzJr.teamId,
    leaderStudentId: dzJr.id
  }, convenerActor);
  await festivalStore.registerGeneralTeamEntry({
    competitionId: genOffGrp.id,
    teamId: dyJr.teamId,
    leaderStudentId: dyJr.id
  }, adminActor);

  const liveGenOnGrp = festivalStore.getCompetitionById(genOnGrp.id);
  assert(liveGenOnGrp.generalEntries.length === 2, 'Judge sees 2 registered Group entries (one per team)');
  assert(liveGenOnGrp.generalEntries[0].leaderName && liveGenOnGrp.generalEntries[0].leaderChestNo, 'Group entry carries Leader Name & Chest No');

  // Judge marks against single Group entry & Individual item, then publish
  await festivalStore.assignJudgesToProgramme({ competitionId: genOnGrp.id, judgeIds: ['JDG-1001'], actorSession: adminActor });
  await festivalStore.assignJudgesToProgramme({ competitionId: genOffGrp.id, judgeIds: ['JDG-1001'], actorSession: convenerActor });

  festivalStore.submitJudgeEvaluation({
    competitionId: genOnGrp.id,
    judgeId: 'JDG-1001',
    judgeName: 'Chief Adjudicator',
    type: 'Group',
    category: 'General',
    scores: liveGenOnGrp.generalEntries.map((ge, idx) => ({
      teamId: ge.teamId,
      entryIndex: ge.entryIndex,
      entryLabel: ge.entryLabel,
      leaderStudentId: ge.leaderStudentId,
      leaderName: ge.leaderName,
      leaderChestNo: ge.leaderChestNo,
      memberIds: ge.memberIds,
      total: idx === 0 ? 94 : 85
    })),
    actorSession: judgeActor
  });
  festivalStore.verifyAndPublishResult(genOnGrp.id, { actorSession: adminActor });

  // Verify points: 15 to winning team (ONCE, never multiplied by requiredMembers=5), 0 personal individual points to Group Leader!
  const lb = festivalStore.getTeamLeaderboard();
  const dzRow = lb.find(t => t.id === 'team-1');
  const dyRow = lb.find(t => t.id === 'team-2');
  assert(dzRow.totalPoints === 15 && dyRow.totalPoints === 10, `Group points awarded ONCE to represented teams (T1=${dzRow.totalPoints}, T2=${dyRow.totalPoints})`);

  const leaderPersonalResults = festivalStore.getStudentPublishedResults(dzSubJr.id);
  const leaderGroupEntry = leaderPersonalResults.find(r => r.competitionId === genOnGrp.id);
  assert(leaderGroupEntry && leaderGroupEntry.points === 0 && leaderGroupEntry.teamPointsAwarded === 15, 'Group Leader is NOT awarded team Group points as personal student points');

  // Verify Students-category competition unchanged
  const stuSubComp = festivalStore.getAssignments().find(a => {
    const t = resolveCompetitionTaxonomy(a);
    return t.competitionCategory === 'STUDENTS' && t.studentAgeCategory === 'Sub Junior';
  });
  await festivalStore.enrollMultipleParticipantsForCompetition(stuSubComp.id, [dzSubJr.id], adminActor);
  assert(festivalStore.getCompetitionById(stuSubComp.id).participants.some(p => p.studentId === dzSubJr.id), 'Existing Students-category registration continues working cleanly');

  console.log('ALL GENERAL GROUP LEADER REGISTRATION & SCORING TESTS PASSED!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
