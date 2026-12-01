// Official Source Dataset & Student Matching Engine for:
// Dalenzia_Fest_2K26_Programme_Book (1).pdf (Pages 1–18)
// Preserves exact official serial order, spellings, ON STAGE / OFF STAGE / GENERAL split,
// and Page 18 Data Verification Notes without modifying official student records.

import { normalizeCategoryName } from './scoringEngine.js';

export const PROGRAMME_BOOK_SOURCE_META = {
  documentName: 'Dalenzia_Fest_2K26_Programme_Book (1).pdf',
  edition: 'DALENZIA FEST 2K26',
  teams: [
    { teamId: 'team-1', teamName: 'Dazzlers', officialCode: 'TEAM 01' },
    { teamId: 'team-2', teamName: 'Dynamos', officialCode: 'TEAM 02' }
  ],
  expectedCounts: {
    totalStudents: 46,
    dazzlers: { subJunior: 10, junior: 7, senior: 6, generalMembers: 23, generalMarked: 9, generalEntries: 34, onStage: 85, offStage: 87 },
    dynamos: { subJunior: 9, junior: 8, senior: 6, generalMembers: 23, generalMarked: 14, generalEntries: 35, onStage: 90, offStage: 95 }
  }
};

export const PDF_INDIVIDUAL_ALLOCATIONS = [
  // =========================================================================
  // TEAM 01 – DAZZLERS · SUB JUNIOR (5–9) — Pages 4–5 (10 students)
  // =========================================================================
  {
    sourceKey: 'DAZ-SUB-01',
    serialNo: '01',
    teamId: 'team-1',
    teamName: 'Dazzlers',
    category: 'Sub Junior',
    pdfName: 'Rifaee',
    sourcePage: 4,
    onStage: ['Tarteel', 'Madh Song', 'Swarf Test', 'Mappila Pattu', 'Adhan'],
    offStage: ['Story Malayalam', 'Memory Test']
  },
  {
    sourceKey: 'DAZ-SUB-02',
    serialNo: '02',
    teamId: 'team-1',
    teamName: 'Dazzlers',
    category: 'Sub Junior',
    pdfName: 'Abdul Nasar',
    sourcePage: 4,
    onStage: ['Madh Song', 'Quiz', 'News Reading'],
    offStage: ['Essay Malayalam', 'Story Malayalam', 'Book Test', 'Water Colouring', 'Handwriting English']
  },
  {
    sourceKey: 'DAZ-SUB-03',
    serialNo: '03',
    teamId: 'team-1',
    teamName: 'Dazzlers',
    category: 'Sub Junior',
    pdfName: 'Sayyid Dilbar',
    sourcePage: 4,
    onStage: ['Elocution Malayalam', 'News Reading', 'Word Game Arabic', 'Story Telling Malayalam', 'Ibarath Reading'],
    offStage: ['Essay Malayalam', 'Memory Test', 'Spelling Bee']
  },
  {
    sourceKey: 'DAZ-SUB-04',
    serialNo: '04',
    teamId: 'team-1',
    teamName: 'Dazzlers',
    category: 'Sub Junior',
    pdfName: 'Ali Akbar',
    sourcePage: 4,
    onStage: ['Elocution Malayalam', 'News Reading', 'Story Telling Malayalam'],
    offStage: ['Essay Malayalam', 'Story Malayalam', 'Book Test']
  },
  {
    sourceKey: 'DAZ-SUB-05',
    serialNo: '05',
    teamId: 'team-1',
    teamName: 'Dazzlers',
    category: 'Sub Junior',
    pdfName: 'Subhan',
    sourcePage: 4,
    onStage: ['Quiz'],
    offStage: ['Water Colouring', 'Pencil Drawing']
  },
  {
    sourceKey: 'DAZ-SUB-06',
    serialNo: '06',
    teamId: 'team-1',
    teamName: 'Dazzlers',
    category: 'Sub Junior',
    pdfName: 'Yaseen',
    sourcePage: 4,
    onStage: ['Tarteel', 'Madh Song', 'Mappila Pattu', 'Adhan'],
    offStage: ['Water Colouring', 'Pencil Drawing', 'Handwriting English', 'Handwriting Arabic', 'Spelling Bee']
  },
  {
    sourceKey: 'DAZ-SUB-07',
    serialNo: '07',
    teamId: 'team-1',
    teamName: 'Dazzlers',
    category: 'Sub Junior',
    pdfName: 'Fasil',
    sourcePage: 4,
    onStage: ['Story Telling Malayalam'],
    offStage: ['Memory Test']
  },
  {
    sourceKey: 'DAZ-SUB-08',
    serialNo: '08',
    teamId: 'team-1',
    teamName: 'Dazzlers',
    category: 'Sub Junior',
    pdfName: 'Touheed',
    sourcePage: 4,
    onStage: [], // Explicitly "Nil" in source PDF (Page 4 & Page 18 note #5)
    onStageExplicitNil: true,
    offStage: ['Spelling Bee']
  },
  {
    sourceKey: 'DAZ-SUB-09',
    serialNo: '09',
    teamId: 'team-1',
    teamName: 'Dazzlers',
    category: 'Sub Junior',
    pdfName: 'Ziyad',
    sourcePage: 5,
    onStage: ['Elocution Malayalam', 'Mappila Pattu', 'Adhan'],
    offStage: ['Pencil Drawing']
  },
  {
    sourceKey: 'DAZ-SUB-10',
    serialNo: '10',
    teamId: 'team-1',
    teamName: 'Dazzlers',
    category: 'Sub Junior',
    pdfName: 'Farhan',
    sourcePage: 5,
    onStage: ['Tarteel', 'Quiz', 'Swarf Test', 'Word Game Arabic', 'Ibarath Reading'],
    offStage: ['Handwriting Arabic', 'Memory Test', 'Spelling Bee']
  },

  // =========================================================================
  // TEAM 01 – DAZZLERS · JUNIOR (10, +1) — Pages 6–7 (7 students)
  // =========================================================================
  {
    sourceKey: 'DAZ-JUN-01',
    serialNo: '01',
    teamId: 'team-1',
    teamName: 'Dazzlers',
    category: 'Junior',
    pdfName: 'Razeen',
    sourcePage: 6,
    onStage: ['Elocution English', 'Quiz', 'Imla'],
    offStage: ['Water Colouring', 'Pencil Drawing', 'Book Test', 'Caption Writing', 'Maths Relay', 'Essay English', 'Spelling Bee']
  },
  {
    sourceKey: 'DAZ-JUN-02',
    serialNo: '02',
    teamId: 'team-1',
    teamName: 'Dazzlers',
    category: 'Junior',
    pdfName: 'Anshid T',
    sourcePage: 6,
    onStage: ['Elocution Malayalam', 'Elocution English', 'Elocution Arabic', 'Ibarath Reading', 'Poem Recitation (Arabic)'],
    offStage: ['Poem Malayalam', 'Maths Relay', 'Essay Arabic', 'Word Game Arabic']
  },
  {
    sourceKey: 'DAZ-JUN-03',
    serialNo: '03',
    teamId: 'team-1',
    teamName: 'Dazzlers',
    category: 'Junior',
    pdfName: 'Aflah Tirur',
    sourcePage: 6,
    onStage: ['Tarteel', 'Elocution Arabic', 'Madh Song', 'Mappila Pattu', 'Poem Recitation (Arabic)'],
    offStage: ['Essay Malayalam', 'Caption Writing', 'Essay Arabic', 'Essay English']
  },
  {
    sourceKey: 'DAZ-JUN-04',
    serialNo: '04',
    teamId: 'team-1',
    teamName: 'Dazzlers',
    category: 'Junior',
    pdfName: 'Midlaj Kadampuzha',
    sourcePage: 6,
    onStage: ['Tarteel', 'Elocution Arabic', 'Quiz', 'Swarf Test', 'Ibarath Reading', 'Imla'],
    offStage: ['Essay Malayalam', 'Handwriting Arabic', 'Caption Writing', 'Maths Relay', 'Spelling Bee', 'Word Game Arabic']
  },
  {
    sourceKey: 'DAZ-JUN-05',
    serialNo: '05',
    teamId: 'team-1',
    teamName: 'Dazzlers',
    category: 'Junior',
    pdfName: 'Fakih',
    sourcePage: 6,
    onStage: ['Tarteel', 'Elocution Malayalam', 'Madh Song', 'Mappila Pattu'],
    offStage: ['Essay Malayalam', 'Poem Malayalam', 'Water Colouring', 'Book Test', 'Essay Arabic', 'Word Game Arabic']
  },
  {
    sourceKey: 'DAZ-JUN-06',
    serialNo: '06',
    teamId: 'team-1',
    teamName: 'Dazzlers',
    category: 'Junior',
    pdfName: 'Nihal',
    sourcePage: 6,
    onStage: ['Elocution English', 'Madh Song', 'Quiz', 'Mappila Pattu'],
    offStage: ['Water Colouring', 'Pencil Drawing', 'Handwriting Arabic', 'Book Test']
  },
  {
    sourceKey: 'DAZ-JUN-07',
    serialNo: '07',
    teamId: 'team-1',
    teamName: 'Dazzlers',
    category: 'Junior',
    pdfName: 'Anshid',
    sourcePage: 7,
    onStage: ['Elocution Malayalam', 'Swarf Test', 'Ibarath Reading'],
    offStage: ['Poem Malayalam', 'Pencil Drawing', 'Handwriting Arabic', 'Spelling Bee']
  },

  // =========================================================================
  // TEAM 01 – DAZZLERS · SENIOR (+2, DEGREE) — Page 8 (6 students)
  // =========================================================================
  {
    sourceKey: 'DAZ-SEN-01',
    serialNo: '01',
    teamId: 'team-1',
    teamName: 'Dazzlers',
    category: 'Senior',
    pdfName: 'Noufal',
    sourcePage: 8,
    onStage: ['Tarteel', 'Elocution Arabic', 'Madh Song', 'Quiz', 'Devotional Song'],
    offStage: ['Essay Arabic', 'Poem Arabic', 'Translation Arabic – Malayalam', 'Slogan Writing Malayalam', 'Essay English', 'Calligraphy Arabic']
  },
  {
    sourceKey: 'DAZ-SEN-02',
    serialNo: '02',
    teamId: 'team-1',
    teamName: 'Dazzlers',
    category: 'Senior',
    pdfName: 'Hassan',
    sourcePage: 8,
    onStage: ['Tarteel', 'Elocution English', 'Dua Recitation', 'Quiz', 'Extempore Malayalam'],
    offStage: ['Translation English – Malayalam', 'Essay English']
  },
  {
    sourceKey: 'DAZ-SEN-03',
    serialNo: '03',
    teamId: 'team-1',
    teamName: 'Dazzlers',
    category: 'Senior',
    pdfName: 'Binyamin',
    sourcePage: 8,
    onStage: ['Elocution Arabic', 'Mushaira Aliya', 'Madh Song', 'Dua Recitation', 'Tharees'],
    offStage: ['Essay Malayalam', 'Essay Arabic', 'Poem Malayalam', 'Poem Arabic', 'Translation Arabic – Malayalam', 'Slogan Writing Malayalam']
  },
  {
    sourceKey: 'DAZ-SEN-04',
    serialNo: '04',
    teamId: 'team-1',
    teamName: 'Dazzlers',
    category: 'Senior',
    pdfName: 'Sinan',
    sourcePage: 8,
    onStage: ['Elocution Malayalam', 'Extempore Malayalam', 'Devotional Song'],
    offStage: ['Calligraphy Arabic', 'Pencil Drawing']
  },
  {
    sourceKey: 'DAZ-SEN-05',
    serialNo: '05',
    teamId: 'team-1',
    teamName: 'Dazzlers',
    category: 'Senior',
    pdfName: 'Sulthan',
    sourcePage: 8,
    onStage: ['Tarteel', 'Elocution Arabic', 'Mushaira Aliya', 'Madh Song', 'Tharees'],
    offStage: ['Essay Malayalam', 'Essay Arabic', 'Poem Malayalam', 'Poem Arabic', 'Translation Arabic – Malayalam', 'Calligraphy Arabic']
  },
  {
    sourceKey: 'DAZ-SEN-06',
    serialNo: '06',
    teamId: 'team-1',
    teamName: 'Dazzlers',
    category: 'Senior',
    pdfName: 'Rizwan',
    sourcePage: 8,
    onStage: ['Elocution Malayalam', 'Quiz'],
    offStage: ['Essay Malayalam', 'Poem Malayalam', 'Slogan Writing Malayalam', 'Pencil Drawing']
  },

  // =========================================================================
  // TEAM 02 – DYNAMOS · SUB JUNIOR (5–9) — Pages 12–13 (9 students)
  // =========================================================================
  {
    sourceKey: 'DYN-SUB-01',
    serialNo: '01',
    teamId: 'team-2',
    teamName: 'Dynamos',
    category: 'Sub Junior',
    pdfName: 'Rizwan',
    sourcePage: 12,
    onStage: ['Elocution Malayalam', 'Story Telling Malayalam', 'Adhan'],
    offStage: ['Story Malayalam', 'Handwriting Arabic', 'Memory Test']
  },
  {
    sourceKey: 'DYN-SUB-02',
    serialNo: '02',
    teamId: 'team-2',
    teamName: 'Dynamos',
    category: 'Sub Junior',
    pdfName: 'Shaheen',
    sourcePage: 12,
    onStage: ['Quiz', 'News Reading', 'Mappila Pattu'],
    offStage: ['Water Colouring', 'Pencil Drawing', 'Handwriting English']
  },
  {
    sourceKey: 'DYN-SUB-03',
    serialNo: '03',
    teamId: 'team-2',
    teamName: 'Dynamos',
    category: 'Sub Junior',
    pdfName: 'Nusaif',
    sourcePage: 12,
    onStage: ['Swarf Test', 'Word Game Arabic', 'Story Telling Malayalam'],
    offStage: ['Water Colouring', 'Handwriting Arabic', 'Spelling Bee']
  },
  {
    sourceKey: 'DYN-SUB-04',
    serialNo: '04',
    teamId: 'team-2',
    teamName: 'Dynamos',
    category: 'Sub Junior',
    pdfName: 'Toufeeq',
    sourcePage: 12,
    onStage: ['Madh Song', 'Adhan'],
    offStage: ['Memory Test', 'Spelling Bee']
  },
  {
    sourceKey: 'DYN-SUB-05',
    serialNo: '05',
    teamId: 'team-2',
    teamName: 'Dynamos',
    category: 'Sub Junior',
    pdfName: 'Faizan',
    sourcePage: 12,
    onStage: ['Tarteel', 'Quiz', 'Word Game Arabic'],
    offStage: ['Book Test', 'Pencil Drawing', 'Handwriting English']
  },
  {
    sourceKey: 'DYN-SUB-06',
    serialNo: '06',
    teamId: 'team-2',
    teamName: 'Dynamos',
    category: 'Sub Junior',
    pdfName: 'Shidan',
    sourcePage: 12,
    onStage: ['Elocution Malayalam', 'Quiz', 'Swarf Test', 'News Reading'],
    offStage: ['Story Malayalam', 'Water Colouring', 'Pencil Drawing', 'Spelling Bee']
  },
  {
    sourceKey: 'DYN-SUB-07',
    serialNo: '07',
    teamId: 'team-2',
    teamName: 'Dynamos',
    category: 'Sub Junior',
    pdfName: 'Thahir',
    sourcePage: 12,
    onStage: ['Elocution Malayalam', 'Story Telling Malayalam', 'Mappila Pattu', 'Adhan'],
    offStage: ['Essay Malayalam', 'Handwriting English', 'Handwriting Arabic'],
    flaggedMarginItem: 'Ibarath Reading',
    flaggedMarginNote: 'Confirm: handwritten "Ibarath Reading" is marked in the margin for this student (not in typed ON STAGE list).'
  },
  {
    sourceKey: 'DYN-SUB-08',
    serialNo: '08',
    teamId: 'team-2',
    teamName: 'Dynamos',
    category: 'Sub Junior',
    pdfName: 'Abdul Haq',
    sourcePage: 12,
    onStage: ['Tarteel', 'Madh Song', 'News Reading', 'Word Game Arabic'],
    offStage: ['Essay Malayalam', 'Story Malayalam', 'Book Test', 'Memory Test'],
    flaggedMarginItem: 'Ibarath Reading',
    flaggedMarginNote: 'Confirm: handwritten "Ibarath Reading" is marked in the margin for this student (not in typed ON STAGE list).'
  },
  {
    sourceKey: 'DYN-SUB-09',
    serialNo: '09',
    teamId: 'team-2',
    teamName: 'Dynamos',
    category: 'Sub Junior',
    pdfName: 'Sinan Edakkara',
    sourcePage: 13,
    onStage: ['Tarteel', 'Madh Song', 'Swarf Test', 'Mappila Pattu'],
    offStage: ['Essay Malayalam', 'Book Test', 'Handwriting English', 'Memory Test', 'Spelling Bee'],
    flaggedMarginItem: 'Ibarath Reading',
    flaggedMarginNote: 'Confirm: handwritten "Ibarath Reading" is marked in the margin for this student (not in typed ON STAGE list).'
  },

  // =========================================================================
  // TEAM 02 – DYNAMOS · JUNIOR (10, +1) — Page 14 (8 students)
  // =========================================================================
  {
    sourceKey: 'DYN-JUN-01',
    serialNo: '01',
    teamId: 'team-2',
    teamName: 'Dynamos',
    category: 'Junior',
    pdfName: 'Midlaj Manoor',
    sourcePage: 14,
    onStage: ['Tarteel', 'Elocution Malayalam', 'Elocution Arabic', 'Madh Song', 'Mappila Pattu'],
    offStage: ['Essay Malayalam', 'Poem Malayalam', 'Handwriting Arabic', 'Essay Arabic', 'Spelling Bee', 'Word Game Arabic']
  },
  {
    sourceKey: 'DYN-JUN-02',
    serialNo: '02',
    teamId: 'team-2',
    teamName: 'Dynamos',
    category: 'Junior',
    pdfName: 'Sahal',
    sourcePage: 14,
    onStage: ['Elocution English', 'Quiz', 'Swarf Test', 'Ibarath Reading', 'Imla'],
    offStage: ['Handwriting Arabic', 'Book Test', 'Caption Writing', 'Essay English', 'Spelling Bee', 'Word Game Arabic']
  },
  {
    sourceKey: 'DYN-JUN-03',
    serialNo: '03',
    teamId: 'team-2',
    teamName: 'Dynamos',
    category: 'Junior',
    pdfName: 'Rayyan Razi',
    sourcePage: 14,
    onStage: ['Elocution English', 'Quiz', 'Mappila Pattu', 'Poem Recitation (Arabic)', 'Imla'],
    offStage: ['Book Test', 'Caption Writing', 'Maths Relay', 'Essay Arabic', 'Essay English', 'Spelling Bee']
  },
  {
    sourceKey: 'DYN-JUN-04',
    serialNo: '04',
    teamId: 'team-2',
    teamName: 'Dynamos',
    category: 'Junior',
    pdfName: 'Aflah A.K',
    sourcePage: 14,
    onStage: ['Tarteel', 'Elocution Malayalam', 'Elocution Arabic', 'Ibarath Reading', 'Imla'],
    offStage: ['Essay Malayalam', 'Water Colouring', 'Handwriting Arabic', 'Caption Writing', 'Essay Arabic', 'Word Game Arabic']
  },
  {
    sourceKey: 'DYN-JUN-05',
    serialNo: '05',
    teamId: 'team-2',
    teamName: 'Dynamos',
    category: 'Junior',
    pdfName: 'Athif',
    sourcePage: 14,
    onStage: ['Madh Song', 'Swarf Test', 'Mappila Pattu', 'Ibarath Reading', 'Poem Recitation (Arabic)'],
    offStage: ['Essay Malayalam', 'Poem Malayalam']
  },
  {
    sourceKey: 'DYN-JUN-06',
    serialNo: '06',
    teamId: 'team-2',
    teamName: 'Dynamos',
    category: 'Junior',
    pdfName: 'Uvais',
    sourcePage: 14,
    onStage: ['Tarteel', 'Elocution Malayalam'],
    offStage: ['Water Colouring']
  },
  {
    sourceKey: 'DYN-JUN-07',
    serialNo: '07',
    teamId: 'team-2',
    teamName: 'Dynamos',
    category: 'Junior',
    pdfName: 'Ahnaf',
    sourcePage: 14,
    onStage: ['Madh Song', 'Quiz'],
    offStage: ['Pencil Drawing', 'Handwriting Arabic', 'Caption Writing']
  },
  {
    sourceKey: 'DYN-JUN-08',
    serialNo: '08',
    teamId: 'team-2',
    teamName: 'Dynamos',
    category: 'Junior',
    pdfName: 'Zayan',
    sourcePage: 14,
    onStage: ['Elocution Arabic', 'Swarf Test'],
    offStage: ['Pencil Drawing', 'Handwriting Arabic', 'Essay Arabic']
  },

  // =========================================================================
  // TEAM 02 – DYNAMOS · SENIOR (+2, DEGREE) — Page 15 (6 students)
  // =========================================================================
  {
    sourceKey: 'DYN-SEN-01',
    serialNo: '01',
    teamId: 'team-2',
    teamName: 'Dynamos',
    category: 'Senior',
    pdfName: 'Hashim',
    sourcePage: 15,
    onStage: ['Elocution English', 'Mushaira Alfiya', 'Dua Recitation', 'Quiz', 'Thadrees', 'Extempore Malayalam'],
    offStage: ['Essay Arabic', 'Poem Arabic', 'Translation Arabic – Malayalam', 'Slogan Writing Malayalam', 'Calligraphy Arabic', 'Pencil Drawing']
  },
  {
    sourceKey: 'DYN-SEN-02',
    serialNo: '02',
    teamId: 'team-2',
    teamName: 'Dynamos',
    category: 'Senior',
    pdfName: 'Irfan Edayyur',
    sourcePage: 15,
    onStage: ['Elocution Malayalam', 'Elocution Arabic', 'Madh Song', 'Quiz', 'Thadrees', 'Extempore Malayalam'],
    offStage: ['Essay Malayalam', 'Essay Arabic', 'Poem Malayalam', 'Slogan Writing Malayalam', 'Calligraphy Arabic', 'Pencil Drawing']
  },
  {
    sourceKey: 'DYN-SEN-03',
    serialNo: '03',
    teamId: 'team-2',
    teamName: 'Dynamos',
    category: 'Senior',
    pdfName: 'Hussain',
    sourcePage: 15,
    onStage: ['Tarteel', 'Elocution English', 'Quiz'],
    offStage: ['Translation English – Malayalam', 'Slogan Writing Malayalam', 'Essay English', 'Pencil Drawing']
  },
  {
    sourceKey: 'DYN-SEN-04',
    serialNo: '04',
    teamId: 'team-2',
    teamName: 'Dynamos',
    category: 'Senior',
    pdfName: 'Aslam Sha',
    sourcePage: 15,
    onStage: ['Tarteel', 'Elocution Arabic', 'Mushaira Alfiya', 'Madh Song', 'Dua Recitation'],
    offStage: ['Translation English – Malayalam', 'Essay English']
  },
  {
    sourceKey: 'DYN-SEN-05',
    serialNo: '05',
    teamId: 'team-2',
    teamName: 'Dynamos',
    category: 'Senior',
    pdfName: 'Shammas',
    sourcePage: 15,
    onStage: ['Elocution Malayalam', 'Elocution Arabic', 'Quiz', 'Thadrees', 'Extempore Malayalam'],
    offStage: ['Essay Malayalam', 'Essay Arabic', 'Poem Malayalam', 'Poem Arabic', 'Translation English – Malayalam', 'Translation Arabic – Malayalam', 'Slogan Writing Malayalam']
  },
  {
    sourceKey: 'DYN-SEN-06',
    serialNo: '06',
    teamId: 'team-2',
    teamName: 'Dynamos',
    category: 'Senior',
    pdfName: 'Husain Shinaf',
    sourcePage: 15,
    onStage: ['Tarteel', 'Elocution Malayalam', 'Madh Song', 'Quiz'],
    offStage: ['Essay Malayalam', 'Poem Malayalam', 'Poem Arabic', 'Translation English – Malayalam', 'Translation Arabic – Malayalam', 'Essay English', 'Calligraphy Arabic']
  }
];

export const PDF_GENERAL_ALLOCATIONS = [
  // =========================================================================
  // TEAM 01 – DAZZLERS · GENERAL PROGRAMMES — Pages 9–10 (23 members, 9 marked, 34 entries)
  // =========================================================================
  { sourceKey: 'DAZ-GEN-01', serialNo: '01', teamId: 'team-1', teamName: 'Dazzlers', category: 'Senior', pdfName: 'Noufal', sourcePage: 9, programmes: ['Spot Magazine', 'Group Song', 'Nasheeda', 'Moulid Parayanam', 'Qaseeda Parayanam', 'Qawwali', 'Mappilapattu Rachana', "Musha'ara", 'Malappattu', 'Vayal', 'Ideal Speech', 'Collage', 'Khutba'] },
  { sourceKey: 'DAZ-GEN-02', serialNo: '02', teamId: 'team-1', teamName: 'Dazzlers', category: 'Senior', pdfName: 'Hassan', sourcePage: 9, programmes: [] },
  { sourceKey: 'DAZ-GEN-03', serialNo: '03', teamId: 'team-1', teamName: 'Dazzlers', category: 'Senior', pdfName: 'Binyamin', sourcePage: 9, programmes: ['Vayal', 'Ideal Speech', 'Khutba'] },
  { sourceKey: 'DAZ-GEN-04', serialNo: '04', teamId: 'team-1', teamName: 'Dazzlers', category: 'Senior', pdfName: 'Sinan', sourcePage: 9, programmes: [] },
  { sourceKey: 'DAZ-GEN-05', serialNo: '05', teamId: 'team-1', teamName: 'Dazzlers', category: 'Senior', pdfName: 'Sulthan', sourcePage: 9, programmes: ['Nasheeda', 'Moulid Parayanam', 'Qaseeda Parayanam', 'Mappilapattu Rachana', "Musha'ara", 'Malappattu', 'Vayal', 'Ideal Speech', 'Khutba'] },
  { sourceKey: 'DAZ-GEN-06', serialNo: '06', teamId: 'team-1', teamName: 'Dazzlers', category: 'Senior', pdfName: 'Rizwan', sourcePage: 9, programmes: ['Spot Magazine', 'Collage'] },
  { sourceKey: 'DAZ-GEN-07', serialNo: '07', teamId: 'team-1', teamName: 'Dazzlers', category: 'Junior', pdfName: 'Razeen', sourcePage: 9, programmes: [] },
  { sourceKey: 'DAZ-GEN-08', serialNo: '08', teamId: 'team-1', teamName: 'Dazzlers', category: 'Junior', pdfName: 'Midlaj Kadampuzha', sourcePage: 9, programmes: [] },
  { sourceKey: 'DAZ-GEN-09', serialNo: '09', teamId: 'team-1', teamName: 'Dazzlers', category: 'Junior', pdfName: 'Aflah Tirur', sourcePage: 9, programmes: ['Mappilapattu Rachana', 'Talk Master Arabic'] },
  { sourceKey: 'DAZ-GEN-10', serialNo: '10', teamId: 'team-1', teamName: 'Dazzlers', category: 'Junior', pdfName: 'Fakih', sourcePage: 9, programmes: [] },
  { sourceKey: 'DAZ-GEN-11', serialNo: '11', teamId: 'team-1', teamName: 'Dazzlers', category: 'Junior', pdfName: 'Anshid T', sourcePage: 9, programmes: ['Talk Master Arabic'] },
  { sourceKey: 'DAZ-GEN-12', serialNo: '12', teamId: 'team-1', teamName: 'Dazzlers', category: 'Junior', pdfName: 'Nihal', sourcePage: 9, programmes: [] },
  { sourceKey: 'DAZ-GEN-13', serialNo: '13', teamId: 'team-1', teamName: 'Dazzlers', category: 'Sub Junior', pdfName: 'Rifaee', sourcePage: 9, programmes: ['Group Song', 'Qawwali'] },
  { sourceKey: 'DAZ-GEN-14', serialNo: '14', teamId: 'team-1', teamName: 'Dazzlers', category: 'Sub Junior', pdfName: 'Abdul Nasar', sourcePage: 9, programmes: [] },
  { sourceKey: 'DAZ-GEN-15', serialNo: '15', teamId: 'team-1', teamName: 'Dazzlers', category: 'Sub Junior', pdfName: 'Sayyid Dilbar', sourcePage: 9, programmes: ['Talk Master Arabic'] },
  { sourceKey: 'DAZ-GEN-16', serialNo: '16', teamId: 'team-1', teamName: 'Dazzlers', category: 'Sub Junior', pdfName: 'Ali Akbar', sourcePage: 9, programmes: [] },
  { sourceKey: 'DAZ-GEN-17', serialNo: '17', teamId: 'team-1', teamName: 'Dazzlers', category: 'Sub Junior', pdfName: 'Subhan', sourcePage: 9, programmes: [] },
  { sourceKey: 'DAZ-GEN-18', serialNo: '18', teamId: 'team-1', teamName: 'Dazzlers', category: 'Sub Junior', pdfName: 'Yaseen', sourcePage: 10, programmes: ['Talk Master Arabic'] },
  { sourceKey: 'DAZ-GEN-19', serialNo: '19', teamId: 'team-1', teamName: 'Dazzlers', category: 'Sub Junior', pdfName: 'Fasil', sourcePage: 10, programmes: [] },
  { sourceKey: 'DAZ-GEN-20', serialNo: '20', teamId: 'team-1', teamName: 'Dazzlers', category: 'Junior', pdfName: 'Anshid', sourcePage: 10, programmes: [] },
  { sourceKey: 'DAZ-GEN-21', serialNo: '21', teamId: 'team-1', teamName: 'Dazzlers', category: 'Sub Junior', pdfName: 'Touheed', sourcePage: 10, programmes: [] },
  { sourceKey: 'DAZ-GEN-22', serialNo: '22', teamId: 'team-1', teamName: 'Dazzlers', category: 'Sub Junior', pdfName: 'Ziyad', sourcePage: 10, programmes: [] },
  { sourceKey: 'DAZ-GEN-23', serialNo: '23', teamId: 'team-1', teamName: 'Dazzlers', category: 'Sub Junior', pdfName: 'Farhan', sourcePage: 10, programmes: [] },

  // =========================================================================
  // TEAM 02 – DYNAMOS · GENERAL PROGRAMMES — Pages 16–17 (23 members, 14 marked, 35 entries)
  // =========================================================================
  { sourceKey: 'DYN-GEN-01', serialNo: '01', teamId: 'team-2', teamName: 'Dynamos', category: 'Senior', pdfName: 'Hashim', sourcePage: 16, programmes: ['Spot Magazine', 'Ideal Speech'] },
  { sourceKey: 'DYN-GEN-02', serialNo: '02', teamId: 'team-2', teamName: 'Dynamos', category: 'Senior', pdfName: 'Irfan Edayyur', sourcePage: 16, programmes: ['Spot Magazine', 'Vayal', 'Ideal Speech', 'Collage', 'Khutba'] },
  { sourceKey: 'DYN-GEN-03', serialNo: '03', teamId: 'team-2', teamName: 'Dynamos', category: 'Senior', pdfName: 'Hussain', sourcePage: 16, programmes: ['Khutba'] },
  { sourceKey: 'DYN-GEN-04', serialNo: '04', teamId: 'team-2', teamName: 'Dynamos', category: 'Senior', pdfName: 'Aslam Sha', sourcePage: 16, programmes: ["Musha'ara", 'Khutba'] },
  { sourceKey: 'DYN-GEN-05', serialNo: '05', teamId: 'team-2', teamName: 'Dynamos', category: 'Junior', pdfName: 'Midlaj Manoor', sourcePage: 16, programmes: ['Qaseeda Parayanam', 'Mappilapattu Rachana', 'Vayal'] },
  { sourceKey: 'DYN-GEN-06', serialNo: '06', teamId: 'team-2', teamName: 'Dynamos', category: 'Senior', pdfName: 'Shammas', sourcePage: 16, programmes: ['Mappilapattu Rachana', 'Ideal Speech'] },
  { sourceKey: 'DYN-GEN-07', serialNo: '07', teamId: 'team-2', teamName: 'Dynamos', category: 'Junior', pdfName: 'Sahal', sourcePage: 16, programmes: ['Collage', 'Khutba'] },
  { sourceKey: 'DYN-GEN-08', serialNo: '08', teamId: 'team-2', teamName: 'Dynamos', category: 'Senior', pdfName: 'Husain Shinaf', sourcePage: 16, programmes: ['Nasheeda', 'Moulid Parayanam', "Musha'ara", 'Malappattu', 'Vayal', 'Talk Master Arabic'] },
  { sourceKey: 'DYN-GEN-09', serialNo: '09', teamId: 'team-2', teamName: 'Dynamos', category: 'Junior', pdfName: 'Rayyan Razi', sourcePage: 16, programmes: ['Talk Master Arabic'] },
  { sourceKey: 'DYN-GEN-10', serialNo: '10', teamId: 'team-2', teamName: 'Dynamos', category: 'Junior', pdfName: 'Athif', sourcePage: 16, programmes: ['Group Song', 'Nasheeda', 'Moulid Parayanam', 'Qaseeda Parayanam', 'Qawwali', 'Mappilapattu Rachana', 'Malappattu'] },
  { sourceKey: 'DYN-GEN-11', serialNo: '11', teamId: 'team-2', teamName: 'Dynamos', category: 'Junior', pdfName: 'Aflah A.K', sourcePage: 16, programmes: ['Talk Master Arabic'] },
  { sourceKey: 'DYN-GEN-12', serialNo: '12', teamId: 'team-2', teamName: 'Dynamos', category: 'Junior', pdfName: 'Uvais', sourcePage: 16, programmes: ['Qawwali'] },
  { sourceKey: 'DYN-GEN-13', serialNo: '13', teamId: 'team-2', teamName: 'Dynamos', category: 'Sub Junior', pdfName: 'Sinan Edakkara', sourcePage: 16, programmes: ['Talk Master Arabic'] },
  { sourceKey: 'DYN-GEN-14', serialNo: '14', teamId: 'team-2', teamName: 'Dynamos', category: 'Sub Junior', pdfName: 'Abdul Haq', sourcePage: 16, programmes: ['Group Song'] },
  { sourceKey: 'DYN-GEN-15', serialNo: '15', teamId: 'team-2', teamName: 'Dynamos', category: 'Sub Junior', pdfName: 'Thahir', sourcePage: 16, programmes: [] },
  { sourceKey: 'DYN-GEN-16', serialNo: '16', teamId: 'team-2', teamName: 'Dynamos', category: 'Sub Junior', pdfName: 'Shidan', sourcePage: 16, programmes: [] },
  { sourceKey: 'DYN-GEN-17', serialNo: '17', teamId: 'team-2', teamName: 'Dynamos', category: 'Junior', pdfName: 'Ahnaf', sourcePage: 16, programmes: [] },
  { sourceKey: 'DYN-GEN-18', serialNo: '18', teamId: 'team-2', teamName: 'Dynamos', category: 'Sub Junior', pdfName: 'Rizwan', sourcePage: 17, programmes: [] },
  { sourceKey: 'DYN-GEN-19', serialNo: '19', teamId: 'team-2', teamName: 'Dynamos', category: 'Sub Junior', pdfName: 'Shaheen', sourcePage: 17, programmes: [] },
  { sourceKey: 'DYN-GEN-20', serialNo: '20', teamId: 'team-2', teamName: 'Dynamos', category: 'Sub Junior', pdfName: 'Nusaif', sourcePage: 17, programmes: [] },
  { sourceKey: 'DYN-GEN-21', serialNo: '21', teamId: 'team-2', teamName: 'Dynamos', category: 'Junior', pdfName: 'Zayan', sourcePage: 17, programmes: [] },
  { sourceKey: 'DYN-GEN-22', serialNo: '22', teamId: 'team-2', teamName: 'Dynamos', category: 'Sub Junior', pdfName: 'Toufeeq', sourcePage: 17, programmes: [] },
  { sourceKey: 'DYN-GEN-23', serialNo: '23', teamId: 'team-2', teamName: 'Dynamos', category: 'Sub Junior', pdfName: 'Faizan', sourcePage: 17, programmes: [] }
];

// Official Page 18 Data Verification Flags — Never silently resolved
export const PDF_VERIFICATION_FLAGS = [
  {
    id: 'FLAG-IBARATH-DYN-SUB-07',
    flagType: 'HANDWRITTEN_MARGIN_ITEM',
    severity: 'PENDING_CONFIRMATION',
    title: 'Handwritten "Ibarath Reading" — Thahir (Dynamos Sub Junior 07)',
    teamId: 'team-2',
    teamName: 'Dynamos',
    category: 'Sub Junior',
    pdfName: 'Thahir',
    serialNo: '07',
    proposedProgrammeName: 'Ibarath Reading',
    proposedProgrammeType: 'ON_STAGE',
    sourcePage: 12,
    description: 'Handwritten "Ibarath Reading" is noted in the source margin for Thahir (07), but does not appear in the typed ON STAGE list. Not added until confirmed by Admin/Convener.',
    status: 'PENDING',
    resolution: null,
    resolvedBy: null,
    resolvedAt: null
  },
  {
    id: 'FLAG-IBARATH-DYN-SUB-08',
    flagType: 'HANDWRITTEN_MARGIN_ITEM',
    severity: 'PENDING_CONFIRMATION',
    title: 'Handwritten "Ibarath Reading" — Abdul Haq (Dynamos Sub Junior 08)',
    teamId: 'team-2',
    teamName: 'Dynamos',
    category: 'Sub Junior',
    pdfName: 'Abdul Haq',
    serialNo: '08',
    proposedProgrammeName: 'Ibarath Reading',
    proposedProgrammeType: 'ON_STAGE',
    sourcePage: 12,
    description: 'Handwritten "Ibarath Reading" is noted in the source margin for Abdul Haq (08), but does not appear in the typed ON STAGE list. Not added until confirmed by Admin/Convener.',
    status: 'PENDING',
    resolution: null,
    resolvedBy: null,
    resolvedAt: null
  },
  {
    sourceKey: 'DYN-SUB-09',
    id: 'FLAG-IBARATH-DYN-SUB-09',
    flagType: 'HANDWRITTEN_MARGIN_ITEM',
    severity: 'PENDING_CONFIRMATION',
    title: 'Handwritten "Ibarath Reading" — Sinan Edakkara (Dynamos Sub Junior 09)',
    teamId: 'team-2',
    teamName: 'Dynamos',
    category: 'Sub Junior',
    pdfName: 'Sinan Edakkara',
    serialNo: '09',
    proposedProgrammeName: 'Ibarath Reading',
    proposedProgrammeType: 'ON_STAGE',
    sourcePage: 13,
    description: 'Handwritten "Ibarath Reading" is noted in the source margin for Sinan Edakkara (09), but does not appear in the typed ON STAGE list. Not added until confirmed by Admin/Convener.',
    status: 'PENDING',
    resolution: null,
    resolvedBy: null,
    resolvedAt: null
  },
  {
    id: 'FLAG-NAMING-MUSHAIRA',
    flagType: 'PROGRAMME_NAMING_DIFFERENCE',
    severity: 'REVIEW_REQUIRED',
    title: 'Programme Naming Difference: Mushaira Aliya (Dazzlers) vs Mushaira Alfiya (Dynamos)',
    teamId: 'BOTH',
    teamName: 'Dazzlers / Dynamos',
    category: 'Senior',
    programmeType: 'ON_STAGE',
    variantA: { teamId: 'team-1', teamName: 'Dazzlers', name: 'Mushaira Aliya' },
    variantB: { teamId: 'team-2', teamName: 'Dynamos', name: 'Mushaira Alfiya' },
    sourcePage: 18,
    description: 'Dazzlers sheet lists "Mushaira Aliya" (Binyamin, Sulthan); Dynamos sheet lists "Mushaira Alfiya" (Hashim, Aslam Sha). Preserved separately as supplied until confirmed.',
    status: 'PENDING',
    resolution: null,
    resolvedBy: null,
    resolvedAt: null
  },
  {
    id: 'FLAG-NAMING-THAREES',
    flagType: 'PROGRAMME_NAMING_DIFFERENCE',
    severity: 'REVIEW_REQUIRED',
    title: 'Programme Naming Difference: Tharees (Dazzlers) vs Thadrees (Dynamos)',
    teamId: 'BOTH',
    teamName: 'Dazzlers / Dynamos',
    category: 'Senior',
    programmeType: 'ON_STAGE',
    variantA: { teamId: 'team-1', teamName: 'Dazzlers', name: 'Tharees' },
    variantB: { teamId: 'team-2', teamName: 'Dynamos', name: 'Thadrees' },
    sourcePage: 18,
    description: 'Dazzlers sheet lists "Tharees" (Binyamin, Sulthan); Dynamos sheet lists "Thadrees" (Hashim, Irfan Edayyur, Shammas). Preserved separately as supplied until confirmed.',
    status: 'PENDING',
    resolution: null,
    resolvedBy: null,
    resolvedAt: null
  },
  {
    id: 'FLAG-TOUHEED-ONSTAGE-NIL',
    flagType: 'EXPLICIT_NIL_ENTRY',
    severity: 'INFO_VERIFICATION',
    title: 'Touheed (Dazzlers Sub Junior 08) — ON STAGE marked as "Nil"',
    teamId: 'team-1',
    teamName: 'Dazzlers',
    category: 'Sub Junior',
    pdfName: 'Touheed',
    serialNo: '08',
    sourcePage: 4,
    description: 'Dazzlers Sub Junior Touheed (08) has ON STAGE explicitly listed as "Nil" (0 entries) and OFF STAGE as Spelling Bee (1 entry). Preserved exactly as supplied.',
    status: 'CONFIRMED_AS_IS',
    resolution: 'Preserved ON STAGE as Nil per Page 4 and Page 18 Verification Note #5',
    resolvedBy: 'Source Verification Rule',
    resolvedAt: null
  }
];

function normalizeToken(val) {
  return String(val || '')
    .toLowerCase()
    .replace(/\./g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function getCandidateAliases(student) {
  const aliases = new Set();
  const raw = String(student.name || '').trim();
  if (!raw) return aliases;

  aliases.add(normalizeToken(raw));

  // Extract parenthetical aliases e.g. "Midlaj P (Midlaj Kadampuzha)" -> "midlaj p", "midlaj kadampuzha"
  const parenMatch = raw.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
  if (parenMatch) {
    aliases.add(normalizeToken(parenMatch[1]));
    aliases.add(normalizeToken(parenMatch[2]));
  }

  // Honorific prefix removal (still multi-word/full-name scoped within Team + Category)
  if (raw.toLowerCase().startsWith('hafiz ')) {
    aliases.add(normalizeToken(raw.slice(6)));
  }

  return aliases;
}

/**
 * Match a PDF student record strictly using Student ID (if supplied) or Team + Category + Full/Alias Name.
 * NEVER matches on first name alone.
 * Flags minor spelling discrepancies (e.g. Nusaif vs Nusaih, Hussain vs Hafiz Hussan) for Manual Review.
 */
export function matchPdfStudentToDatabase(pdfEntry, dbStudents = [], confirmedNameOverrides = {}) {
  const targetTeamId = pdfEntry.teamId;
  const targetCat = normalizeCategoryName(pdfEntry.category, { migrateLegacy: true });
  const targetNormName = normalizeToken(pdfEntry.pdfName);

  // 1. Check if Admin/Convener already confirmed an override mapping for this sourceKey
  if (confirmedNameOverrides && confirmedNameOverrides[pdfEntry.sourceKey]) {
    const overrideStu = dbStudents.find(s => s.id === confirmedNameOverrides[pdfEntry.sourceKey]);
    if (overrideStu) {
      return {
        matched: true,
        matchType: 'MANUAL_CONFIRMED',
        student: overrideStu,
        confidence: 'CONFIRMED',
        reason: `Manually confirmed mapping from "${pdfEntry.pdfName}" to "${overrideStu.name}" (${overrideStu.id})`
      };
    }
  }

  // 2. Filter strictly by Team AND Category (never cross-team or cross-category)
  const scopedCandidates = dbStudents.filter(s => {
    const sTeam = s.teamId || '';
    const sCat = normalizeCategoryName(s.classCategory || s.category, { migrateLegacy: true });
    return sTeam === targetTeamId && sCat === targetCat;
  });

  // 3. Direct Primary ID match (if source entry carries studentId)
  if (pdfEntry.studentId) {
    const byId = dbStudents.find(s => s.id === pdfEntry.studentId);
    if (byId) {
      return {
        matched: true,
        matchType: 'PRIMARY_ID',
        student: byId,
        confidence: 'HIGH',
        reason: `Matched by Primary Student ID ${byId.id}`
      };
    }
  }

  // 4. Exact Name match within strict Team + Category scope
  const exactHits = scopedCandidates.filter(s => normalizeToken(s.name) === targetNormName);
  if (exactHits.length === 1) {
    return {
      matched: true,
      matchType: 'EXACT_TEAM_CAT_NAME',
      student: exactHits[0],
      confidence: 'HIGH',
      reason: `Exact match in ${pdfEntry.teamName} · ${targetCat}: ${exactHits[0].name} (${exactHits[0].id})`
    };
  }
  if (exactHits.length > 1) {
    return {
      matched: false,
      matchType: 'AMBIGUOUS_DUPLICATE',
      student: null,
      suggestedStudents: exactHits,
      confidence: 'LOW',
      reason: `Multiple candidates matched "${pdfEntry.pdfName}" inside ${pdfEntry.teamName} · ${targetCat}`
    };
  }

  // 5. Official Parenthetical / Honorific Alias match within strict Team + Category scope
  const aliasHits = scopedCandidates.filter(s => getCandidateAliases(s).has(targetNormName));
  if (aliasHits.length === 1) {
    return {
      matched: true,
      matchType: 'OFFICIAL_ALIAS_TEAM_CAT',
      student: aliasHits[0],
      confidence: 'HIGH',
      reason: `Matched official alias "${pdfEntry.pdfName}" -> "${aliasHits[0].name}" (${aliasHits[0].id}) in ${pdfEntry.teamName} · ${targetCat}`
    };
  }

  // 6. Minor Spelling Discrepancy Suggestions (e.g. Nusaif <-> Nusaih, Hussain <-> Hafiz Hussan)
  // Placed in Unmatched / Manual Review so Admin/Convener explicitly confirms without silent assumptions.
  const fuzzySuggestions = scopedCandidates.filter(s => {
    const sAliases = Array.from(getCandidateAliases(s));
    return sAliases.some(al => {
      if (Math.abs(al.length - targetNormName.length) > 3) return false;
      // Simple Levenshtein distance <= 2 check
      const a = al;
      const b = targetNormName;
      const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
      for (let j = 0; j <= b.length; j++) dp[0][j] = j;
      for (let i = 1; i <= a.length; i++) {
        for (let j = 1; j <= b.length; j++) {
          dp[i][j] = Math.min(
            dp[i - 1][j] + 1,
            dp[i][j - 1] + 1,
            dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
          );
        }
      }
      return dp[a.length][b.length] <= 2;
    });
  });

  return {
    matched: false,
    matchType: fuzzySuggestions.length > 0 ? 'SPELLING_REVIEW_REQUIRED' : 'UNMATCHED',
    student: null,
    suggestedStudents: fuzzySuggestions,
    confidence: 'REVIEW_REQUIRED',
    reason: fuzzySuggestions.length > 0
      ? `PDF spelling "${pdfEntry.pdfName}" differs slightly from DB record "${fuzzySuggestions.map(x => `${x.name} (${x.id})`).join(', ')}" — placed in Manual Review.`
      : `No student found for "${pdfEntry.pdfName}" in ${pdfEntry.teamName} · ${targetCat}.`
  };
}

/**
 * Build a complete dry-run Import Preview & Matching Verification Report
 * before writing anything to the central database / Firebase.
 */
export function buildProgrammeBookImportPreview(dbStudents = [], confirmedNameOverrides = {}) {
  const matchedStudents = [];
  const unmatchedRecords = [];
  const duplicateFirstNameChecks = [];

  // Track first-name occurrences across the PDF to verify zero cross-team collisions
  const firstNameBuckets = new Map();

  PDF_INDIVIDUAL_ALLOCATIONS.forEach(entry => {
    const firstWord = normalizeToken(entry.pdfName).split(' ')[0];
    if (!firstNameBuckets.has(firstWord)) firstNameBuckets.set(firstWord, []);
    firstNameBuckets.get(firstWord).push(entry);

    const matchRes = matchPdfStudentToDatabase(entry, dbStudents, confirmedNameOverrides);
    const generalRec = PDF_GENERAL_ALLOCATIONS.find(g =>
      g.teamId === entry.teamId &&
      normalizeToken(g.pdfName) === normalizeToken(entry.pdfName) &&
      normalizeCategoryName(g.category) === normalizeCategoryName(entry.category)
    );

    const recordSummary = {
      sourceKey: entry.sourceKey,
      serialNo: entry.serialNo,
      teamId: entry.teamId,
      teamName: entry.teamName,
      category: entry.category,
      pdfName: entry.pdfName,
      sourcePage: entry.sourcePage,
      onStageCount: entry.onStage.length,
      offStageCount: entry.offStage.length,
      generalCount: generalRec ? generalRec.programmes.length : 0,
      onStage: entry.onStage,
      offStage: entry.offStage,
      generalProgrammes: generalRec ? generalRec.programmes : [],
      generalSerialNo: generalRec ? generalRec.serialNo : null,
      onStageExplicitNil: Boolean(entry.onStageExplicitNil),
      flaggedMarginItem: entry.flaggedMarginItem || null,
      flaggedMarginNote: entry.flaggedMarginNote || null,
      matchResult: matchRes
    };

    if (matchRes.matched && matchRes.student) {
      matchedStudents.push({
        ...recordSummary,
        matchedStudentId: matchRes.student.id,
        matchedChestNo: matchRes.student.chestNo,
        matchedOfficialName: matchRes.student.name
      });
    } else {
      unmatchedRecords.push(recordSummary);
    }
  });

  // Summarize duplicate first names across teams/categories (e.g., Rizwan, Sinan, Anshid, etc.)
  firstNameBuckets.forEach((entries, firstName) => {
    if (entries.length > 1) {
      const resolvedIds = entries.map(e => {
        const m = matchPdfStudentToDatabase(e, dbStudents, confirmedNameOverrides);
        return {
          pdfName: e.pdfName,
          teamName: e.teamName,
          category: e.category,
          matchedStudentId: m.student?.id || 'PENDING_REVIEW',
          matchedOfficialName: m.student?.name || null
        };
      });
      duplicateFirstNameChecks.push({
        firstName,
        occurrences: resolvedIds
      });
    }
  });

  // Aggregate unique programmes that will be generated (strictly typed: ON_STAGE, OFF_STAGE, GENERAL)
  const programmeMap = new Map();
  const addProgPreview = (name, type, category, teamId, teamName, studentMatch) => {
    // Preserve team-specific naming differences from Page 18 (Mushaira Aliya vs Alfiya, Tharees vs Thadrees)
    const isTeamSpecificName =
      name === 'Mushaira Aliya' ||
      name === 'Mushaira Alfiya' ||
      name === 'Tharees' ||
      name === 'Thadrees';

    const scopeKey = type === 'GENERAL' ? 'BOTH' : (isTeamSpecificName ? teamId : 'BOTH');
    const key = `${type}::${category}::${scopeKey}::${name}`;

    if (!programmeMap.has(key)) {
      programmeMap.set(key, {
        key,
        officialName: name,
        programmeType: type,
        applicableCategory: category,
        teamScope: scopeKey,
        teamLabel: scopeKey === 'team-1' ? 'Dazzlers' : scopeKey === 'team-2' ? 'Dynamos' : 'All Teams',
        isTeamSpecificNaming: isTeamSpecificName,
        assignedCount: 0,
        unmatchedCount: 0
      });
    }
    const item = programmeMap.get(key);
    if (studentMatch.matched) item.assignedCount += 1;
    else item.unmatchedCount += 1;
  };

  PDF_INDIVIDUAL_ALLOCATIONS.forEach(entry => {
    const m = matchPdfStudentToDatabase(entry, dbStudents, confirmedNameOverrides);
    entry.onStage.forEach(pName => addProgPreview(pName, 'ON_STAGE', entry.category, entry.teamId, entry.teamName, m));
    entry.offStage.forEach(pName => addProgPreview(pName, 'OFF_STAGE', entry.category, entry.teamId, entry.teamName, m));
  });

  PDF_GENERAL_ALLOCATIONS.forEach(gEntry => {
    const indRec = PDF_INDIVIDUAL_ALLOCATIONS.find(i =>
      i.teamId === gEntry.teamId &&
      normalizeToken(i.pdfName) === normalizeToken(gEntry.pdfName) &&
      normalizeCategoryName(i.category) === normalizeCategoryName(gEntry.category)
    );
    const m = matchPdfStudentToDatabase(indRec || gEntry, dbStudents, confirmedNameOverrides);
    gEntry.programmes.forEach(pName => addProgPreview(pName, 'GENERAL', 'General', gEntry.teamId, gEntry.teamName, m));
  });

  const programmesSummary = Array.from(programmeMap.values());

  return {
    sourceDocument: PROGRAMME_BOOK_SOURCE_META.documentName,
    generatedAt: new Date().toISOString(),
    totals: {
      pdfStudentsListed: PDF_INDIVIDUAL_ALLOCATIONS.length,
      dbStudentsAvailable: dbStudents.length,
      matchedCount: matchedStudents.length,
      unmatchedCount: unmatchedRecords.length,
      flaggedNotesCount: PDF_VERIFICATION_FLAGS.length,
      totalProgrammesDetected: programmesSummary.length,
      onStageProgrammesCount: programmesSummary.filter(p => p.programmeType === 'ON_STAGE').length,
      offStageProgrammesCount: programmesSummary.filter(p => p.programmeType === 'OFF_STAGE').length,
      generalProgrammesCount: programmesSummary.filter(p => p.programmeType === 'GENERAL').length,
      totalOnStageEntries: PDF_INDIVIDUAL_ALLOCATIONS.reduce((acc, s) => acc + s.onStage.length, 0),
      totalOffStageEntries: PDF_INDIVIDUAL_ALLOCATIONS.reduce((acc, s) => acc + s.offStage.length, 0),
      totalGeneralEntries: PDF_GENERAL_ALLOCATIONS.reduce((acc, s) => acc + s.programmes.length, 0)
    },
    matchedStudents,
    unmatchedRecords,
    duplicateFirstNameChecks,
    flaggedNotes: PDF_VERIFICATION_FLAGS,
    programmesSummary
  };
}
