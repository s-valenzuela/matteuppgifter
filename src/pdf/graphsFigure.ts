import type { jsPDF } from 'jspdf';
import type { GraphsProblem } from '../types';

const AXIS_LINE_WIDTH_MM = 0.4;
const GRID_LINE_WIDTH_MM = 0.15;
const LINE_WIDTH_MM = 0.6;
const POINT_RADIUS_MM = 1.3;
const TICK_LABEL_GAP_MM = 2.2;
const AXIS_TITLE_GAP_MM = 2;
const Y_AXIS_NUMBER_WIDTH_MM = 9;
const LINE_LABEL_GAP_MM = 2;
/** Reserverad bredd till höger om rutnätet för en 'compare'-uppgifts två
 * linjeetiketter (t.ex. cyklisternas namn), se drawGraphsFigure. */
const LINE_LABEL_RESERVE_MM = 22;

const LABEL_FONT_FACTOR = 0.42;
const MIN_LABEL_FONT_PT = 5;
const AXIS_TITLE_FONT_FACTOR = 0.46;
const MIN_AXIS_TITLE_FONT_PT = 6;

/**
 * Ritar en grafuppgifts rutnät, axlar och linje(r) inom en `width` ×
 * `height`-ruta vars övre vänstra hörn är (`x`, `y`) — samma princip som
 * drawCoordinateFigure/drawStatisticsFigure, men rektangulär (inte
 * kvadratisk) eftersom axeletiketterna behöver egen plats i både sid- och
 * höjdled. `showAnswers` styr om de punkter eleven ska läsa av
 * (problem.highlightPoints) ritas ut — precis som drawCoordinateFigure bara
 * visar den utsatta punkten för 'read'-uppgifter, visas de här bara i facit.
 */
export function drawGraphsFigure(
  doc: jsPDF,
  problem: GraphsProblem,
  x: number,
  y: number,
  width: number,
  height: number,
  fontSizePt: number,
  showAnswers: boolean,
): void {
  const labelFontPt = Math.max(fontSizePt * LABEL_FONT_FACTOR, MIN_LABEL_FONT_PT);
  const labelFontMm = labelFontPt * 0.352778;
  const axisTitleFontPt = Math.max(fontSizePt * AXIS_TITLE_FONT_FACTOR, MIN_AXIS_TITLE_FONT_PT);
  const axisTitleFontMm = axisTitleFontPt * 0.352778;
  const isCompare = problem.lines.length > 1;

  const chartLeft = x + Y_AXIS_NUMBER_WIDTH_MM;
  const chartRight = x + width - (isCompare ? LINE_LABEL_RESERVE_MM : 0);
  const chartTop = y + axisTitleFontMm + AXIS_TITLE_GAP_MM;
  const chartBottom =
    y + height - (labelFontMm + TICK_LABEL_GAP_MM + axisTitleFontMm + AXIS_TITLE_GAP_MM);
  const chartWidth = chartRight - chartLeft;
  const chartHeight = chartBottom - chartTop;

  const toX = (v: number): number => chartLeft + (v / problem.xMax) * chartWidth;
  const toY = (v: number): number => chartBottom - (v / problem.yMax) * chartHeight;

  doc.setDrawColor(0);
  doc.setFillColor(0, 0, 0);

  // Y-axelns rubrik, ovanför rutnätet (ingen roterad text — samma
  // förenkling som drawStatisticsFigure).
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(axisTitleFontPt);
  doc.text(problem.yLabel, chartLeft, y + axisTitleFontMm, { align: 'left' });

  // X-axelns rubrik, centrerad under siffrorna.
  doc.text(problem.xLabel, (chartLeft + chartRight) / 2, y + height, {
    align: 'center',
  });

  doc.setFontSize(labelFontPt);

  // Tunna hjälplinjer för varje steg i båda led.
  doc.setLineWidth(GRID_LINE_WIDTH_MM);
  for (let v = 0; v <= problem.xMax; v++) {
    doc.line(toX(v), chartTop, toX(v), chartBottom);
  }
  for (let v = 0; v <= problem.yMax; v += problem.yStep) {
    doc.line(chartLeft, toY(v), chartRight, toY(v));
  }

  // Axlar och ram ritas tjockare, samma princip som drawCoordinateFigure.
  doc.setLineWidth(AXIS_LINE_WIDTH_MM);
  doc.line(chartLeft, chartTop, chartLeft, chartBottom);
  doc.line(chartLeft, chartBottom, chartRight, chartBottom);
  doc.rect(chartLeft, chartTop, chartWidth, chartHeight);

  for (let v = 0; v <= problem.xMax; v++) {
    doc.text(String(v), toX(v), chartBottom + TICK_LABEL_GAP_MM, { align: 'center' });
  }
  for (let v = 0; v <= problem.yMax; v += problem.yStep) {
    doc.text(String(v), chartLeft - TICK_LABEL_GAP_MM, toY(v) + labelFontMm * 0.3, {
      align: 'right',
    });
  }

  // Linjen/linjerna. Vid två linjer (jämförelseuppgifter) dras den andra
  // streckad så de går att skilja åt utan färg.
  doc.setLineWidth(LINE_WIDTH_MM);
  problem.lines.forEach((line, lineIndex) => {
    doc.setLineDashPattern(lineIndex === 1 ? [1.5, 1] : [], 0);
    for (let i = 0; i < line.points.length - 1; i++) {
      const a = line.points[i];
      const b = line.points[i + 1];
      doc.line(toX(a.x), toY(a.y), toX(b.x), toY(b.y));
    }
  });
  doc.setLineDashPattern([], 0);

  if (isCompare) {
    doc.setFontSize(labelFontPt);
    problem.lines.forEach((line) => {
      const last = line.points[line.points.length - 1];
      if (line.label) {
        doc.text(line.label, toX(last.x) + LINE_LABEL_GAP_MM, toY(last.y) + labelFontMm * 0.3, {
          maxWidth: LINE_LABEL_RESERVE_MM - LINE_LABEL_GAP_MM,
        });
      }
    });
  }

  if (!showAnswers) return;

  doc.setLineWidth(0.5);
  for (const point of problem.highlightPoints) {
    doc.circle(toX(point.x), toY(point.y), POINT_RADIUS_MM, 'FD');
  }
}
