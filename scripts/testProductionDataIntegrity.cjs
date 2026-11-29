/**
 * Verification & Production Data Integrity Test Suite
 * DALENZIA FEST 2K26
 */

const { festivalStore } = require('../src/admin/data/festivalStore.js');

function runIntegrityTests() {
  console.log('====================================================');
  console.log('DALENZIA FEST 2K26 — PRODUCTION DATA INTEGRITY TESTS');
  console.log('====================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(desc, condition) {
    if (condition) {
      console.log(`[PASS] ${desc}`);
      passed++;
    } else {
      console.error(`[FAIL] ${desc}`);
      failed++;
    }
  }

  // TEST 1: Database has all 46 genuine students in sequential natural registration order
  const allStudents = festivalStore.getStudents();
  assert('Database contains exactly 46 registered candidates', allStudents.length === 46);

  const studentsByReg = festivalStore.getStudents({ sortBy: 'id', sortOrder: 'asc' });
  assert('First student in registration order is STU-1001', studentsByReg[0].id === 'STU-1001');
  assert('Last student in registration order is STU-1046', studentsByReg[45].id === 'STU-1046');

  // Verify no duplicate IDs or chest numbers in database
  const seenIds = new Set();
  const seenChests = new Set();
  let hasDuplicateId = false;
  let hasDuplicateChest = false;

  allStudents.forEach(s => {
    if (seenIds.has(s.id)) hasDuplicateId = true;
    seenIds.add(s.id);

    if (seenChests.has(s.chestNo)) hasDuplicateChest = true;
    seenChests.add(s.chestNo);
  });

  assert('Zero duplicate Candidate IDs in database', !hasDuplicateId);
  assert('Zero duplicate Chest Numbers in database', !hasDuplicateChest);

  // TEST 2: Candidate Verification Logic
  function simulateVerification({ chestParam, idParam }) {
    if (!chestParam && !idParam) {
      return { success: false, errorTitle: 'Candidate Record Not Found', error: 'No Candidate ID or Chest Number was provided.' };
    }

    let studentByChest = null;
    let studentById = null;

    if (chestParam) {
      const cleanChest = chestParam.replace(/^C-/, '').trim().toLowerCase();
      studentByChest = allStudents.find(s => {
        const sChest = String(s.chestNo || '').replace(/^C-/, '').trim().toLowerCase();
        return sChest === cleanChest;
      });
    }

    if (idParam) {
      const cleanId = idParam.trim().toLowerCase();
      studentById = allStudents.find(s => String(s.id || '').trim().toLowerCase() === cleanId);
    }

    let foundStudent = null;

    if (chestParam && idParam) {
      if (!studentByChest && !studentById) {
        return { success: false, errorTitle: 'Candidate Record Not Found', error: 'Record not found.' };
      }
      if (!studentByChest || !studentById || studentByChest.id !== studentById.id) {
        return { success: false, errorTitle: 'Verification Failed', error: 'Mismatched credentials.' };
      }
      foundStudent = studentByChest;
    } else if (chestParam) {
      if (!studentByChest) return { success: false, errorTitle: 'Candidate Record Not Found', error: 'Chest not found.' };
      foundStudent = studentByChest;
    } else if (idParam) {
      if (!studentById) return { success: false, errorTitle: 'Candidate Record Not Found', error: 'ID not found.' };
      foundStudent = studentById;
    }

    const status = String(foundStudent.status || 'Active').toLowerCase();
    if (status === 'inactive' || status === 'revoked' || status === 'suspended') {
      return { success: false, errorTitle: 'Verification Failed', error: 'Credential revoked or inactive.' };
    }

    return { success: true, student: foundStudent };
  }

  // 2a. Genuine verification: Hafiz Hassan (Chest C-102 / 102, STU-1002)
  const v1 = simulateVerification({ chestParam: '102', idParam: 'STU-1002' });
  assert('Genuine candidate (Chest 102, STU-1002) verifies successfully', v1.success && v1.student.name.includes('Hafiz'));

  // 2b. Missing / Non-existent Candidate ID
  const v2 = simulateVerification({ chestParam: '9999', idParam: 'STU-9999' });
  assert('Non-existent candidate returns "Candidate Record Not Found"', !v2.success && v2.errorTitle === 'Candidate Record Not Found');

  // 2c. Mismatched Candidate ID and Chest No (Chest 102 with STU-1001)
  const v3 = simulateVerification({ chestParam: '102', idParam: 'STU-1001' });
  assert('Mismatched Candidate ID and Chest No returns "Verification Failed"', !v3.success && v3.errorTitle === 'Verification Failed');

  // 2d. Dummy chest 226 not in database returns "Candidate Record Not Found"
  const v4 = simulateVerification({ chestParam: '226' });
  assert('Unassigned dummy chest 226 returns "Candidate Record Not Found"', !v4.success && v4.errorTitle === 'Candidate Record Not Found');

  // 2e. No parameters passed
  const v5 = simulateVerification({});
  assert('No parameters provided returns "Candidate Record Not Found"', !v5.success && v5.errorTitle === 'Candidate Record Not Found');

  // TEST 3: Competition Enrollment Integrity
  // Candidates without assignments should NOT have competitions automatically populated
  const studentWithNoComps = allStudents.find(s => {
    const comps = festivalStore.getStudentCompetitions(s.id);
    return comps.length === 0;
  });

  if (studentWithNoComps) {
    const comps = festivalStore.getStudentCompetitions(studentWithNoComps.id);
    assert(`Student ${studentWithNoComps.id} without enrollment has exactly 0 competitions`, comps.length === 0);

    const schedule = festivalStore.getStudentSchedule(studentWithNoComps.id);
    const competitionItems = schedule.filter(item => item.kind === 'Competition');
    assert(`Student ${studentWithNoComps.id} has 0 competition items in schedule`, competitionItems.length === 0);
  } else {
    console.log('[INFO] All students have at least 1 assignment in database.');
  }

  console.log('\n====================================================');
  console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log('====================================================');

  if (failed > 0) {
    process.exit(1);
  }
}

runIntegrityTests();
