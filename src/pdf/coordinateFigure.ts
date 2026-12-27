import type { jsPDF } from 'jspdf';
import type { CoordinateProblem, CoordinateQuadrants } from '../types';
import { pointRange } from '../core/coordinates';
import { MM_PER_PT } from './layout';

const AXIS_LINE_WIDTH_MM = 0.4;
const GRID_LINE_WIDTH_MM = 0.2;
const POINT_LINE_WIDTH_MM = 0.5;
const POINT_RADIUS_MM = 1.4;
const TICK_LABEL_GAP_MM = 2.6;

/** Etiketterna (axlarnas siffror) är medvetet mindre än uppgiftens
 * textstorlek, samma princip som LINE_LABEL_FONT_FACTOR i
 * numberLineFigure.ts. */
const LABEL_FONT_FACTOR = 0.42;
const MIN_LABEL_FONT_PT = 5;
/** Punktens egen bokstav (A, B, ...) bredvid markeringen. */
const POINT_LABEL_FONT_FACTOR = 0.6;
const POINT_LABEL_GAP_MM = 1.8;

/**
 * Ritar ett koordinatsystem (rutnät med axlar) centrerat i en `size` ×
 * `size`-ruta vars topp är `topY` — samma princip som drawGeometryFigure/
 * drawNumberLineFigure. `showPoint` styr om den utsatta punkten (med sin
 * bokstav) ritas ut — se CoordinateDirection i types.ts.
 */
export function drawCoordinateFigure(
  doc: jsPDF,
  problem: CoordinateProblem,
  quadrants: CoordinateQuadrants,
  gridMax: number,
  centerX: number,
  topY: number,
  size: number,
  fontSizePt: number,
  showPoint: boolean,
): void {
  const range = pointRange(quadrants, gridMax);
  const span = range.max - range.min;

  // x-axelns sifferrad ritas UNDER rutnätet (på raden topY+gridSize till
  // topY+size), till skillnad från t.ex. drawNumberLine som ritar sina
  // siffror inom själva figurrutan — utan det här avdraget skulle siffrorna
  // sticka ut under `size`-rutan och tränga ihop sig med svarsraden
  // (COORDINATE_FIGURE_LABEL_GAP_MM i layout.ts räknar med att figuren tar
  // exakt `size` på höjden, inte mer).
  const labelFontPt = Math.max(fontSizePt * LABEL_FONT_FACTOR, MIN_LABEL_FONT_PT);
  const axisLabelReserveMm = TICK_LABEL_GAP_MM + labelFontPt * MM_PER_PT;
  const gridSize = size - axisLabelReserveMm;
  const unitMm = gridSize / span;
  const left = centerX - gridSize / 2;
  const bottom = topY + gridSize;

  const toX = (v: number): number => left + (v - range.min) * unitMm;
  const toY = (v: number): number => bottom - (v - range.min) * unitMm;

  doc.setDrawColor(0);
  doc.setFillColor(0, 0, 0);

  // Tunna hjälplinjer för varje heltal i båda led ...
  doc.setLineWidth(GRID_LINE_WIDTH_MM);
  for (let v = range.min; v <= range.max; v++) {
    doc.line(toX(v), topY, toX(v), bottom);
    doc.line(left, toY(v), left + gridSize, toY(v));
  }

  // ... axlarna (x=0/y=0) ritas tjockare än de övriga rutlinjerna, och ramen
  // runt hela rutnätet ritas tjockast så att figurens utsträckning syns tydligt.
  doc.setLineWidth(AXIS_LINE_WIDTH_MM);
  doc.line(toX(0), topY, toX(0), bottom);
  doc.line(left, toY(0), left + gridSize, toY(0));
  doc.rect(left, topY, gridSize, gridSize);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(labelFontPt);
  // Tätare sifferutsättning hade blivit svårläst vid gridMax=10 — samma
  // avvägning som LINE_LABEL_FONT_FACTOR/major-ticks i numberLineFigure.ts.
  const step = gridMax <= 5 ? 1 : 2;
  for (let v = range.min; v <= range.max; v += step) {
    doc.text(String(v), toX(v), bottom + TICK_LABEL_GAP_MM, { align: 'center' });
    doc.text(String(v), left - TICK_LABEL_GAP_MM, toY(v) + labelFontPt * 0.3, { align: 'right' });
  }

  if (!showPoint) return;

  const pointX = toX(problem.x);
  const pointY = toY(problem.y);
  doc.setLineWidth(POINT_LINE_WIDTH_MM);
  doc.circle(pointX, pointY, POINT_RADIUS_MM, 'FD');

  doc.setFontSize(Math.max(fontSizePt * POINT_LABEL_FONT_FACTOR, MIN_LABEL_FONT_PT));
  doc.text(problem.label, pointX + POINT_LABEL_GAP_MM, pointY - POINT_LABEL_GAP_MM);
}
