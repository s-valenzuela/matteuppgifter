import type { jsPDF } from 'jspdf';
import type { ProbabilitySpinnerProblem } from '../types';
import { pointAt } from './trig';

/** Samma fyllningsgrå/linjebredder/segmentfinhet som den färglagda sektorn
 * i pdf/fractionShape.ts — se den filen för resonemanget bakom talen. */
const FILL_GRAY = 190;
const OUTLINE_LINE_WIDTH_MM = 0.4;
const DIVIDER_LINE_WIDTH_MM = 0.3;
const SECTOR_SEGMENT_DEGREES = 6;

const LABEL_FONT_FACTOR = 0.5;
const MIN_LABEL_FONT_PT = 6;
/** Etiketterna skrivs ut på en cirkel innanför ytterkanten, inte ute på
 * kanten, så att texten inte sticker ut över figurens ruta. */
const LABEL_RADIUS_FACTOR = 0.62;

/**
 * Ritar lyckohjulet centrerat i en `size` × `size`-ruta vars topp är `topY`
 * — en cirkel delad i `problem.sectors` fält (vinkeln proportionell mot
 * fältets vikt), med målfältet (`problem.targetIndex`) färglagt. Samma
 * princip som drawFractionShape/drawStatisticsFigure: ren vektorgrafik,
 * fyllningen ritas FÖRE gränslinjerna så att de alltid hamnar skarpt överst.
 */
export function drawProbabilityFigure(
  doc: jsPDF,
  problem: ProbabilitySpinnerProblem,
  centerX: number,
  topY: number,
  size: number,
  fontSizePt: number,
): void {
  const cx = centerX;
  const cy = topY + size / 2;
  const radius = size / 2;
  const total = problem.sectors.reduce((sum, sector) => sum + sector.count, 0);
  const labelFontPt = Math.max(fontSizePt * LABEL_FONT_FACTOR, MIN_LABEL_FONT_PT);

  let startDeg = 0;
  const sweeps = problem.sectors.map((sector) => (sector.count / total) * 360);

  doc.setFillColor(FILL_GRAY, FILL_GRAY, FILL_GRAY);
  for (let i = 0; i < problem.sectors.length; i++) {
    if (i === problem.targetIndex) {
      drawFilledSector(doc, cx, cy, radius, startDeg, startDeg + sweeps[i]);
    }
    startDeg += sweeps[i];
  }

  doc.setDrawColor(0);
  doc.setLineWidth(OUTLINE_LINE_WIDTH_MM);
  doc.circle(cx, cy, radius);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(labelFontPt);
  startDeg = 0;
  for (let i = 0; i < problem.sectors.length; i++) {
    doc.setLineWidth(DIVIDER_LINE_WIDTH_MM);
    const [bx, by] = pointAt(cx, cy, radius, startDeg);
    doc.line(cx, cy, bx, by);

    const midDeg = startDeg + sweeps[i] / 2;
    const [lx, ly] = pointAt(cx, cy, radius * LABEL_RADIUS_FACTOR, midDeg);
    doc.text(capitalize(problem.sectors[i].name), lx, ly, { align: 'center' });

    startDeg += sweeps[i];
  }
}

/** Fyller sektorn cx/cy → startDeg..endDeg (medurs) som en polygon-approximation
 * av bågen — se samma funktion i pdf/fractionShape.ts för resonemanget. */
function drawFilledSector(
  doc: jsPDF,
  cx: number,
  cy: number,
  radius: number,
  startDeg: number,
  endDeg: number,
): void {
  const span = endDeg - startDeg;
  const segments = Math.max(1, Math.ceil(span / SECTOR_SEGMENT_DEGREES));

  const points: [number, number][] = [[cx, cy]];
  for (let i = 0; i <= segments; i++) {
    points.push(pointAt(cx, cy, radius, startDeg + (span * i) / segments));
  }

  const deltas = points
    .slice(1)
    .map((point, i) => [point[0] - points[i][0], point[1] - points[i][1]]);
  doc.lines(deltas, points[0][0], points[0][1], [1, 1], 'F', true);
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
