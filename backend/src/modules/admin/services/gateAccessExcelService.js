const ExcelJS = require('exceljs');

/**
 * Sanitize strings to prevent CSV/Excel formula injection (CWE-1236)
 */
function sanitizeCellValue(val) {
  if (val === null || val === undefined) return '';
  if (typeof val !== 'string') return val;

  const trimmed = val.trim();
  if (trimmed.length === 0) return '';

  const dangerousPrefixes = ['=', '+', '-', '@', '\t', '\r'];
  if (dangerousPrefixes.includes(trimmed[0])) {
    return `'${trimmed}`;
  }
  return trimmed;
}

/**
 * Styling Constants for Official Egyptian Space Agency branding
 */
const STYLES = {
  headerFill: {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF0B1E36' }, // Deep EGSA Navy
  },
  headerFont: {
    name: 'Segoe UI',
    size: 11,
    bold: true,
    color: { argb: 'FFFFFFFF' },
  },
  titleFill: {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF1A365D' },
  },
  titleFont: {
    name: 'Segoe UI',
    size: 14,
    bold: true,
    color: { argb: 'FFFFFFFF' },
  },
  subTitleFont: {
    name: 'Segoe UI',
    size: 10,
    italic: true,
    color: { argb: 'FFE2E8F0' },
  },
  incompleteHeaderFill: {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF9B2C2C' }, // Warning Crimson
  },
  scheduleHeaderFill: {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF1E3A8A' }, // Royal Blue
  },
  dataFont: {
    name: 'Segoe UI',
    size: 10,
    color: { argb: 'FF1A202C' },
  },
  zebraFill: {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFF8FAFC' },
  },
  borderThin: {
    top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
  },
  borderHeader: {
    top: { style: 'medium', color: { argb: 'FF0B1E36' } },
    left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    bottom: { style: 'medium', color: { argb: 'FF0B1E36' } },
    right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  },
};

/**
 * Generate Multi-sheet Gate Access Excel Workbook
 * Returns: Buffer
 */
async function generateGateAccessWorkbook(cadets = [], metadata = {}) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Egyptian Space Agency (EGSA) Space Academy';
  workbook.lastModifiedBy = metadata.adminName || 'EGSA Administrator';
  workbook.created = new Date();
  workbook.modified = new Date();

  const generatedDateStr = new Date().toLocaleString('en-US', {
    timeZone: 'Africa/Cairo',
    dateStyle: 'full',
    timeStyle: 'medium',
  });

  // Separate Complete vs Incomplete records
  const completeCadets = cadets.filter((c) => c.isComplete);
  const incompleteCadets = cadets.filter((c) => !c.isComplete);

  // =========================================================================
  // SHEET 1: Gate Access List
  // =========================================================================
  const sheet1 = workbook.addWorksheet('Gate Access List', {
    views: [{ state: 'frozen', ySplit: 5 }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });

  // Title Banner Rows
  sheet1.mergeCells('A1:T1');
  const titleCell = sheet1.getCell('A1');
  titleCell.value = 'EGYPTIAN SPACE AGENCY (EGSA) — SPACE ACADEMY';
  titleCell.fill = STYLES.titleFill;
  titleCell.font = STYLES.titleFont;
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
  sheet1.getRow(1).height = 28;

  sheet1.mergeCells('A2:T2');
  const subTitleCell = sheet1.getCell('A2');
  subTitleCell.value = `OFFICIAL COURSE-BASED STUDENT GATE ACCESS ROSTER  |  GENERATED: ${generatedDateStr} (Cairo Time)`;
  subTitleCell.fill = STYLES.titleFill;
  subTitleCell.font = STYLES.subTitleFont;
  subTitleCell.alignment = { horizontal: 'center', vertical: 'middle' };
  sheet1.getRow(2).height = 20;

  sheet1.mergeCells('A3:T3');
  const noteCell = sheet1.getCell('A3');
  noteCell.value =
    'NOTICE: This roster contains verified, accepted, and confirmed students authorized to attend scheduled training sessions at EGSA Space City. Official physical verification is conducted by Gate Security personnel.';
  noteCell.font = { name: 'Segoe UI', size: 9, italic: true, color: { argb: 'FF4A5568' } };
  noteCell.alignment = { horizontal: 'center', vertical: 'middle' };
  sheet1.getRow(3).height = 18;

  // Empty spacer row
  sheet1.getRow(4).height = 8;

  // Table Column Headers (Row 5)
  const sheet1Headers = [
    { header: '#', key: 'seq', width: 6 },
    { header: 'Student Full Name', key: 'fullName', width: 28 },
    { header: 'National ID Number', key: 'nationalId', width: 22 },
    { header: 'Mobile Phone', key: 'phone', width: 16 },
    { header: 'Email Address', key: 'email', width: 30 },
    { header: 'Date of Birth', key: 'dateOfBirth', width: 14 },
    { header: 'Residential Address', key: 'address', width: 24 },
    { header: 'University / Institution', key: 'university', width: 26 },
    { header: 'Faculty', key: 'faculty', width: 24 },
    { header: 'Department', key: 'department', width: 22 },
    { header: 'Course Name', key: 'courseName', width: 32 },
    { header: 'Course Code', key: 'courseCode', width: 16 },
    { header: 'Program', key: 'programName', width: 24 },
    { header: 'Cohort / Training Batch', key: 'cohortName', width: 28 },
    { header: 'Enrollment Date', key: 'enrollmentDate', width: 15 },
    { header: 'Course Start Date', key: 'courseStartDate', width: 16 },
    { header: 'Course End Date', key: 'courseEndDate', width: 16 },
    { header: 'Training Days', key: 'trainingDays', width: 20 },
    { header: 'Training Time', key: 'trainingTime', width: 18 },
    { header: 'Training Location / Site', key: 'trainingLocation', width: 32 },
  ];

  sheet1.getRow(5).values = sheet1Headers.map((h) => h.header);
  sheet1.getRow(5).height = 26;

  for (let colIdx = 1; colIdx <= sheet1Headers.length; colIdx++) {
    const cell = sheet1.getRow(5).getCell(colIdx);
    cell.fill = STYLES.headerFill;
    cell.font = STYLES.headerFont;
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border = STYLES.borderHeader;
    sheet1.getColumn(colIdx).width = sheet1Headers[colIdx - 1].width;
  }

  // Populate Data Rows
  let rowCursor = 6;
  cadets.forEach((c, idx) => {
    const row = sheet1.getRow(rowCursor);
    const isZebra = idx % 2 === 1;

    row.values = [
      idx + 1,
      sanitizeCellValue(c.fullName),
      String(c.nationalId || '').trim(), // National ID explicitly formatted as text
      sanitizeCellValue(c.phone),
      sanitizeCellValue(c.email),
      c.dobString || '—',
      sanitizeCellValue(c.address || 'Cairo, Egypt'),
      sanitizeCellValue(c.university),
      sanitizeCellValue(c.faculty),
      sanitizeCellValue(c.department || 'General'),
      sanitizeCellValue(c.courseName),
      sanitizeCellValue(c.courseCode),
      sanitizeCellValue(c.programName),
      sanitizeCellValue(c.cohortName),
      c.enrollmentDateString || '—',
      c.courseStartDateString || '—',
      c.courseEndDateString || '—',
      sanitizeCellValue(c.trainingDays),
      sanitizeCellValue(c.trainingTime),
      sanitizeCellValue(c.trainingLocation),
    ];

    row.height = 22;

    for (let colIdx = 1; colIdx <= sheet1Headers.length; colIdx++) {
      const cell = row.getCell(colIdx);
      cell.font = STYLES.dataFont;
      cell.border = STYLES.borderThin;
      cell.alignment = { vertical: 'middle', horizontal: colIdx === 1 || colIdx === 3 ? 'center' : 'left' };
      if (isZebra) cell.fill = STYLES.zebraFill;

      // Ensure National ID is stored with '@' (explicit text format) to preserve all 14 digits
      if (colIdx === 3) {
        cell.numFmt = '@';
      }
    }

    rowCursor++;
  });

  // Enable AutoFilter on Data Columns
  sheet1.autoFilter = {
    from: { row: 5, column: 1 },
    to: { row: Math.max(rowCursor - 1, 5), column: sheet1Headers.length },
  };

  // =========================================================================
  // SHEET 2: Session Schedule
  // =========================================================================
  const sheet2 = workbook.addWorksheet('Session Schedule', {
    views: [{ state: 'frozen', ySplit: 5 }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });

  sheet2.mergeCells('A1:L1');
  const s2Title = sheet2.getCell('A1');
  s2Title.value = 'EGYPTIAN SPACE AGENCY (EGSA) — TRAINING SESSIONS GATE SCHEDULE';
  s2Title.fill = STYLES.scheduleHeaderFill;
  s2Title.font = STYLES.titleFont;
  s2Title.alignment = { horizontal: 'center', vertical: 'middle' };
  sheet2.getRow(1).height = 28;

  sheet2.mergeCells('A2:L2');
  const s2Sub = sheet2.getCell('A2');
  s2Sub.value = 'DETAILED DATE-BY-DATE STUDENT ACCESS ROSTER FOR SECURITY VERIFICATION';
  s2Sub.fill = STYLES.scheduleHeaderFill;
  s2Sub.font = STYLES.subTitleFont;
  s2Sub.alignment = { horizontal: 'center', vertical: 'middle' };
  sheet2.getRow(2).height = 20;

  sheet2.mergeCells('A3:L3');
  const s2Note = sheet2.getCell('A3');
  s2Note.value =
    'Gate Security Personnel: Filter column G (Session Date) by today\'s date to see all students scheduled for entry today.';
  s2Note.font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: 'FF1E3A8A' } };
  s2Note.alignment = { horizontal: 'center', vertical: 'middle' };
  sheet2.getRow(3).height = 18;

  sheet2.getRow(4).height = 8;

  const sheet2Headers = [
    { header: '#', key: 'seq', width: 6 },
    { header: 'Student Name', key: 'studentName', width: 28 },
    { header: 'National ID Number', key: 'nationalId', width: 22 },
    { header: 'Course Name', key: 'courseName', width: 32 },
    { header: 'Cohort', key: 'cohort', width: 26 },
    { header: 'Session Title & Number', key: 'sessionTitle', width: 34 },
    { header: 'Session Date', key: 'sessionDate', width: 15 },
    { header: 'Session Day', key: 'sessionDay', width: 14 },
    { header: 'Start Time', key: 'startTime', width: 13 },
    { header: 'End Time', key: 'endTime', width: 13 },
    { header: 'Training Location / Site', key: 'location', width: 32 },
    { header: 'Instructor', key: 'instructor', width: 24 },
  ];

  sheet2.getRow(5).values = sheet2Headers.map((h) => h.header);
  sheet2.getRow(5).height = 26;

  for (let colIdx = 1; colIdx <= sheet2Headers.length; colIdx++) {
    const cell = sheet2.getRow(5).getCell(colIdx);
    cell.fill = STYLES.scheduleHeaderFill;
    cell.font = STYLES.headerFont;
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border = STYLES.borderHeader;
    sheet2.getColumn(colIdx).width = sheet2Headers[colIdx - 1].width;
  }

  let s2RowCursor = 6;
  let s2Seq = 1;

  cadets.forEach((c) => {
    const studentSessions = c.sessions && c.sessions.length > 0 ? c.sessions : [
      {
        sessionNumber: 1,
        title: 'Core Training Session',
        dateString: c.courseStartDateString,
        dayOfWeek: 'Scheduled Day',
        startTime: '10:00 AM',
        endTime: '03:00 PM',
        location: c.trainingLocation,
        instructor: c.instructorName,
      },
    ];

    studentSessions.forEach((s) => {
      const row = sheet2.getRow(s2RowCursor);
      const isZebra = s2Seq % 2 === 0;

      row.values = [
        s2Seq,
        sanitizeCellValue(c.fullName),
        String(c.nationalId || '').trim(),
        sanitizeCellValue(c.courseName),
        sanitizeCellValue(c.cohortName),
        sanitizeCellValue(`Session ${s.sessionNumber || '—'}: ${s.title || 'Training Lab'}`),
        s.dateString || '—',
        s.dayOfWeek || '—',
        s.startTime || '10:00 AM',
        s.endTime || '03:00 PM',
        sanitizeCellValue(s.location || c.trainingLocation),
        sanitizeCellValue(s.instructor || c.instructorName),
      ];

      row.height = 20;

      for (let colIdx = 1; colIdx <= sheet2Headers.length; colIdx++) {
        const cell = row.getCell(colIdx);
        cell.font = STYLES.dataFont;
        cell.border = STYLES.borderThin;
        cell.alignment = { vertical: 'middle', horizontal: [1, 3, 7, 8, 9, 10].includes(colIdx) ? 'center' : 'left' };
        if (isZebra) cell.fill = STYLES.zebraFill;
        if (colIdx === 3) cell.numFmt = '@';
      }

      s2RowCursor++;
      s2Seq++;
    });
  });

  sheet2.autoFilter = {
    from: { row: 5, column: 1 },
    to: { row: Math.max(s2RowCursor - 1, 5), column: sheet2Headers.length },
  };

  // =========================================================================
  // SHEET 3: Incomplete Records
  // =========================================================================
  const sheet3 = workbook.addWorksheet('Incomplete Records', {
    views: [{ state: 'frozen', ySplit: 5 }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });

  sheet3.mergeCells('A1:I1');
  const s3Title = sheet3.getCell('A1');
  s3Title.value = 'EGYPTIAN SPACE AGENCY (EGSA) — INCOMPLETE STUDENT RECORDS AUDIT';
  s3Title.fill = STYLES.incompleteHeaderFill;
  s3Title.font = STYLES.titleFont;
  s3Title.alignment = { horizontal: 'center', vertical: 'middle' };
  sheet3.getRow(1).height = 28;

  sheet3.mergeCells('A2:I2');
  const s3Sub = sheet3.getCell('A2');
  s3Sub.value = 'CONFIRMED ENROLLMENTS REQUIRING ADMINISTRATIVE INFORMATION COMPLETION';
  s3Sub.fill = STYLES.incompleteHeaderFill;
  s3Sub.font = STYLES.subTitleFont;
  s3Sub.alignment = { horizontal: 'center', vertical: 'middle' };
  sheet3.getRow(2).height = 20;

  sheet3.mergeCells('A3:I3');
  const s3Note = sheet3.getCell('A3');
  s3Note.value =
    'These students are confirmed to attend courses, but their profiles lack mandatory gate access information (e.g. National ID or Address). Admin must complete these fields in the student directory before submitting to security.';
  s3Note.font = { name: 'Segoe UI', size: 9, italic: true, color: { argb: 'FF9B2C2C' } };
  s3Note.alignment = { horizontal: 'center', vertical: 'middle' };
  sheet3.getRow(3).height = 18;

  sheet3.getRow(4).height = 8;

  const sheet3Headers = [
    { header: '#', key: 'seq', width: 6 },
    { header: 'Student Full Name', key: 'fullName', width: 28 },
    { header: 'National ID Number', key: 'nationalId', width: 22 },
    { header: 'Mobile Phone', key: 'phone', width: 16 },
    { header: 'Email Address', key: 'email', width: 30 },
    { header: 'Course Name', key: 'courseName', width: 32 },
    { header: 'Cohort', key: 'cohortName', width: 26 },
    { header: 'Missing or Invalid Required Fields', key: 'missingFields', width: 38 },
    { header: 'Required Admin Action', key: 'action', width: 34 },
  ];

  sheet3.getRow(5).values = sheet3Headers.map((h) => h.header);
  sheet3.getRow(5).height = 26;

  for (let colIdx = 1; colIdx <= sheet3Headers.length; colIdx++) {
    const cell = sheet3.getRow(5).getCell(colIdx);
    cell.fill = STYLES.incompleteHeaderFill;
    cell.font = STYLES.headerFont;
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border = STYLES.borderHeader;
    sheet3.getColumn(colIdx).width = sheet3Headers[colIdx - 1].width;
  }

  let s3RowCursor = 6;
  if (incompleteCadets.length === 0) {
    const emptyRow = sheet3.getRow(6);
    sheet3.mergeCells('A6:I6');
    const emptyCell = emptyRow.getCell(1);
    emptyCell.value = '✓ All confirmed student records are 100% complete and verified with no missing fields.';
    emptyCell.font = { name: 'Segoe UI', size: 11, bold: true, color: { argb: 'FF276749' } };
    emptyCell.alignment = { horizontal: 'center', vertical: 'middle' };
    emptyRow.height = 30;
  } else {
    incompleteCadets.forEach((c, idx) => {
      const row = sheet3.getRow(s3RowCursor);
      const isZebra = idx % 2 === 1;

      const missingText = c.missingFields && c.missingFields.length > 0 ? c.missingFields.join('; ') : 'Profile Incomplete';
      const actionText = `Update student profile in Students Directory -> [${c.fullName}]`;

      row.values = [
        idx + 1,
        sanitizeCellValue(c.fullName),
        String(c.nationalId || '').trim(),
        sanitizeCellValue(c.phone),
        sanitizeCellValue(c.email),
        sanitizeCellValue(c.courseName),
        sanitizeCellValue(c.cohortName),
        missingText,
        actionText,
      ];

      row.height = 24;

      for (let colIdx = 1; colIdx <= sheet3Headers.length; colIdx++) {
        const cell = row.getCell(colIdx);
        cell.font = STYLES.dataFont;
        cell.border = STYLES.borderThin;
        cell.alignment = { vertical: 'middle', horizontal: colIdx === 1 || colIdx === 3 ? 'center' : 'left' };
        if (colIdx === 8) {
          cell.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FFC53030' } };
        }
        if (isZebra) cell.fill = STYLES.zebraFill;
        if (colIdx === 3) cell.numFmt = '@';
      }

      s3RowCursor++;
    });
  }

  sheet3.autoFilter = {
    from: { row: 5, column: 1 },
    to: { row: Math.max(s3RowCursor - 1, 5), column: sheet3Headers.length },
  };

  // Compile and return XLSX buffer
  const buffer = await workbook.xlsx.writeBuffer();
  return buffer;
}

module.exports = {
  generateGateAccessWorkbook,
  sanitizeCellValue,
};
