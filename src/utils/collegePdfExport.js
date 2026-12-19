import { jsPDF } from 'jspdf';

function formatCutoffCell(val, exam) {
  const num = Number(val || 0);
  if (!Number.isFinite(num) || num <= 0) return '-';
  if (exam === '12th') return `${num}%`;
  return num.toLocaleString('en-IN');
}

/**
 * Generates a formatted multi-page A4 Landscape PDF containing all exported colleges
 * from MongoDB with repeating headers, wrapped college names, and page footers.
 */
export function generateCollegeDatabasePdf({ colleges = [], scopeLabel = 'All Exams (Complete Database)' }) {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 297mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 210mm
  const marginX = 10;
  const contentWidth = pageWidth - marginX * 2; // 277mm

  // Columns sum to 277mm
  const cols = [
    { key: 'idx', label: '#', width: 12, align: 'center' },
    { key: 'name', label: 'College / Institute Name', width: 97, align: 'left' },
    { key: 'exam', label: 'Exam', width: 15, align: 'center' },
    { key: 'course', label: 'Course', width: 25, align: 'left' },
    { key: 'state', label: 'State', width: 33, align: 'left' },
    { key: 'General', label: 'General', width: 19, align: 'right' },
    { key: 'OBC', label: 'OBC', width: 19, align: 'right' },
    { key: 'EWS', label: 'EWS', width: 19, align: 'right' },
    { key: 'SC', label: 'SC', width: 19, align: 'right' },
    { key: 'ST', label: 'ST', width: 19, align: 'right' },
  ];

  const colPositions = [];
  let accX = marginX;
  for (const col of cols) {
    colPositions.push({ ...col, x: accX });
    accX += col.width;
  }

  const now = new Date();
  const dateStr = now.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timeStr = now.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const courseCounts = {};
  for (const c of colleges) {
    const course = c.course || 'Other';
    courseCounts[course] = (courseCounts[course] || 0) + 1;
  }
  const summaryParts = Object.entries(courseCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([k, v]) => `${k}: ${v}`)
    .join('  |  ');

  const drawCoverHeader = () => {
    doc.setFillColor(15, 23, 42); // #0F172A slate-900
    doc.roundedRect(marginX, 10, contentWidth, 24, 3, 3, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text('EDUFILLS CONTROL ROOM — COLLEGE CUTOFF DATABASE', marginX + 5, 18.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(203, 213, 225);
    doc.text(`Scope: ${scopeLabel}   •   Total Colleges: ${colleges.length}   •   Exported: ${dateStr}, ${timeStr}`, marginX + 5, 25);

    if (summaryParts) {
      doc.setFontSize(7.8);
      doc.setTextColor(110, 231, 183);
      doc.text(`Breakdown: ${summaryParts}`, marginX + 5, 30.5);
    }

    return 38;
  };

  const drawContinuationHeader = () => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);
    doc.text('Edufills Control Room — College Cutoff Database', marginX, 13);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(`${scopeLabel} (${colleges.length} records)`, pageWidth - marginX, 13, { align: 'right' });

    return 17;
  };

  const drawTableHeader = (yPos) => {
    doc.setFillColor(30, 41, 59); // #1E293B
    doc.rect(marginX, yPos, contentWidth, 8, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);

    for (const c of colPositions) {
      if (c.align === 'right') {
        doc.text(c.label, c.x + c.width - 2, yPos + 5.3, { align: 'right' });
      } else if (c.align === 'center') {
        doc.text(c.label, c.x + c.width / 2, yPos + 5.3, { align: 'center' });
      } else {
        doc.text(c.label, c.x + 2, yPos + 5.3);
      }
    }
    return yPos + 8;
  };

  let cursorY = drawCoverHeader();
  cursorY = drawTableHeader(cursorY);

  const bottomLimit = pageHeight - 14;
  const lineHeight = 3.8;

  for (let i = 0; i < colleges.length; i++) {
    const col = colleges[i];
    const exam = col.exam || 'NEET';

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);

    const nameLines = doc.splitTextToSize(String(col.name || 'Unnamed College'), cols[1].width - 4);
    const stateLines = doc.splitTextToSize(String(col.state || 'India'), cols[4].width - 3);
    const courseLines = doc.splitTextToSize(String(col.course || '-'), cols[3].width - 3);
    const maxLines = Math.max(nameLines.length, stateLines.length, courseLines.length, 1);
    const rowHeight = Math.max(6.8, maxLines * lineHeight + 2.6);

    if (cursorY + rowHeight > bottomLimit) {
      doc.addPage();
      cursorY = drawContinuationHeader();
      cursorY = drawTableHeader(cursorY);
    }

    if (i % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(marginX, cursorY, contentWidth, rowHeight, 'F');
    }

    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.15);
    doc.line(marginX, cursorY + rowHeight, marginX + contentWidth, cursorY + rowHeight);

    const textStartY = cursorY + 4.3;

    // 0: #
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(100, 116, 139);
    doc.text(String(i + 1), colPositions[0].x + colPositions[0].width / 2, textStartY, { align: 'center' });

    // 1: College Name
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(nameLines, colPositions[1].x + 2, textStartY);

    // 2: Exam
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(exam === '12th' ? 126 : 67, exam === '12th' ? 34 : 56, exam === '12th' ? 206 : 202);
    doc.text(String(exam), colPositions[2].x + colPositions[2].width / 2, textStartY, { align: 'center' });

    // 3: Course
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    doc.text(courseLines, colPositions[3].x + 1.5, textStartY);

    // 4: State
    doc.text(stateLines, colPositions[4].x + 1.5, textStartY);

    // 5..9: Category cutoffs
    const cats = ['General', 'OBC', 'EWS', 'SC', 'ST'];
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    cats.forEach((cat, cIdx) => {
      const pos = colPositions[5 + cIdx];
      const textVal = formatCutoffCell(col.cutoffs?.[cat], exam);
      doc.text(textVal, pos.x + pos.width - 2, textStartY, { align: 'right' });
    });

    cursorY += rowHeight;
  }

  // Page numbers footer on every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Edufills Official Database Archive • ${dateStr} ${timeStr}`,
      marginX,
      pageHeight - 6
    );
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - marginX, pageHeight - 6, {
      align: 'right',
    });
  }

  const isoDate = now.toISOString().slice(0, 10);
  const fileName = `Edufills_Colleges_Database_${isoDate}.pdf`;
  doc.save(fileName);
  return { fileName, totalPages, count: colleges.length };
}
