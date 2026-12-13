// DALENZIA FEST 2K26 – OFFICIAL TEAM-WISE GENERAL PROGRAMME ENROLLMENTS
// Strictly separated by Official Festival Teams:
//   TEAM 1: HIKMORA (حكمة) – IRFAN (Crimson #A91F35, Firestore teamId: 'team-2')
//   TEAM 2: NAJMOVA (نجم) – NOUFAL (Gold #E6A916, Firestore teamId: 'team-1')
// Every student ID is verified directly against the official production Student Registry.

export const OFFICIAL_GENERAL_TEAMS = [
  {
    displayOrder: 1,
    teamId: 'team-2',
    name: 'HIKMORA',
    arabicName: 'حكمة',
    displayTitle: 'HIKMORA (حكمة)',
    leader: 'IRFAN',
    colorHex: '#A91F35',
    colorName: 'Crimson',
    badgeIcon: '🔥'
  },
  {
    displayOrder: 2,
    teamId: 'team-1',
    name: 'NAJMOVA',
    arabicName: 'نجم',
    displayTitle: 'NAJMOVA (نجم)',
    leader: 'NOUFAL',
    colorHex: '#E6A916',
    colorName: 'Gold',
    badgeIcon: '🏆'
  }
];

export const OFFICIAL_GENERAL_PROGRAMME_TYPES = {
  'PRG-GEN-01': { code: 'GEN-01', name: 'Spot Magazine', classification: 'Off Stage', type: 'Group', maxEntriesPerTeam: 1 },
  'PRG-GEN-07': { code: 'GEN-07', name: 'Mappilappattu Rachana', classification: 'Off Stage', type: 'Individual', maxEntriesPerTeam: 3 },
  'PRG-GEN-12': { code: 'GEN-12', name: 'Collage', classification: 'Off Stage', type: 'Group', maxEntriesPerTeam: 1 },
  'PRG-GEN-02': { code: 'GEN-02', name: 'Group Song', classification: 'Stage', type: 'Group', maxEntriesPerTeam: 1 },
  'PRG-GEN-03': { code: 'GEN-03', name: 'Nasheeda', classification: 'Stage', type: 'Group', maxEntriesPerTeam: 1 },
  'PRG-GEN-04': { code: 'GEN-04', name: 'Moulid Parayanam', classification: 'Stage', type: 'Group', maxEntriesPerTeam: 1 },
  'PRG-GEN-05': { code: 'GEN-05', name: 'Qaseeda Parayanam', classification: 'Stage', type: 'Group', maxEntriesPerTeam: 1 },
  'PRG-GEN-06': { code: 'GEN-06', name: 'Qawwali', classification: 'Stage', type: 'Group', maxEntriesPerTeam: 1 },
  'PRG-GEN-08': { code: 'GEN-08', name: "Musha'ara", classification: 'Stage', type: 'Group', maxEntriesPerTeam: 1 },
  'PRG-GEN-09': { code: 'GEN-09', name: 'Malappattu', classification: 'Stage', type: 'Group', maxEntriesPerTeam: 1 },
  'PRG-GEN-10': { code: 'GEN-10', name: 'Vayal', classification: 'Stage', type: 'Individual', maxEntriesPerTeam: 3 },
  'PRG-GEN-11': { code: 'GEN-11', name: 'Ideal Speech', classification: 'Stage', type: 'Individual', maxEntriesPerTeam: 3 },
  'PRG-GEN-13': { code: 'GEN-13', name: 'Khutba', classification: 'Stage', type: 'Individual', maxEntriesPerTeam: 3 },
  'PRG-GEN-14': { code: 'GEN-14', name: 'Talk Master Arabic', classification: 'Stage', type: 'Group', maxEntriesPerTeam: 2, allowTwoTeamEntries: true }
};

export const OFFICIAL_GENERAL_TEAM_ENROLLMENTS = {
  // TEAM 1: HIKMORA (حكمة) – IRFAN (Crimson, team-2)
  'team-2': [
    // OFF STAGE
    { programmeId: 'PRG-GEN-01', mode: 'group_leader', studentId: 'STU-1005', label: 'Hashim', entryIndex: 1 },
    { programmeId: 'PRG-GEN-07', mode: 'individual', studentIds: ['STU-1021', 'STU-1011', 'STU-1020'] },
    { programmeId: 'PRG-GEN-12', mode: 'group_leader', studentId: 'STU-1008', label: 'Irfan Edayyur', entryIndex: 1 },
    // ON STAGE
    { programmeId: 'PRG-GEN-02', mode: 'group_leader', studentId: 'STU-1020', label: 'Athif', entryIndex: 1 },
    { programmeId: 'PRG-GEN-03', mode: 'group_leader', studentId: 'STU-1020', label: 'Athif', entryIndex: 1 },
    { programmeId: 'PRG-GEN-04', mode: 'group_leader', studentId: 'STU-1020', label: 'Athif', entryIndex: 1 },
    { programmeId: 'PRG-GEN-05', mode: 'group_leader', studentId: 'STU-1020', label: 'Athif', entryIndex: 1 },
    { programmeId: 'PRG-GEN-06', mode: 'group_leader', studentId: 'STU-1020', label: 'Athif', entryIndex: 1 },
    { programmeId: 'PRG-GEN-08', mode: 'group_leader', studentId: 'STU-1006', label: 'Aslam Sha', entryIndex: 1 },
    { programmeId: 'PRG-GEN-09', mode: 'group_leader', studentId: 'STU-1020', label: 'Athif', entryIndex: 1 },
    { programmeId: 'PRG-GEN-10', mode: 'individual', studentIds: ['STU-1008', 'STU-1021', 'STU-1015'] },
    { programmeId: 'PRG-GEN-11', mode: 'individual', studentIds: ['STU-1005', 'STU-1008', 'STU-1011'] },
    { programmeId: 'PRG-GEN-13', mode: 'individual', studentIds: ['STU-1008', 'STU-1006', 'STU-1015'] },
    {
      programmeId: 'PRG-GEN-14',
      mode: 'talk_master_pairs',
      entries: [
        { entryIndex: 1, label: 'Team 1', studentIds: ['STU-1043', 'STU-1045'] }, // Sinan Edakkara & Abdul Haq
        { entryIndex: 2, label: 'Team 2', studentIds: ['STU-1016', 'STU-1019'] }  // Rayyan Razi & Aflah A.K.
      ]
    }
  ],

  // TEAM 2: NAJMOVA (نجم) – NOUFAL (Gold, team-1)
  'team-1': [
    // OFF STAGE
    { programmeId: 'PRG-GEN-01', mode: 'group_leader', studentId: 'STU-1001', label: 'Noufal', entryIndex: 1 },
    { programmeId: 'PRG-GEN-07', mode: 'individual', studentIds: ['STU-1001', 'STU-1013', 'STU-1018'] },
    { programmeId: 'PRG-GEN-12', mode: 'group_leader', studentId: 'STU-1001', label: 'Noufal', entryIndex: 1 },
    // ON STAGE
    { programmeId: 'PRG-GEN-02', mode: 'group_leader', studentId: 'STU-1001', label: 'Noufal', entryIndex: 1 },
    { programmeId: 'PRG-GEN-03', mode: 'group_leader', studentId: 'STU-1001', label: 'Noufal', entryIndex: 1 },
    { programmeId: 'PRG-GEN-04', mode: 'group_leader', studentId: 'STU-1001', label: 'Noufal', entryIndex: 1 },
    { programmeId: 'PRG-GEN-05', mode: 'group_leader', studentId: 'STU-1001', label: 'Noufal', entryIndex: 1 },
    { programmeId: 'PRG-GEN-06', mode: 'group_leader', studentId: 'STU-1001', label: 'Noufal', entryIndex: 1 },
    { programmeId: 'PRG-GEN-08', mode: 'group_leader', studentId: 'STU-1001', label: 'Noufal', entryIndex: 1 },
    { programmeId: 'PRG-GEN-09', mode: 'group_leader', studentId: 'STU-1001', label: 'Noufal', entryIndex: 1 },
    { programmeId: 'PRG-GEN-10', mode: 'individual', studentIds: ['STU-1001', 'STU-1003', 'STU-1013'] },
    { programmeId: 'PRG-GEN-11', mode: 'individual', studentIds: ['STU-1003', 'STU-1013', 'STU-1002'] },
    { programmeId: 'PRG-GEN-13', mode: 'individual', studentIds: ['STU-1001', 'STU-1003', 'STU-1013'] },
    {
      programmeId: 'PRG-GEN-14',
      mode: 'talk_master_pairs',
      entries: [
        { entryIndex: 1, label: 'Team 1', studentIds: ['STU-1018', 'STU-1017'] }, // Aflah Tirur & Anshid T
        { entryIndex: 2, label: 'Team 2', studentIds: ['STU-1032', 'STU-1042'] }  // Sayyid Dilbar & Yaseen
      ]
    }
  ]
};

export function flattenOfficialGeneralEnrollments(teamIdFilter = 'all') {
  const rows = [];
  const teamIds = teamIdFilter === 'all' ? ['team-2', 'team-1'] : [teamIdFilter];

  teamIds.forEach((teamId) => {
    const teamMeta = OFFICIAL_GENERAL_TEAMS.find((t) => t.teamId === teamId);
    const list = OFFICIAL_GENERAL_TEAM_ENROLLMENTS[teamId] || [];
    list.forEach((item) => {
      if (item.mode === 'group_leader') {
        rows.push({
          teamId,
          teamName: teamMeta?.name || teamId,
          programmeId: item.programmeId,
          studentId: item.studentId,
          entryIndex: item.entryIndex || 1,
          isGroupLeaderOnly: true,
          notes: `Official Group Leader (${teamMeta?.displayTitle || teamId})`
        });
      } else if (item.mode === 'individual') {
        (item.studentIds || []).forEach((studentId, idx) => {
          rows.push({
            teamId,
            teamName: teamMeta?.name || teamId,
            programmeId: item.programmeId,
            studentId,
            entryIndex: idx + 1,
            isGroupLeaderOnly: false,
            notes: `Official General Individual (${teamMeta?.displayTitle || teamId})`
          });
        });
      } else if (item.mode === 'talk_master_pairs') {
        (item.entries || []).forEach((pair) => {
          (pair.studentIds || []).forEach((studentId) => {
            rows.push({
              teamId,
              teamName: teamMeta?.name || teamId,
              programmeId: item.programmeId,
              studentId,
              entryIndex: pair.entryIndex,
              isGroupLeaderOnly: false,
              notes: `Talk Master Arabic — ${teamMeta?.name || teamId} ${pair.label}`
            });
          });
        });
      }
    });
  });

  return rows;
}
