import type { jsPDF } from 'jspdf';
import type { StatisticsTableProblem } from '../types';
import { DIAGRAM_STEP } from '../core/statistics';

const BORDER_LINE_WIDTH_MM = 0.3;
const BAR_GAP_MM = 3;
const AXIS_LINE_WIDTH_MM = 0.4;
const TICK_LABEL_GAP_MM = 2.2;
const CATEGORY_LABEL_GAP_MM = 2.5;

const LABEL_FONT_FACTOR = 0.55;
const MIN_LABEL_FONT_PT = 6;

/**
 * Ritar statistikuppgiftens tabell eller stapeldiagram inom en `width` ×
 * `height`-ruta vars övre vänstra hörn är (`x`, `y`) — samma princip som
 * drawCoordinateFigure/drawGeometryFigure, men bredare än hög (hela
 * kolumnbredden) i stället för kvadratisk, eftersom kategorinamn och staplar
 * behöver bredd snarare än höjd. Se DocumentLayoutMode 'statistics' i
 * pdf/layout.ts.
 */
export function drawStatisticsFigure(
  doc: jsPDF,
  problem: StatisticsTableProblem,
  x: number,
  y: number,
  width: number,
  height: number,
  fontSizePt: number,
): void {
  if (problem.direction === 'table') {
    drawTable(doc, problem, x, y, width, height, fontSizePt);
  } else {
    drawBarChart(doc, problem, x, y, width, height, fontSizePt);
  }
}

function drawTable(
  doc: jsPDF,
  problem: StatisticsTableProblem,
  x: number,
  y: number,
  width: number,
  height: number,
  fontSizePt: number,
): void {
  const rowCount = problem.categories.length + 1;
  const rowHeight = height / rowCount;
  const labelColWidth = width * 0.6;

  const labelFontPt = Math.max(fontSizePt * LABEL_FONT_FACTOR, MIN_LABEL_FONT_PT);
  doc.setDrawColor(0);
  doc.setLineWidth(BORDER_LINE_WIDTH_MM);
  doc.rect(x, y, width, height);
  doc.line(x + labelColWidth, y, x + labelColWidth, y + height);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(labelFontPt);
  const headerRowY = y + rowHeight;
  doc.line(x, headerRowY, x + width, headerRowY);
  doc.text('Kategori', x + 2, y + rowHeight / 2 + labelFontPt * 0.3);
  doc.text('Antal', x + labelColWidth + 2, y + rowHeight / 2 + labelFontPt * 0.3);

  doc.setFont('helvetica', 'normal');
  problem.categories.forEach((category, i) => {
    const rowTop = y + (i + 1) * rowHeight;
    const centerY = rowTop + rowHeight / 2 + labelFontPt * 0.3;
    if (i > 0) {
      doc.line(x, rowTop, x + width, rowTop);
    }
    doc.text(category, x + 2, centerY, { maxWidth: labelColWidth - 4 });
    doc.text(String(problem.counts[i]), x + labelColWidth + 2, centerY);
  });
}

function drawBarChart(
  doc: jsPDF,
  problem: StatisticsTableProblem,
  x: number,
  y: number,
  width: number,
  height: number,
  fontSizePt: number,
): void {
  const labelFontPt = Math.max(fontSizePt * LABEL_FONT_FACTOR, MIN_LABEL_FONT_PT);
  const labelFontMm = labelFontPt * 0.352778;

  const axisLabelWidth = 9;
  const chartLeft = x + axisLabelWidth;
  const chartBottom = y + height - labelFontMm - CATEGORY_LABEL_GAP_MM;
  const chartTop = y;
  const chartWidth = width - axisLabelWidth;
  const chartHeight = chartBottom - chartTop;

  const maxCount = Math.max(...problem.counts, DIAGRAM_STEP);
  const axisMax = Math.ceil(maxCount / DIAGRAM_STEP) * DIAGRAM_STEP + DIAGRAM_STEP;

  doc.setDrawColor(0);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(labelFontPt);

  // Hjälplinjer + y-axelns siffror, en per DIAGRAM_STEP — se DIAGRAM_STEP i
  // core/statistics.ts, som garanterar att staplarnas höjd alltid landar
  // exakt på en av dessa linjer.
  doc.setLineWidth(0.15);
  for (let v = 0; v <= axisMax; v += DIAGRAM_STEP) {
    const lineY = chartBottom - (v / axisMax) * chartHeight;
    doc.line(chartLeft, lineY, chartLeft + chartWidth, lineY);
    doc.text(String(v), chartLeft - TICK_LABEL_GAP_MM, lineY + labelFontMm * 0.3, {
      align: 'right',
    });
  }

  doc.setLineWidth(AXIS_LINE_WIDTH_MM);
  doc.line(chartLeft, chartTop, chartLeft, chartBottom);
  doc.line(chartLeft, chartBottom, chartLeft + chartWidth, chartBottom);

  const n = problem.categories.length;
  const barSlotWidth = chartWidth / n;
  const barWidth = barSlotWidth - BAR_GAP_MM;

  problem.categories.forEach((category, i) => {
    const count = problem.counts[i];
    const barHeight = (count / axisMax) * chartHeight;
    const barX = chartLeft + i * barSlotWidth + BAR_GAP_MM / 2;
    const barY = chartBottom - barHeight;
    // Fyllfärgen måste sättas om för VARJE stapel — doc.text() för
    // föregående stapels kategorinamn (se nedan) återställer annars
    // fyllfärgen till svart inför nästa doc.rect(..., 'FD').
    doc.setFillColor(90, 90, 90);
    doc.rect(barX, barY, barWidth, barHeight, 'FD');

    doc.text(category, barX + barWidth / 2, chartBottom + CATEGORY_LABEL_GAP_MM, {
      align: 'center',
      maxWidth: barSlotWidth,
    });
  });
}
