import type { jsPDF } from 'jspdf';
import type { NumberLineProblem } from '../types';

const OUTLINE_LINE_WIDTH_MM = 0.4;
const GRID_LINE_WIDTH_MM = 0.25;
const MARK_LINE_WIDTH_MM = 0.5;
const ARC_LINE_WIDTH_MM = 0.3;
const ARC_DASH_MM = 1;

const TICK_MINOR_HEIGHT_MM = 1.4;
const TICK_MAJOR_HEIGHT_MM = 2.6;
const TICK_LABEL_GAP_MM = 2.6;
const START_MARK_RADIUS_MM = 1.6;
const ANSWER_MARK_RADIUS_MM = 1.3;

/** Etiketterna (tallinjens siffror, hundrutans tal) är medvetet mindre än
 * uppgiftens textstorlek, samma princip som LABEL_FONT_FACTOR i
 * geometryFigure.ts. Hundrutan har mindre marginal per cell och behöver
 * därför en lägre faktor än tallinjen. */
const LINE_LABEL_FONT_FACTOR = 0.55;
const CHART_LABEL_FONT_FACTOR = 0.42;
const MIN_LABEL_FONT_PT = 5;

/**
 * Ritar en tallinje- eller hundrutefigur, centrerad i en `size` × `size`-ruta
 * vars topp är `topY` — samma princip som drawGeometryFigure/drawClockFace.
 * `showAnswer` styr om svaret (och vägen dit) också ritas ut, för facit.
 */
export function drawNumberLineFigure(
  doc: jsPDF,
  problem: NumberLineProblem,
  centerX: number,
  topY: number,
  size: number,
  fontSizePt: number,
  showAnswer: boolean,
): void {
  doc.setDrawColor(0);
  doc.setFillColor(0, 0, 0);
  if (problem.figure === 'chart') {
    drawHundredChart(doc, problem, centerX, topY, size, fontSizePt, showAnswer);
  } else {
    drawNumberLine(doc, problem, centerX, topY, size, fontSizePt, showAnswer);
  }
}

/**
 * En vågrät tallinje från 0 till lineMax, med alla heltal markerade (korta
 * streck) och var femte tal utsatt (längre streck + siffra) — tätare
 * sifferutsättning hade blivit svårläst vid lineMax=30. Starttalet (a) ritas
 * som en ifylld prick; med showAnswer tillkommer en hoppbåge till svaret och
 * en ring vid svarets position.
 */
function drawNumberLine(
  doc: jsPDF,
  problem: NumberLineProblem,
  centerX: number,
  topY: number,
  size: number,
  fontSizePt: number,
  showAnswer: boolean,
): void {
  const lineMax = problem.lineMax ?? 20;
  const lineMin = problem.lineMin ?? 0;
  const span = lineMax - lineMin;
  const labelFontPt = Math.max(fontSizePt * LINE_LABEL_FONT_FACTOR, MIN_LABEL_FONT_PT);
  const lineY = topY + size * 0.45;
  const left = centerX - size / 2;
  const right = centerX + size / 2;
  const unitMm = size / span;
  const toX = (n: number): number => left + (n - lineMin) * unitMm;

  doc.setLineWidth(OUTLINE_LINE_WIDTH_MM);
  doc.line(left, lineY, right, lineY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(labelFontPt);
  for (let n = lineMin; n <= lineMax; n++) {
    const x = toX(n);
    const isMajor = n % 5 === 0;
    const tickHeight = isMajor ? TICK_MAJOR_HEIGHT_MM : TICK_MINOR_HEIGHT_MM;
    doc.line(x, lineY - tickHeight / 2, x, lineY + tickHeight / 2);
    if (isMajor) {
      doc.text(String(n), x, lineY + tickHeight / 2 + TICK_LABEL_GAP_MM, { align: 'center' });
    }
  }

  const startX = toX(problem.a);
  drawDisc(doc, startX, lineY, START_MARK_RADIUS_MM, true);

  if (showAnswer) {
    const answerX = toX(problem.answer);
    drawJumpArc(doc, startX, answerX, lineY, unitMm);
    drawDisc(doc, answerX, lineY, ANSWER_MARK_RADIUS_MM, false);
  }
}

function drawDisc(doc: jsPDF, x: number, y: number, radius: number, filled: boolean): void {
  doc.setLineWidth(MARK_LINE_WIDTH_MM);
  doc.circle(x, y, radius, filled ? 'FD' : 'D');
}

/**
 * En streckad båge ovanför linjen mellan starttalet och svaret, som ett spår
 * av hoppet eleven (eller facit) gör — bågens höjd skalas med hur långt
 * hoppet är, inom ett tak, så att korta och långa hopp ändå syns tydligt utan
 * att sticka ut ur figurrutan.
 */
function drawJumpArc(doc: jsPDF, fromX: number, toX: number, lineY: number, unitMm: number): void {
  const left = Math.min(fromX, toX);
  const right = Math.max(fromX, toX);
  const midX = (left + right) / 2;
  const archHeight = Math.min(Math.abs(toX - fromX) * 0.35, unitMm * 3);

  doc.setLineWidth(ARC_LINE_WIDTH_MM);
  doc.setLineDashPattern([ARC_DASH_MM, ARC_DASH_MM], 0);
  doc.lines(
    [
      [midX - left, -archHeight],
      [right - midX, archHeight],
    ],
    left,
    lineY,
    [1, 1],
    'S',
    false,
  );
  doc.setLineDashPattern([], 0);
}

/**
 * En hundraruta: talen 1–100 i ett 10×10 rutnät, rad för rad (1–10 överst,
 * 91–100 nederst) — samma uppställning som den klassiska svenska
 * läroboksfiguren. Starttalet (a) ringas in; med showAnswer ringas även
 * svaret in (mindre ring, så de går att skilja åt).
 */
function drawHundredChart(
  doc: jsPDF,
  problem: NumberLineProblem,
  centerX: number,
  topY: number,
  size: number,
  fontSizePt: number,
  showAnswer: boolean,
): void {
  const cols = 10;
  const rows = 10;
  const cell = size / cols;
  const left = centerX - size / 2;
  const labelFontPt = Math.max(fontSizePt * CHART_LABEL_FONT_FACTOR, MIN_LABEL_FONT_PT);

  doc.setLineWidth(GRID_LINE_WIDTH_MM);
  for (let r = 0; r <= rows; r++) {
    doc.line(left, topY + r * cell, left + size, topY + r * cell);
  }
  for (let c = 0; c <= cols; c++) {
    doc.line(left + c * cell, topY, left + c * cell, topY + size);
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(labelFontPt);
  for (let n = 1; n <= 100; n++) {
    const { x, y } = chartCellCenter(n, left, topY, cell);
    doc.text(String(n), x, y, { align: 'center', baseline: 'middle' });
  }

  markChartCell(doc, problem.a, left, topY, cell, cell * 0.4);
  if (showAnswer) {
    markChartCell(doc, problem.answer, left, topY, cell, cell * 0.28);
  }
}

/** Minsta marginal mellan en markeringscirkel och den inringade siffertexten. */
const MARK_TEXT_MARGIN_MM = 0.8;
/** En markeringscirkel får aldrig bli så stor att den rör vid grannrutorna. */
const MARK_MAX_CELL_FACTOR = 0.48;

function chartCellCenter(
  value: number,
  left: number,
  top: number,
  cell: number,
): { x: number; y: number } {
  const row = Math.floor((value - 1) / 10);
  const col = (value - 1) % 10;
  return { x: left + col * cell + cell / 2, y: top + row * cell + cell / 2 };
}

/**
 * Ringar in rutan för `value`. `radius` är det normala (2-siffriga) målet,
 * men krymper aldrig under vad talets EGEN textbredd kräver — annars skär
 * cirkeln rakt genom siffrorna i det enda 3-siffriga talet (100), se
 * MARK_TEXT_MARGIN_MM.
 */
function markChartCell(
  doc: jsPDF,
  value: number,
  left: number,
  top: number,
  cell: number,
  radius: number,
): void {
  const { x, y } = chartCellCenter(value, left, top, cell);
  const textHalfWidth = doc.getTextWidth(String(value)) / 2;
  const effectiveRadius = Math.min(
    Math.max(radius, textHalfWidth + MARK_TEXT_MARGIN_MM),
    cell * MARK_MAX_CELL_FACTOR,
  );
  doc.setLineWidth(MARK_LINE_WIDTH_MM);
  doc.circle(x, y, effectiveRadius, 'D');
}
