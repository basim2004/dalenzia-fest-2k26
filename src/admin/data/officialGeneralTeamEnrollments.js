// DALENZIA FEST 2K26 – OFFICIAL TEAM-WISE GENERAL PROGRAMME ENROLLMENTS
// Strictly separated by Official Festival Teams:
//   TEAM 1: NAJMOVA (نجم) – NOUFAL (Gold #E6A916, Firestore teamId: 'team-1')
//   TEAM 2: HIKMORA (حكمة) – IRFAN (Crimson #A91F35, Firestore teamId: 'team-2')
// Every student ID is verified directly against the official production Student Registry.
// Group programmes maintain separate Group A (entryIndex: 1) and Group B (entryIndex: 2)
// entries per team, displaying only the Group Leader/Operator name and team name.

export const OFFICIAL_GENERAL_TEAMS = [
  {
    displayOrder: 1,
    teamId: 'team-1',
    name: 'NAJMOVA',
    arabicName: 'نجم',
    displayTitle: 'NAJMOVA (نجم)',
    leader: 'NOUFAL',
    colorHex: '#E6A916',
    colorName: 'Gold',
    badgeIcon: '🏆'
  },
  {
    displayOrder: 2,
    teamId: 'team-2',
    name: 'HIKMORA',
    arabicName: 'حكمة',
    displayTitle: 'HIKMORA (حكمة)',
    leader: 'IRFAN',
    colorHex: '#A91F35',
    colorName: 'Crimson',
    badgeIcon: '🔥'
  }
];

export const OFFICIAL_GENERAL_PROGRAMME_TYPES = {
  'PRG-GEN-01': { code: 'GEN-01', name: 'Spot Magazine', classification: 'Off Stage', type: 'Group', maxEntriesPerTeam: 2, allowTwoTeamEntries: true },
  'PRG-GEN-07': { code: 'GEN-07', name: 'Mappilapattu Rachana', classification: 'Off Stage', type: 'Individual', maxEntriesPerTeam: 3 },
  'PRG-GEN-12': { code: 'GEN-12', name: 'Collage', classification: 'Off Stage', type: 'Group', maxEntriesPerTeam: 2, allowTwoTeamEntries: true },
  'PRG-GEN-02': { code: 'GEN-02', name: 'Group Song', classification: 'Stage', type: 'Group', maxEntriesPerTeam: 2, allowTwoTeamEntries: true },
  'PRG-GEN-03': { code: 'GEN-03', name: 'Nasheeda', classification: 'Stage', type: 'Group', maxEntriesPerTeam: 2, allowTwoTeamEntries: true },
  'PRG-GEN-04': { code: 'GEN-04', name: 'Moulid Parayanam', classification: 'Stage', type: 'Group', maxEntriesPerTeam: 2, allowTwoTeamEntries: true },
  'PRG-GEN-05': { code: 'GEN-05', name: 'Qaseeda Parayanam', classification: 'Stage', type: 'Group', maxEntriesPerTeam: 2, allowTwoTeamEntries: true },
  'PRG-GEN-06': { code: 'GEN-06', name: 'Qawwali', classification: 'Stage', type: 'Group', maxEntriesPerTeam: 2, allowTwoTeamEntries: true },
  'PRG-GEN-08': { code: 'GEN-08', name: 'Mushaara', classification: 'Stage', type: 'Group', maxEntriesPerTeam: 2, allowTwoTeamEntries: true },
  'PRG-GEN-09': { code: 'GEN-09', name: 'Malappattu', classification: 'Stage', type: 'Group', maxEntriesPerTeam: 2, allowTwoTeamEntries: true },
  'PRG-GEN-10': { code: 'GEN-10', name: 'Vayal', classification: 'Stage', type: 'Individual', maxEntriesPerTeam: 3 },
  'PRG-GEN-11': { code: 'GEN-11', name: 'Ideal Speech', classification: 'Stage', type: 'Individual', maxEntriesPerTeam: 3 },
  'PRG-GEN-13': { code: 'GEN-13', name: 'Khutuba', classification: 'Stage', type: 'Individual', maxEntriesPerTeam: 3 },
  'PRG-GEN-14': { code: 'GEN-14', name: 'Talk Master Arabic', classification: 'Stage', type: 'Group', maxEntriesPerTeam: 2, allowTwoTeamEntries: true }
};

export const OFFICIAL_GENERAL_TEAM_ENROLLMENTS = {
  // TEAM 1: NAJMOVA (نجم) – NOUFAL (Gold, team-1)
  'team-1': [
    // OFF STAGE
    {
      programmeId: 'PRG-GEN-01',
      mode: 'group_ab',
      groups: [
        { entryIndex: 1, groupLabel: 'Group A', studentId: 'STU-1001', label: 'Noufal' },
        { entryIndex: 2, groupLabel: 'Group B', studentId: 'STU-1014', label: 'Rizwan' }
      ]
    },
    {
      programmeId: 'PRG-GEN-07',
      mode: 'individual',
      participants: [
        { studentId: 'STU-1001', label: 'Noufal' },
        { studentId: 'STU-1013', label: 'Sulthan' },
        { studentId: 'STU-1018', label: 'Aflah Tirur' }
      ]
    },
    {
      programmeId: 'PRG-GEN-12',
      mode: 'group_ab',
      groups: [
        { entryIndex: 1, groupLabel: 'Group A', studentId: 'STU-1001', label: 'Noufa' },
        { entryIndex: 2, groupLabel: 'Group B', studentId: 'STU-1014', label: 'Rizwan' }
      ]
    },
    // ON STAGE
    {
      programmeId: 'PRG-GEN-02',
      mode: 'group_ab',
      groups: [
        { entryIndex: 1, groupLabel: 'Group A', studentId: 'STU-1001', label: 'Noufal' },
        { entryIndex: 2, groupLabel: 'Group B', studentId: 'STU-1028', label: 'Rifaee' }
      ]
    },
    {
      programmeId: 'PRG-GEN-03',
      mode: 'group_ab',
      groups: [
        { entryIndex: 1, groupLabel: 'Group A', studentId: 'STU-1001', label: 'Noufal' },
        { entryIndex: 2, groupLabel: 'Group B', studentId: 'STU-1013', label: 'Sulthan' }
      ]
    },
    {
      programmeId: 'PRG-GEN-04',
      mode: 'group_ab',
      groups: [
        { entryIndex: 1, groupLabel: 'Group A', studentId: 'STU-1001', label: 'Noufal' },
        { entryIndex: 2, groupLabel: 'Group B', studentId: 'STU-1013', label: 'Sulthan' }
      ]
    },
    {
      programmeId: 'PRG-GEN-05',
      mode: 'group_ab',
      groups: [
        { entryIndex: 1, groupLabel: 'Group A', studentId: 'STU-1001', label: 'Noufal' },
        { entryIndex: 2, groupLabel: 'Group B', studentId: 'STU-1013', label: 'Sulthan' }
      ]
    },
    {
      programmeId: 'PRG-GEN-06',
      mode: 'group_ab',
      groups: [
        { entryIndex: 1, groupLabel: 'Group A', studentId: 'STU-1001', label: 'Noufal' },
        { entryIndex: 2, groupLabel: 'Group B', studentId: 'STU-1028', label: 'Rifaee' }
      ]
    },
    {
      programmeId: 'PRG-GEN-08',
      mode: 'group_ab',
      groups: [
        { entryIndex: 1, groupLabel: 'Group A', studentId: 'STU-1001', label: 'Noufal' },
        { entryIndex: 2, groupLabel: 'Group B', studentId: 'STU-1013', label: 'Sulthan' }
      ]
    },
    {
      programmeId: 'PRG-GEN-09',
      mode: 'group_ab',
      groups: [
        { entryIndex: 1, groupLabel: 'Group A', studentId: 'STU-1001', label: 'Noufal' },
        { entryIndex: 2, groupLabel: 'Group B', studentId: 'STU-1013', label: 'Sulthan' }
      ]
    },
    {
      programmeId: 'PRG-GEN-10',
      mode: 'individual',
      participants: [
        { studentId: 'STU-1001', label: 'Noufal' },
        { studentId: 'STU-1003', label: 'Binyamin' },
        { studentId: 'STU-1013', label: 'Sulthan' }
      ]
    },
    {
      programmeId: 'PRG-GEN-11',
      mode: 'individual',
      participants: [
        { studentId: 'STU-1003', label: 'Binyamin' },
        { studentId: 'STU-1013', label: 'Sulthan' },
        { studentId: 'STU-1002', label: 'Hassan' }
      ]
    },
    {
      programmeId: 'PRG-GEN-13',
      mode: 'individual',
      participants: [
        { studentId: 'STU-1001', label: 'Noufal' },
        { studentId: 'STU-1003', label: 'Binyamin' },
        { studentId: 'STU-1013', label: 'Sulthan' }
      ]
    },
    {
      programmeId: 'PRG-GEN-14',
      mode: 'group_ab',
      groups: [
        { entryIndex: 1, groupLabel: 'Group A', studentId: 'STU-1018', label: 'Aflah Tirur & Anshid' },
        { entryIndex: 2, groupLabel: 'Group B', studentId: 'STU-1032', label: 'Sayyid Dilbar & Yaseen' }
      ]
    }
  ],

  // TEAM 2: HIKMORA (حكمة) – IRFAN (Crimson, team-2)
  'team-2': [
    // OFF STAGE
    {
      programmeId: 'PRG-GEN-01',
      mode: 'group_ab',
      groups: [
        { entryIndex: 1, groupLabel: 'Group A', studentId: 'STU-1005', label: 'Hashim' },
        { entryIndex: 2, groupLabel: 'Group B', studentId: 'STU-1008', label: 'Irfan Edayoor' }
      ]
    },
    {
      programmeId: 'PRG-GEN-07',
      mode: 'individual',
      participants: [
        { studentId: 'STU-1021', label: 'Midlaj Manoor' },
        { studentId: 'STU-1011', label: 'Shammas' },
        { studentId: 'STU-1020', label: 'Athif' }
      ]
    },
    {
      programmeId: 'PRG-GEN-12',
      mode: 'group_ab',
      groups: [
        { entryIndex: 1, groupLabel: 'Group A', studentId: 'STU-1008', label: 'Irfan Edayoor' },
        { entryIndex: 2, groupLabel: 'Group B', studentId: 'STU-1010', label: 'Sahal' }
      ]
    },
    // ON STAGE
    {
      programmeId: 'PRG-GEN-02',
      mode: 'group_ab',
      groups: [
        { entryIndex: 1, groupLabel: 'Group A', studentId: 'STU-1020', label: 'Athif' },
        { entryIndex: 2, groupLabel: 'Group B', studentId: 'STU-1045', label: 'Abdul Haq' }
      ]
    },
    {
      programmeId: 'PRG-GEN-03',
      mode: 'group_ab',
      groups: [
        { entryIndex: 1, groupLabel: 'Group A', studentId: 'STU-1020', label: 'Athif' },
        { entryIndex: 2, groupLabel: 'Group B', studentId: 'STU-1015', label: 'Husain Shinaf' }
      ]
    },
    {
      programmeId: 'PRG-GEN-04',
      mode: 'group_ab',
      groups: [
        { entryIndex: 1, groupLabel: 'Group A', studentId: 'STU-1020', label: 'Athif' },
        { entryIndex: 2, groupLabel: 'Group B', studentId: 'STU-1015', label: 'Husain Shinaf' }
      ]
    },
    {
      programmeId: 'PRG-GEN-05',
      mode: 'group_ab',
      groups: [
        { entryIndex: 1, groupLabel: 'Group A', studentId: 'STU-1020', label: 'Athif' },
        { entryIndex: 2, groupLabel: 'Group B', studentId: 'STU-1021', label: 'Midlaj Manoor' }
      ]
    },
    {
      programmeId: 'PRG-GEN-06',
      mode: 'group_ab',
      groups: [
        { entryIndex: 1, groupLabel: 'Group A', studentId: 'STU-1020', label: 'Athif' },
        { entryIndex: 2, groupLabel: 'Group B', studentId: 'STU-1043', label: 'Sinan Edakkara' }
      ]
    },
    {
      programmeId: 'PRG-GEN-08',
      mode: 'group_ab',
      groups: [
        { entryIndex: 1, groupLabel: 'Group A', studentId: 'STU-1006', label: 'Aslam Sha' },
        { entryIndex: 2, groupLabel: 'Group B', studentId: 'STU-1015', label: 'Husain Shinaf' }
      ]
    },
    {
      programmeId: 'PRG-GEN-09',
      mode: 'group_ab',
      groups: [
        { entryIndex: 1, groupLabel: 'Group A', studentId: 'STU-1020', label: 'Athif' },
        { entryIndex: 2, groupLabel: 'Group B', studentId: 'STU-1015', label: 'Hisain Shinaf' }
      ]
    },
    {
      programmeId: 'PRG-GEN-10',
      mode: 'individual',
      participants: [
        { studentId: 'STU-1008', label: 'Irfan Edayoor' },
        { studentId: 'STU-1021', label: 'Midlaj Manoor' },
        { studentId: 'STU-1015', label: 'Husain Shinaf' }
      ]
    },
    {
      programmeId: 'PRG-GEN-11',
      mode: 'individual',
      participants: [
        { studentId: 'STU-1005', label: 'Hashim' },
        { studentId: 'STU-1008', label: 'Irfan Edayoor' },
        { studentId: 'STU-1011', label: 'Shammas' }
      ]
    },
    {
      programmeId: 'PRG-GEN-13',
      mode: 'individual',
      participants: [
        { studentId: 'STU-1008', label: 'Irfan Edayoor' },
        { studentId: 'STU-1006', label: 'Aslam Sha' },
        { studentId: 'STU-1015', label: 'Husain Shinaf' }
      ]
    },
    {
      programmeId: 'PRG-GEN-14',
      mode: 'group_ab',
      groups: [
        { entryIndex: 1, groupLabel: 'Group A', studentId: 'STU-1043', label: 'Sinan Edakkara & Abdul Haq' },
        { entryIndex: 2, groupLabel: 'Group B', studentId: 'STU-1016', label: 'Rayyan Razi & Aflah A. K.' }
      ]
    }
  ]
};

/**
 * Lookup the official supplied display label for a General Programme entry
 * so exact spelling (e.g. "Noufa", "Irfan Edayoor", "Hisain Shinaf", "Aflah Tirur & Anshid")
 * is preserved across UI, Judge Portal, Results, and Reports.
 */
export function getOfficialGeneralEntryLabel(programmeId, teamId, entryIndex, studentId) {
  const list = OFFICIAL_GENERAL_TEAM_ENROLLMENTS[teamId] || [];
  const item = list.find((e) => e.programmeId === programmeId);
  if (!item) return null;

  if (item.mode === 'group_ab') {
    const grp =
      (item.groups || []).find((g) => Number(g.entryIndex) === Number(entryIndex)) ||
      (item.groups || []).find((g) => g.studentId === studentId);
    return grp ? { groupLabel: grp.groupLabel, label: grp.label, entryIndex: grp.entryIndex } : null;
  }

  if (item.mode === 'individual') {
    const pt = (item.participants || []).find((p) => p.studentId === studentId);
    return pt ? { groupLabel: null, label: pt.label, entryIndex } : null;
  }

  return null;
}

export function flattenOfficialGeneralEnrollments(teamIdFilter = 'all') {
  const rows = [];
  const teamIds = teamIdFilter === 'all' ? ['team-1', 'team-2'] : [teamIdFilter];

  teamIds.forEach((teamId) => {
    const teamMeta = OFFICIAL_GENERAL_TEAMS.find((t) => t.teamId === teamId);
    const list = OFFICIAL_GENERAL_TEAM_ENROLLMENTS[teamId] || [];
    list.forEach((item) => {
      if (item.mode === 'group_ab') {
        (item.groups || []).forEach((grp) => {
          rows.push({
            teamId,
            teamName: teamMeta?.name || teamId,
            programmeId: item.programmeId,
            studentId: grp.studentId,
            entryIndex: grp.entryIndex,
            groupLabel: grp.groupLabel,
            displayLabel: grp.label,
            isGroupLeaderOnly: true,
            notes: `${grp.groupLabel} — ${grp.label} (${teamMeta?.displayTitle || teamId})`
          });
        });
      } else if (item.mode === 'individual') {
        (item.participants || []).forEach((pt, idx) => {
          rows.push({
            teamId,
            teamName: teamMeta?.name || teamId,
            programmeId: item.programmeId,
            studentId: pt.studentId,
            entryIndex: idx + 1,
            groupLabel: null,
            displayLabel: pt.label,
            isGroupLeaderOnly: false,
            notes: `Official General Individual — ${pt.label} (${teamMeta?.displayTitle || teamId})`
          });
        });
      }
    });
  });

  return rows;
}
