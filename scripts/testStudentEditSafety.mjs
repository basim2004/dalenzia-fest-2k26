import assert from "node:assert/strict";

const savedStudents = new Map();
const savedAllocs = new Map();
const deleteStudentCalls = [];
const deleteAllocCalls = [];

globalThis.__DALENZIA_ISOLATED_TEST__ = true;
globalThis.__DALENZIA_MOCK_FIRESTORE_ADAPTER__ = {
  async fetchStudents() {
    return { success: true, students: Array.from(savedStudents.values()) };
  },
  async saveStudent(student) {
    savedStudents.set(student.id, JSON.parse(JSON.stringify(student)));
    return { success: true, id: student.id };
  },
  async deleteStudent(studentId) {
    deleteStudentCalls.push(studentId);
    savedStudents.delete(studentId);
    return { success: true, id: studentId };
  },
  async fetchAllocations() {
    return { success: true, records: Array.from(savedAllocs.values()) };
  },
  async saveAllocation(alloc) {
    savedAllocs.set(alloc.id, JSON.parse(JSON.stringify(alloc)));
    return { success: true, id: alloc.id };
  },
  async deleteAllocation(allocId) {
    deleteAllocCalls.push(allocId);
    savedAllocs.delete(allocId);
    return { success: true, id: allocId };
  }
};

const { festivalStore } = await import("../src/admin/data/festivalStore.js");

console.log("====================================================");
console.log("DALENZIA FEST 2K26 — STUDENT EDIT & RECOVERY SAFETY TESTS");
console.log("====================================================");

// 1. Verify initial 46 students (23 Dazzlers + 23 Dynamos)
const initial = festivalStore.getStudents();
assert.equal(initial.length, 46, "Initial student registry must contain 46 students");
assert.equal(initial.filter((s) => s.teamId === "team-1").length, 23, "Dazzlers must have 23 students");
assert.equal(initial.filter((s) => s.teamId === "team-2").length, 23, "Dynamos must have 23 students");
console.log("[PASS] Initial registry has 46 students (23 Dazzlers, 23 Dynamos)");

// 2. Seed an existing programme participation allocation for STU-1007 (C-107, Dynamos, Senior)
const target = initial.find((s) => s.id === "STU-1007");
assert.ok(target, "STU-1007 must exist");
const sampleComp = festivalStore.getCompetitions().find((c) => c.category === "Senior");
assert.ok(sampleComp, "Senior competition must exist");
await festivalStore.assignStudentToProgramme(
  { studentId: target.id, programmeId: sampleComp.id },
  { role: "CONVENER", name: "Test Convener" }
);
const allocBefore = festivalStore.getStudentProgrammeAllocations().filter((a) => a.studentId === target.id);
assert.equal(allocBefore.length, 1, "STU-1007 should have 1 participation allocation");
console.log("[PASS] Seeded participation allocation for STU-1007");

// 3. Edit student spelling ONLY (attach permanent UID to verify preservation)
const storedTarget = festivalStore.data.registeredStudents.find((s) => s.id === "STU-1007");
storedTarget.uid = "uid-test-1007";
const editRes = await festivalStore.updateStudent(
  "STU-1007",
  {
    id: "STU-FAKE-ID-IGNORE",
    name: "Hafiz Hussain",
    chestNo: target.chestNo,
    classCategory: target.classCategory,
    teamId: target.teamId
  },
  { role: "MAIN_ADMIN", name: "Main Admin" }
);
assert.equal(editRes.success, true, "updateStudent must succeed");
assert.equal(editRes.student.id, "STU-1007", "Permanent document ID must stay unchanged");
assert.equal(editRes.student.uid, "uid-test-1007", "Authentication UID must stay preserved");
assert.equal(editRes.student.name, "Hafiz Hussain", "Corrected spelling must be saved");
assert.equal(deleteStudentCalls.length, 0, "Edit MUST NEVER trigger deleteStudentFromFirebase");
assert.equal(deleteAllocCalls.length, 0, "Edit MUST NEVER delete allocations");
assert.equal(savedStudents.size, 1, "Firestore save must upsert existing permanent document");
assert.equal(festivalStore.getStudents().length, 46, "Total students must remain 46 after edit");
assert.equal(festivalStore.getTeams().find((t) => t.id === "team-2").students.length, 23, "Team count must remain 23");
console.log("[PASS] Spelling edit updated permanent record without deleting or changing count (46)");

// 4. Verify participation history stayed intact & propagated corrected name
const allocAfter = festivalStore.getStudentProgrammeAllocations().filter((a) => a.studentId === "STU-1007");
assert.equal(allocAfter.length, 1, "Allocation count must remain intact");
assert.equal(allocAfter[0].studentName, "Hafiz Hussain", "Allocation studentName must reflect corrected spelling");
assert.equal(savedAllocs.get(allocAfter[0].id)?.studentName, "Hafiz Hussain", "Cloud allocation record must sync corrected spelling");
console.log("[PASS] Participation allocation preserved and synced with updated spelling");

// 5. Simulate partial Firestore snapshot (only 1 or 45 docs in cloud 'students' collection)
await festivalStore.refreshStudentsFromFirebase();
assert.equal(festivalStore.getStudents().length, 46, "Partial cloud snapshot (1 doc) must NOT erase other 45 students");
assert.equal(
  festivalStore.getStudents().find((s) => s.id === "STU-1007")?.name,
  "Hafiz Hussain",
  "Edited spelling must remain intact after partial cloud merge"
);
console.log("[PASS] Partial Firebase snapshot preserves all 46 students and manual edits");

// 6. Verify stale deletedStudentIds auto-heals when cloud document exists
festivalStore.data.deletedStudentIds = ["STU-1007"];
festivalStore.data.registeredStudents = festivalStore.data.registeredStudents.filter((s) => s.id !== "STU-1007");
assert.equal(festivalStore.getStudents().length, 45);
await festivalStore.refreshStudentsFromFirebase();
assert.equal(festivalStore.getStudents().length, 46, "Cloud restore must heal stale deletedStudentIds cache back to 46");
assert.equal(festivalStore.getStudents().find((s) => s.id === "STU-1007")?.name, "Hafiz Hussain");
console.log("[PASS] Stale deletedStudentIds healed cleanly from Firebase cloud record");

// 7. Verify empty name validation rejects cleanly without mutating record
await assert.rejects(
  () => festivalStore.updateStudent("STU-1007", { name: "   " }, { role: "CONVENER", name: "Convener" }),
  /cannot be empty/i
);
assert.equal(festivalStore.getStudents().find((s) => s.id === "STU-1007")?.name, "Hafiz Hussain");
assert.equal(deleteStudentCalls.length, 0, "Failed edit validation must never delete");
console.log("[PASS] Validation blocks blank names without side effects");

console.log("\nALL STUDENT EDIT & RECOVERY SAFETY TESTS PASSED!");
process.exit(0);
