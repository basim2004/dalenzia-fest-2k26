/**
 * Student ID Card Verification Service
 * 
 * Official Template Compliance:
 * - Unique QR code encoding verification URL: https://dalenziafest.in/#verify?chest={chestNo}&id={studentId}
 * - Automated validation with jsQR ensuring zero decode failures
 * - Parses CSV and Firebase records into the 5 dynamic fields
 */

import QRCode from 'qrcode';
import jsQR from 'jsqr';
import { ID_CARD_CONFIG } from '../config/idCardConfig.js';

/**
 * Parse CSV text into student records
 * @param {string} csvText 
 * @returns {{ students: Array, summary: Object, warnings: Array, inactiveStudents: Array }}
 */
export function normalizeIdCardTeamName(val, teamId = '') {
  if (val && typeof val === 'object') {
    return normalizeIdCardTeamName(val.displayName || val.name || '', val.id || teamId);
  }
  const s = String(val || '').trim().toLowerCase();
  if (teamId === 'team-1' || s.includes('dazzler') || (s.includes('victoria') || s.includes('najmova')) || s === 'team 1') {
    return 'NAJMOVA';
  }
  if (teamId === 'team-2' || s.includes('dynamo') || (s.includes('phoenix') || s.includes('hikmora')) || s === 'team 2') {
    return 'HIKMORA';
  }
  return val ? String(val).trim() : 'HIKMORA';
}

export function parseRosterCsv(csvText) {
  if (!csvText || typeof csvText !== 'string') {
    throw new Error('CSV content is empty or invalid.');
  }

  const lines = csvText.trim().split(/\r?\n/).filter(line => line.trim().length > 0);
  if (lines.length < 2) {
    throw new Error('CSV must contain a header row and at least one student row.');
  }

  const headerCells = parseCsvLine(lines[0]);
  const colMap = {};
  headerCells.forEach((h, idx) => {
    colMap[normalizeHeader(h)] = idx;
  });

  const getVal = (cells, keyNames, fallback = '') => {
    for (const k of keyNames) {
      const idx = colMap[normalizeHeader(k)];
      if (idx !== undefined && cells[idx] !== undefined) {
        return cells[idx].trim();
      }
    }
    return fallback;
  };

  const students = [];
  const inactiveStudents = [];
  const warnings = [];
  const seenChestNos = new Map();
  const seenRegNos = new Map();

  for (let i = 1; i < lines.length; i++) {
    const cells = parseCsvLine(lines[i]);
    if (cells.length === 0 || cells.every(c => !c.trim())) continue;

    const studentId = getVal(cells, ['Student ID', 'StudentID', 'id', 'Registration No', 'Reg No'], `STU-${1000 + i}`);
    const chestNo = getVal(cells, ['Chest No', 'ChestNo', 'chest_no'], '');
    const fullName = getVal(cells, ['Full Name', 'FullName', 'Name', 'Student Name'], 'Candidate');
    const category = getVal(cells, ['Category', 'Class Category', 'ClassCategory'], 'Senior');
    const rawTeam = getVal(cells, ['Team', 'Team Name', 'Squad'], 'HIKMORA');
    const team = normalizeIdCardTeamName(rawTeam);
    const dob = getVal(cells, ['DOB', 'Date of Birth'], '');
    const institution = getVal(cells, ['Institution', 'School', 'Madrasa'], ID_CARD_CONFIG.festival.institution);
    const phone = getVal(cells, ['Phone', 'Mobile'], '');
    const email = getVal(cells, ['Email'], '');
    const eventsCount = parseInt(getVal(cells, ['Events Count', 'EventsCount', 'Events'], '0'), 10) || 0;
    const points = parseInt(getVal(cells, ['Points', 'Score'], '0'), 10) || 0;
    const status = getVal(cells, ['Status'], 'Active');

    const verificationUrl = ID_CARD_CONFIG.qr.formatUrl(chestNo, studentId);

    const record = {
      id: studentId,
      registrationNo: studentId,
      chestNo,
      fullName,
      category,
      team,
      dob,
      institution,
      phone,
      email,
      eventsCount,
      points,
      status: status.toLowerCase() === 'active' ? 'Active' : status,
      rowNumber: i + 1,
      verificationUrl,
      expectedQrPayload: verificationUrl
    };

    // Check Registration Number
    if (!studentId) {
      warnings.push({
        type: 'MISSING_REG_NO',
        studentId: '',
        name: fullName,
        message: `Row ${i + 1}: Missing Registration Number for candidate "${fullName}".`
      });
    } else {
      const normReg = studentId.toUpperCase().trim();
      if (seenRegNos.has(normReg)) {
        warnings.push({
          type: 'DUPLICATE_REG_NO',
          studentId,
          name: fullName,
          message: `Row ${i + 1}: Duplicate Registration Number "${studentId}" found (first seen on row ${seenRegNos.get(normReg)}).`
        });
      } else {
        seenRegNos.set(normReg, i + 1);
      }
    }

    if (!chestNo) {
      warnings.push({
        type: 'MISSING_CHEST_NO',
        studentId,
        name: fullName,
        message: `Row ${i + 1}: Missing Chest Number for candidate "${fullName}".`
      });
    } else {
      const normalizedChest = chestNo.toUpperCase().trim();
      if (seenChestNos.has(normalizedChest)) {
        warnings.push({
          type: 'DUPLICATE_CHEST_NO',
          chestNo,
          name: fullName,
          message: `Row ${i + 1}: Duplicate Chest No "${chestNo}" found (first seen on row ${seenChestNos.get(normalizedChest)}).`
        });
      } else {
        seenChestNos.set(normalizedChest, i + 1);
      }
    }

    if (!team || team.toLowerCase() === 'unassigned') {
      warnings.push({
        type: 'MISSING_TEAM',
        studentId,
        name: fullName,
        message: `Row ${i + 1}: Candidate "${fullName}" (${chestNo}) has no assigned Team.`
      });
    }

    if (record.status === 'Active') {
      students.push(record);
    } else {
      inactiveStudents.push(record);
    }
  }

  // Strictly sort active students by Registration Number using natural sorting
  students.sort((a, b) => {
    const regA = String(a.registrationNo || a.regNo || a.id || '').trim();
    const regB = String(b.registrationNo || b.regNo || b.id || '').trim();
    return regA.localeCompare(regB, undefined, { numeric: true, sensitivity: 'base' });
  });

  return {
    students,
    inactiveStudents,
    warnings,
    summary: {
      totalRows: lines.length - 1,
      activeCount: students.length,
      inactiveCount: inactiveStudents.length,
      warningCount: warnings.length
    }
  };
}

function parseCsvLine(line) {
  const result = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(cur);
      cur = '';
    } else {
      cur += char;
    }
  }
  result.push(cur);
  return result;
}

function normalizeHeader(str) {
  return String(str || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Generate QR Code Data URL (PNG)
 * @param {string} url 
 * @param {number} width 
 * @returns {Promise<string>}
 */
export async function generateQrDataUrl(url, width = 256) {
  return QRCode.toDataURL(url, {
    errorCorrectionLevel: ID_CARD_CONFIG.qr.errorCorrectionLevel,
    margin: ID_CARD_CONFIG.qr.margin,
    width,
    color: {
      dark: '#000000',
      light: '#FFFFFF'
    }
  });
}

/**
 * Verify a single QR payload using jsQR decoding
 * @param {string} payloadUrl 
 * @returns {Promise<{ success: boolean, decoded: string, match: boolean, error?: string }>}
 */
export async function verifyQrPayload(payloadUrl) {
  try {
    const qrData = QRCode.create(payloadUrl, {
      errorCorrectionLevel: ID_CARD_CONFIG.qr.errorCorrectionLevel,
      margin: ID_CARD_CONFIG.qr.margin
    });

    const size = qrData.modules.size;
    const scale = 8;
    const width = size * scale;
    const height = size * scale;
    const rgba = new Uint8ClampedArray(width * height * 4);

    for (let y = 0; y < height; y++) {
      const my = Math.floor(y / scale);
      for (let x = 0; x < width; x++) {
        const mx = Math.floor(x / scale);
        const isDark = qrData.modules.get(mx, my);
        const idx = (y * width + x) * 4;
        const color = isDark ? 0 : 255;
        rgba[idx] = color;
        rgba[idx + 1] = color;
        rgba[idx + 2] = color;
        rgba[idx + 3] = 255;
      }
    }

    const decoded = jsQR(rgba, width, height);
    if (!decoded) {
      return { success: false, decoded: null, match: false, error: 'jsQR could not find QR pattern.' };
    }

    const match = (decoded.data === payloadUrl);
    return {
      success: match,
      decoded: decoded.data,
      match,
      error: match ? null : `Payload mismatch. Expected: "${payloadUrl}", Decoded: "${decoded.data}"`
    };
  } catch (err) {
    return { success: false, decoded: null, match: false, error: err.message };
  }
}

/**
 * Verify all student QR codes with jsQR
 * @param {Array} students 
 */
export async function verifyAllStudentsQrs(students) {
  const failures = [];
  let verified = 0;

  for (const s of students) {
    const payload = s.verificationUrl || s.expectedQrPayload || ID_CARD_CONFIG.qr.formatUrl(s.chestNo, s.id);
    const result = await verifyQrPayload(payload);
    if (result.match) {
      verified++;
    } else {
      failures.push({
        studentId: s.id,
        chestNo: s.chestNo,
        name: s.fullName,
        expected: payload,
        error: result.error
      });
    }
  }

  return {
    total: students.length,
    verified,
    failed: failures.length,
    failures,
    zeroFailures: (failures.length === 0 && verified === students.length)
  };
}
