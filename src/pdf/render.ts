import { jsPDF } from 'jspdf';
import { clockPhrase, digitalTime } from '../core/clock';
import { equationAnswer } from '../core/equations';
import { fractionAddSubAnswer } from '../core/fractions';
import type {
  ClockGeneratorConfig,
  ClockProblem,
  CoordinateGeneratorConfig,
  CoordinateProblem,
  DecimalProblem,
  DocumentConfig,
  EquationGeneratorConfig,
  EquationProblem,
  EquationWordDifficulty,
  FractionGeneratorConfig,
  FractionProblem,
  GeometryGeneratorConfig,
  GeometryProblem,
  GraphsProblem,
  MeasurementProblem,
  NumberLineProblem,
  PatternGeneratorConfig,
  PatternProblem,
  Problem,
  ProbabilityProblem,
  StatisticsProblem,
} from '../types';
import {
  formatGeometryValue,
  geometryAnswer,
  geometryMeasureLabel,
  geometryUnit,
} from '../core/geometry';
import { computeOperandDigitCounts, formatAnswer, OPERATION_SYMBOLS } from './format';
import { drawClockFace } from './clockFace';
import { drawCoordinateFigure } from './coordinateFigure';
import { drawFractionShape } from './fractionShape';
import { drawGeometryFigure } from './geometryFigure';
import { drawGraphsFigure } from './graphsFigure';
import { drawNumberLineFigure } from './numberLineFigure';
import { drawStatisticsFigure } from './statisticsFigure';
import { isStatisticsTableProblem } from '../core/statistics';
import { drawProbabilityFigure } from './probabilityFigure';
import { isProbabilitySpinnerProblem } from '../core/probability';
import {
  A4_METRICS,
  CLOCK_FACE_LABEL_GAP_MM,
  computeGridLayout,
  computeHeaderHeightMm,
  COORDINATE_FIGURE_LABEL_GAP_MM,
  EQUATION_WORD_QUESTION_MAX_LINES,
  EQUATION_WORD_MEDIUM_QUESTION_MAX_LINES,
  EQUATION_WORD_HARD_QUESTION_MAX_LINES,
  FRACTION_BLANK_STACK_GAP_MM,
  fractionStackReachAboveMm,
  FRACTION_SHAPE_LABEL_GAP_MM,
  GEOMETRY_FIGURE_LABEL_GAP_MM,
  GRAPHS_FIGURE_LABEL_GAP_MM,
  GRAPHS_QUESTION_MAX_LINES,
  HEADER_EXTRA_LINE_MM,
  MM_PER_PT,
  NUMBERLINE_FIGURE_LABEL_GAP_MM,
  PATTERN_FONT_SCALE,
  PROBABILITY_FIGURE_LABEL_GAP_MM,
  PROBABILITY_QUESTION_MAX_LINES,
  STATISTICS_FIGURE_LABEL_GAP_MM,
  STATISTICS_QUESTION_MAX_LINES,
  VERTICAL_BOX_GAP_FACTOR,
  VERTICAL_BOX_HEIGHT_FACTOR,
  VERTICAL_LINE_STEP_FACTOR,
  VERTICAL_RULE_GAP_FACTOR,
  type CellPosition,
  type DocumentLayoutMode,
  type GridLayout,
  type PageMetrics,
} from './layout';

const BLANK_PLACEHOLDER = '_______';
const LINE_LENGTH_MM = 14;
const BOX_SIZE_MM = 7;
const GAP_AFTER_PROMPT_MM = 2;
/** Luft runt operatorn och likhetstecknet, i mm. */
const SYMBOL_GAP_MM = 1.5;
/**
 * Extra avstånd (utöver VERTICAL_RULE_GAP_FACTOR) mellan operand 2 och
 * strecket när operand 2 själv är den tomma platsen i "Saknat tal"-läget —
 * annars hamnar tomrummets egen linje nästan ovanpå strecket och de flyter
 * ihop visuellt till en enda linje. Ryms inom den luft (+0.5) som
 * VERTICAL_ROW_EXTRA_GAP_FACTOR i layout.ts redan reserverar utöver
 * streck+ruta, så radhöjden behöver inte räknas om.
 */
const VERTICAL_RULE_GAP_EXTRA_FOR_B_FACTOR = 0.3;

/**
 * Mått som är gemensamma för alla uppgifter i dokumentet, så att operand A,
 * operatorn, operand B och likhetstecknet hamnar på samma x-position rad
 * efter rad oavsett hur många siffror den enskilda uppgiften har — se
 * drawProblem(). Beror på jsPDF:s faktiska doc.getTextWidth() (siffror är
 * lika breda i Helvetica, "tabular figures", men +/-/×/÷ är det INTE), så
 * det här kan inte vara ren mm-matematik som layout.ts.
 */
interface ProblemMetrics {
  slotAWidthMm: number;
  slotBWidthMm: number;
  operatorSlotWidthMm: number;
}

function computeProblemMetrics(
  doc: jsPDF,
  problems: Problem[],
  fontSizePt: number,
): ProblemMetrics {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(fontSizePt);

  const digitWidthMm = doc.getTextWidth('0');
  const digitCounts = computeOperandDigitCounts(problems);
  const operatorSlotWidthMm = Math.max(
    ...Object.values(OPERATION_SYMBOLS).map((symbol) => doc.getTextWidth(symbol)),
  );

  return {
    slotAWidthMm: digitCounts.a * digitWidthMm,
    slotBWidthMm: digitCounts.b * digitWidthMm,
    operatorSlotWidthMm,
  };
}

export function renderProblemsToPdf(problems: Problem[], config: DocumentConfig): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const layout = computeGridLayout({
    problemCount: problems.length,
    fontSizePt: config.fontSizePt,
    columns: config.columns,
    layout: config.layout,
    metrics: layoutMetricsFor(config, problems.length),
  });

  if (layout.pageCount === 0) {
    // Inga uppgifter att rita — lämna kvar en enda sida med bara rubriken.
    drawHeader(doc, config, null, false);
    drawFooter(doc, 0, 1, config);
    return doc;
  }

  const metrics = computeProblemMetrics(doc, problems, config.fontSizePt);

  renderSection(doc, problems, layout, config, metrics, { showAnswers: false, sectionLabel: null });

  if (config.includeAnswerKey) {
    doc.addPage();
    renderSection(doc, problems, layout, config, metrics, {
      showAnswers: true,
      sectionLabel: 'Facit',
    });
  }

  return doc;
}

interface SectionOptions {
  showAnswers: boolean;
  sectionLabel: string | null;
}

function renderSection(
  doc: jsPDF,
  problems: Problem[],
  layout: GridLayout,
  config: DocumentConfig,
  metrics: ProblemMetrics,
  options: SectionOptions,
): void {
  for (let page = 0; page < layout.pageCount; page++) {
    if (page > 0) {
      doc.addPage();
    }
    const showExampleNote = !options.showAnswers && config.exampleFirst && page === 0;
    if (page === 0) {
      drawHeader(doc, config, options.sectionLabel, showExampleNote);
    }
    for (const position of layout.positions) {
      if (position.page === page) {
        const showAnswers = options.showAnswers || (config.exampleFirst && position.index === 0);
        drawProblem(doc, problems[position.index], position, config, showAnswers, metrics);
      }
    }
    drawFooter(doc, page, layout.pageCount, config);
  }
}

/** Hur många extra rader (utöver titel + namn/datum) som sidhuvudet behöver
 * rymma — instruktionstexten och/eller "löst exempel"-notisen, se
 * drawHeader. Delad av alla tre renderXToPdf-funktionerna så att
 * layout.ts:s radhöjdsreservation och render.ts:s faktiska utskrift alltid
 * använder exakt samma tal (samma princip som fractionStackReachAboveMm). */
function headerExtraLineCount(config: DocumentConfig, problemCount: number): number {
  return (
    (config.header.instructions.trim() ? 1 : 0) + (config.exampleFirst && problemCount > 0 ? 1 : 0)
  );
}

/** `metrics` att skicka till computeGridLayout — A4_METRICS med en högre
 * headerHeightMm om sidhuvudet behöver extra rader (se headerExtraLineCount),
 * annars odefinierad så computeGridLayout faller tillbaka till sitt eget
 * standardvärde. */
function layoutMetricsFor(config: DocumentConfig, problemCount: number): PageMetrics | undefined {
  const extraLineCount = headerExtraLineCount(config, problemCount);
  if (extraLineCount === 0) return undefined;
  return {
    ...A4_METRICS,
    headerHeightMm: computeHeaderHeightMm(A4_METRICS.headerHeightMm, extraLineCount),
  };
}

/**
 * `showExampleNote` skrivs bara ut på UPPGIFTSSIDAN (facit behöver den
 * inte — där är alla uppgifter redan lösta) och bara när det faktiskt
 * finns en uppgift 1 att exemplifiera, se headerExtraLineCount och de tre
 * renderXSection-funktionerna.
 */
function drawHeader(
  doc: jsPDF,
  config: DocumentConfig,
  sectionLabel: string | null,
  showExampleNote: boolean,
): void {
  const { marginMm } = A4_METRICS;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  const titleText = sectionLabel ? `${config.header.title} — ${sectionLabel}` : config.header.title;
  if (titleText) {
    doc.text(titleText, marginMm, marginMm + 5);
  }

  if (sectionLabel) return;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  let y = marginMm + 12;

  const fields: string[] = [];
  if (config.header.showName) {
    fields.push('Namn: _______________________');
  }
  if (config.header.showDate) {
    fields.push('Datum: ______________');
  }
  if (fields.length > 0) {
    doc.text(fields.join('        '), marginMm, y);
    y += HEADER_EXTRA_LINE_MM;
  }

  const instructions = config.header.instructions.trim();
  if (instructions) {
    doc.setFont('helvetica', 'italic');
    doc.text(instructions, marginMm, y);
    doc.setFont('helvetica', 'normal');
    y += HEADER_EXTRA_LINE_MM;
  }

  if (showExampleNote) {
    doc.setFont('helvetica', 'italic');
    doc.text('Uppgift 1 är ett löst exempel.', marginMm, y);
    doc.setFont('helvetica', 'normal');
  }
}

/** Webbadressen som skrivs ut (och länkas) i sidfoten, se drawFooter — så att
 * ett utskrivet eller vidarebefordrat blad alltid går att spåra tillbaka till
 * generatorn, även utan den delbara länken (som dessutom är seed-specifik
 * och därför mycket längre än den här). */
const SITE_URL = 'https://www.matteuppgifter.se';

function drawFooter(doc: jsPDF, page: number, totalPages: number, config: DocumentConfig): void {
  const { pageWidthMm, pageHeightMm, marginMm } = A4_METRICS;
  const y = pageHeightMm - marginMm / 2;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  const pageText = `Sida ${page + 1} av ${totalPages}`;
  const footerText = config.showSeed ? `${pageText} · seed ${config.seed}` : pageText;
  doc.text(footerText, pageWidthMm - marginMm, y, {
    align: 'right',
  });
  // textWithLink (till skillnad från text()) lägger även till en klickbar
  // länkannotation ovanpå texten — synlig som vanlig text i utskrift, men
  // klickbar i alla PDF-läsare.
  doc.textWithLink(SITE_URL.replace('https://', ''), marginMm, y, { url: SITE_URL });
}

function drawProblem(
  doc: jsPDF,
  problem: Problem,
  position: CellPosition,
  config: DocumentConfig,
  showAnswers: boolean,
  metrics: ProblemMetrics,
): void {
  if (config.layout === 'vertical') {
    drawVerticalProblem(doc, problem, position, config, showAnswers, metrics);
  } else {
    drawGridProblem(doc, problem, position, config, showAnswers, metrics);
  }
}

/**
 * Vågrätt: "12 + 7 = ____" — eller, i "Saknat tal"-läget, tomrummet på en
 * annan plats: "__ + 7 = 19" / "12 + __ = 19". Vilken plats som är tom styrs
 * av problem.missingSlot (alltid 'answer' i det vanliga läget). I facit
 * (showAnswers) visas alltid alla tre delarna, oavsett missingSlot.
 */
function drawGridProblem(
  doc: jsPDF,
  problem: Problem,
  position: CellPosition,
  config: DocumentConfig,
  showAnswers: boolean,
  metrics: ProblemMetrics,
): void {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(config.fontSizePt);

  const blankSlot = showAnswers ? null : problem.missingSlot;

  // Operand A högerjusteras mot slutet av sin kolumn ...
  const aX = position.xMm + metrics.slotAWidthMm;
  if (blankSlot === 'a') {
    drawOperandBlank(doc, aX, position.yMm, metrics.slotAWidthMm, config.answerStyle);
  } else {
    doc.text(String(problem.a), aX, position.yMm, { align: 'right' });
  }

  // ... operatorn centreras i en egen fast bred kolumn (+/-/×/÷ är inte lika
  // breda i Helvetica, så utan det här skulle likhetstecknet hoppa i sidled
  // beroende på vilket räknesätt just den raden råkar vara) ...
  const symbol = OPERATION_SYMBOLS[problem.op];
  const symbolSlotStartX = aX + SYMBOL_GAP_MM;
  const symbolWidth = doc.getTextWidth(symbol);
  doc.text(
    symbol,
    symbolSlotStartX + (metrics.operatorSlotWidthMm - symbolWidth) / 2,
    position.yMm,
  );

  // ... och operand B högerjusteras på samma sätt som A, så att både + och =
  // hamnar på samma x-position rad efter rad genom hela dokumentet.
  const bX = symbolSlotStartX + metrics.operatorSlotWidthMm + SYMBOL_GAP_MM + metrics.slotBWidthMm;
  if (blankSlot === 'b') {
    drawOperandBlank(doc, bX, position.yMm, metrics.slotBWidthMm, config.answerStyle);
  } else {
    doc.text(String(problem.b), bX, position.yMm, { align: 'right' });
  }

  const equalsX = bX + SYMBOL_GAP_MM;
  doc.text('=', equalsX, position.yMm);

  const answerX = equalsX + doc.getTextWidth('=') + GAP_AFTER_PROMPT_MM;

  if (blankSlot !== 'answer') {
    // Facit, eller "Saknat tal" med tomrum på a/b — svaret är känt/givet.
    doc.text(formatAnswer(problem), answerX, position.yMm);
    return;
  }

  switch (config.answerStyle) {
    case 'blank':
      doc.text(BLANK_PLACEHOLDER, answerX, position.yMm);
      break;
    case 'line':
      doc.line(answerX, position.yMm + 1, answerX + LINE_LENGTH_MM, position.yMm + 1);
      break;
    case 'box':
      doc.rect(answerX, position.yMm - BOX_SIZE_MM + 2, BOX_SIZE_MM, BOX_SIZE_MM);
      break;
  }
}

/**
 * Ritar en tom plats i stället för en operand, högerjusterad mot rightEdgeX
 * med exakt bredden widthMm — samma bredd som kolumnen redan reserverat åt
 * den siffran (metrics.slotAWidthMm/slotBWidthMm), så att markeringen aldrig
 * kan sticka ut i föregående kolumn. Det vanliga understreck-teckenutdraget
 * (BLANK_PLACEHOLDER) är kalibrerat för svarsfältets fria yta och skulle
 * kunna bli bredare än den smala, exakt reserverade sifferkolumnen — därför
 * ritas 'blank' här som samma korta linje som 'line', bara 'box' skiljer sig.
 */
function drawOperandBlank(
  doc: jsPDF,
  rightEdgeX: number,
  yMm: number,
  widthMm: number,
  answerStyle: DocumentConfig['answerStyle'],
): void {
  const leftEdgeX = rightEdgeX - widthMm;
  if (answerStyle === 'box') {
    doc.rect(leftEdgeX, yMm - BOX_SIZE_MM + 2, widthMm, BOX_SIZE_MM);
  } else {
    doc.line(leftEdgeX, yMm + 1, rightEdgeX, yMm + 1);
  }
}

/**
 * Uppställning: talen staplade och högerjusterade mot samma kant, med
 * operatorn i en egen fast kolumn till vänster (samma operatorSlotWidthMm
 * som i drawGridProblem — annars skulle strecket hamna olika brett för +/-
 * jämfört med ×/÷) och ett streck ovanför svaret:
 *
 *      12
 *   +   7
 *   ----
 *      19
 *
 * position.yMm är, liksom i drawGridProblem, den sista radens baslinje (här:
 * svaret) — layout.ts har reserverat exakt VERTICAL_LINE_STEP_FACTOR-höjd
 * radavstånd ovanför den för operand 1 och operand 2, se computeGridLayout.
 */
function drawVerticalProblem(
  doc: jsPDF,
  problem: Problem,
  position: CellPosition,
  config: DocumentConfig,
  showAnswers: boolean,
  metrics: ProblemMetrics,
): void {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(config.fontSizePt);

  const fontSizeMm = config.fontSizePt * MM_PER_PT;
  const lineStepMm = fontSizeMm * VERTICAL_LINE_STEP_FACTOR;
  const operandColumnWidthMm = Math.max(metrics.slotAWidthMm, metrics.slotBWidthMm);
  const rightEdgeX =
    position.xMm + metrics.operatorSlotWidthMm + SYMBOL_GAP_MM + operandColumnWidthMm;

  const answerY = position.yMm;
  const operand2Y = answerY - lineStepMm;
  const operand1Y = operand2Y - lineStepMm;

  const blankSlot = showAnswers ? null : problem.missingSlot;

  // Om operand 2 (precis ovanför strecket) är den tomma platsen, flyttas
  // strecket ner ett extra litet stycke — annars hamnar tomrummets egen
  // linje (drawOperandBlank) nästan ovanpå strecket och de två flyter ihop
  // till en enda linje, se VERTICAL_RULE_GAP_EXTRA_FOR_B_FACTOR-kommentaren.
  const ruleGapFactor =
    VERTICAL_RULE_GAP_FACTOR + (blankSlot === 'b' ? VERTICAL_RULE_GAP_EXTRA_FOR_B_FACTOR : 0);
  const ruleY = operand2Y + fontSizeMm * ruleGapFactor;

  if (blankSlot === 'a') {
    drawOperandBlank(doc, rightEdgeX, operand1Y, operandColumnWidthMm, config.answerStyle);
  } else {
    doc.text(String(problem.a), rightEdgeX, operand1Y, { align: 'right' });
  }

  const symbol = OPERATION_SYMBOLS[problem.op];
  const symbolWidth = doc.getTextWidth(symbol);
  doc.text(symbol, position.xMm + (metrics.operatorSlotWidthMm - symbolWidth) / 2, operand2Y);

  if (blankSlot === 'b') {
    drawOperandBlank(doc, rightEdgeX, operand2Y, operandColumnWidthMm, config.answerStyle);
  } else {
    doc.text(String(problem.b), rightEdgeX, operand2Y, { align: 'right' });
  }

  doc.line(position.xMm, ruleY, rightEdgeX, ruleY);

  if (blankSlot !== 'answer') {
    // Facit, eller "Saknat tal" med tomrum på a/b — svaret är känt/givet.
    doc.text(formatAnswer(problem), rightEdgeX, answerY, { align: 'right' });
    return;
  }

  // 'blank' och 'line' ritar inget extra — strecket ovanför är redan den
  // sedvanliga platsen att skriva svaret för hand i en uppställning, precis
  // som i en fysisk räknehäfte. 'box' ritar en ruta för svaret ändå, för den
  // som vill ha en tydligare avgränsad yta. Rutans höjd (och luften runt den)
  // skalar med teckenstorleken — layout.ts har reserverat radhöjd utifrån
  // exakt samma faktorer (VERTICAL_BOX_GAP_FACTOR/VERTICAL_BOX_HEIGHT_FACTOR),
  // så en fast mm-höjd hade kunnat glida isär och krocka med nästa uppgift.
  if (config.answerStyle === 'box') {
    doc.rect(
      position.xMm,
      ruleY + fontSizeMm * VERTICAL_BOX_GAP_FACTOR,
      rightEdgeX - position.xMm,
      fontSizeMm * VERTICAL_BOX_HEIGHT_FACTOR,
    );
  }
}

/** Den del av ClockGeneratorConfig som faktiskt behövs för att RITA ett
 * klockblad — count/avoidDuplicates/seed styr bara genereringen, se core/clock.ts. */
export type ClockDocumentOptions = Pick<ClockGeneratorConfig, 'showNumerals' | 'showMinuteTicks'>;

/**
 * Klockblad delar sidhuvud/sidfot och sidbrytningslogik med
 * renderProblemsToPdf, men har ett eget uppgiftsformat (urtavla + text i
 * stället för en rad med siffror) — se drawClockProblem. Arrayerna hålls
 * medvetet isär (Problem[] kontra ClockProblem[]) i stället för att slås ihop
 * till en gemensam union, så att hela den befintliga uppgiftsrenderingen
 * ovan förblir orörd.
 */
export function renderClockSheetToPdf(
  problems: ClockProblem[],
  config: DocumentConfig,
  clockOptions: ClockDocumentOptions,
): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const layout = computeGridLayout({
    problemCount: problems.length,
    fontSizePt: config.fontSizePt,
    columns: config.columns,
    layout: 'clock',
    metrics: layoutMetricsFor(config, problems.length),
  });

  if (layout.pageCount === 0) {
    drawHeader(doc, config, null, false);
    drawFooter(doc, 0, 1, config);
    return doc;
  }

  renderClockSection(doc, problems, layout, config, clockOptions, {
    showAnswers: false,
    sectionLabel: null,
  });

  if (config.includeAnswerKey) {
    doc.addPage();
    renderClockSection(doc, problems, layout, config, clockOptions, {
      showAnswers: true,
      sectionLabel: 'Facit',
    });
  }

  return doc;
}

function renderClockSection(
  doc: jsPDF,
  problems: ClockProblem[],
  layout: GridLayout,
  config: DocumentConfig,
  clockOptions: ClockDocumentOptions,
  options: SectionOptions,
): void {
  for (let page = 0; page < layout.pageCount; page++) {
    if (page > 0) {
      doc.addPage();
    }
    const showExampleNote = !options.showAnswers && config.exampleFirst && page === 0;
    if (page === 0) {
      drawHeader(doc, config, options.sectionLabel, showExampleNote);
    }
    for (const position of layout.positions) {
      if (position.page === page) {
        const showAnswers = options.showAnswers || (config.exampleFirst && position.index === 0);
        drawClockProblem(
          doc,
          problems[position.index],
          position,
          layout,
          config,
          clockOptions,
          showAnswers,
        );
      }
    }
    drawFooter(doc, page, layout.pageCount, config);
  }
}

/**
 * position.yMm är (liksom i de andra layouterna) baslinjen för radens sista
 * textrad — här: textraden under urtavlan. Urtavlans centrum räknas uppåt
 * därifrån med exakt samma tal (clockDiameterMm, CLOCK_FACE_LABEL_GAP_MM) som
 * layout.ts reserverade radhöjd utifrån, se computeGridLayout.
 */
/** Textstorleken krymper aldrig under det här, oavsett hur trång kolumnen är. */
const MIN_CLOCK_LABEL_FONT_PT = 7;
/** Liten säkerhetsmarginal i sidled mot nästa kolumn. */
const CLOCK_LABEL_MAX_WIDTH_MARGIN_MM = 2;
/** Motsvarande marginal för geometribladets svarsrad, se drawGeometryProblem. */
const GEOMETRY_LABEL_MAX_WIDTH_MARGIN_MM = 2;

function drawClockProblem(
  doc: jsPDF,
  problem: ClockProblem,
  position: CellPosition,
  layout: GridLayout,
  config: DocumentConfig,
  clockOptions: ClockDocumentOptions,
  showAnswers: boolean,
): void {
  const diameter = layout.clockDiameterMm!;
  const radius = diameter / 2;
  const faceCenterX = position.xMm + layout.columnWidthMm / 2;
  const faceCenterY = position.yMm - CLOCK_FACE_LABEL_GAP_MM - radius;
  const maxLabelWidthMm = layout.columnWidthMm - CLOCK_LABEL_MAX_WIDTH_MARGIN_MM;

  // Facit visar alltid visarna på urtavlan, oavsett riktning — annars går
  // "Rita visarna"-uppgifterna inte att kontrollera mot ett facit. I den
  // vanliga (icke-facit) sidan saknas visarna bara för 'draw'/'digitalDraw',
  // där det är själva poängen att eleven ritar dem för hand — 'read' och
  // 'digital' utgår båda från en synlig urtavla, bara svarsformatet skiljer
  // dem åt.
  const isDrawDirection = problem.direction === 'draw' || problem.direction === 'digitalDraw';
  const showHands = showAnswers || !isDrawDirection;
  drawClockFace(doc, faceCenterX, faceCenterY, radius, {
    hour: showHands ? problem.hour : undefined,
    minute: showHands ? problem.minute : undefined,
    showNumerals: clockOptions.showNumerals,
    showMinuteTicks: clockOptions.showMinuteTicks,
  });

  if (isDrawDirection) {
    // Prompten (frasen eller den digitala tiden) ÄR uppgiften här (urtavlan
    // saknar visare) — samma text i både uppgift och facit, bara urtavlans
    // visare skiljer dem åt.
    const label =
      problem.direction === 'digitalDraw'
        ? digitalTime(problem.hour, problem.minute)
        : clockPhrase(problem.hour, problem.minute);
    drawFittedCenteredClockLabel(
      doc,
      label,
      faceCenterX,
      position.yMm,
      maxLabelWidthMm,
      config.fontSizePt,
    );
    return;
  }

  if (problem.direction === 'digital') {
    if (showAnswers) {
      drawFittedCenteredClockLabel(
        doc,
        digitalTime(problem.hour, problem.minute),
        faceCenterX,
        position.yMm,
        maxLabelWidthMm,
        config.fontSizePt,
      );
      return;
    }
    drawClockDigitalPrompt(doc, faceCenterX, position.yMm, config.answerStyle, config.fontSizePt);
    return;
  }

  // direction === 'read'
  if (showAnswers) {
    const phrase = clockPhrase(problem.hour, problem.minute);
    drawFittedCenteredClockLabel(
      doc,
      `Klockan är ${phrase}.`,
      faceCenterX,
      position.yMm,
      maxLabelWidthMm,
      config.fontSizePt,
    );
    return;
  }

  drawClockReadPrompt(
    doc,
    faceCenterX,
    position.yMm,
    config.answerStyle,
    maxLabelWidthMm,
    config.fontSizePt,
  );
}

/**
 * Skriver en centrerad textrad och krymper teckenstorleken (aldrig under
 * MIN_CLOCK_LABEL_FONT_PT) om den annars skulle bli bredare än kolumnen.
 * Klockfraserna varierar mycket i längd ("tre" mot "tio över halv sju"), till
 * skillnad från räknesättens siffror/operatorer där hela kolumnbredden mäts
 * upp i förväg (se computeProblemMetrics) — en fast teckenstorlek hade annars
 * kunnat få en lång fras att krocka med nästa kolumns urtavla.
 */
function drawFittedCenteredClockLabel(
  doc: jsPDF,
  text: string,
  centerX: number,
  baselineY: number,
  maxWidthMm: number,
  basePt: number,
): void {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(basePt);
  const width = doc.getTextWidth(text);
  if (width > maxWidthMm) {
    doc.setFontSize(Math.max(basePt * (maxWidthMm / width), MIN_CLOCK_LABEL_FONT_PT));
  }
  doc.text(text, centerX, baselineY, { align: 'center' });
}

/**
 * "Klockan är ____" (eller en linje/ruta i stället för understrecket,
 * beroende på config.answerStyle) — centrerad som en helhet under urtavlan.
 * jsPDF:s `align: 'center'` centrerar bara en enskild text()-anrop, så hela
 * bredden (prompt + tomrum) räknas ut först och promptens vänsterkant
 * placeras därefter för hand, samma teknik som drawOperandBlank använder för
 * att hålla en tom plats inom en exakt reserverad bredd. Krymps precis som
 * drawFittedCenteredClockLabel om den ändå blir för bred för kolumnen.
 */
function drawClockReadPrompt(
  doc: jsPDF,
  centerX: number,
  baselineY: number,
  answerStyle: DocumentConfig['answerStyle'],
  maxWidthMm: number,
  basePt: number,
): void {
  drawCenteredPromptWithBlank(doc, {
    centerX,
    baselineY,
    prompt: 'Klockan är ',
    answerStyle,
    maxWidthMm,
    basePt,
  });
}

interface CenteredPromptOptions {
  centerX: number;
  baselineY: number;
  /** Texten före tomrummet, t.ex. "Klockan är " eller "Area = ". */
  prompt: string;
  /** Valfri text efter tomrummet, t.ex. " cm²". Räknas in i centreringen. */
  suffix?: string;
  answerStyle: DocumentConfig['answerStyle'];
  maxWidthMm: number;
  basePt: number;
  /**
   * Om satt reserveras denna bredd (uppmätt vid basePt) åt prompten,
   * högerjusterad mot tomrummet, i stället för promptens egen bredd — så att
   * tomrummet hamnar på exakt samma x-position oavsett hur lång prompten är.
   * Används av ekvationsblad (se EQUATION_PROMPT_SLOT i drawEquationSymbolicProblem)
   * för att få "x = ____" att hamna rakt under varandra trots att vänsterledet
   * ("x + 5", "12 - x", ...) varierar i längd.
   */
  promptSlotWidthMm?: number;
  /**
   * Som promptSlotWidthMm, men för suffixet — reserverar en fast bredd
   * (uppmätt vid basePt) i totalbredden som raden centreras utifrån, i
   * stället för suffixets egen bredd. Suffixet självt skrivs fortfarande ut
   * med sin riktiga bredd direkt efter tomrummet; det är bara centreringen
   * som behöver den fasta bredden. Utan detta skulle tomrummet flytta sig i
   * sidled när suffixet varierar i längd (t.ex. enhetsbytesbladets "cm"
   * kontra "dl"), trots att promptSlotWidthMm håller prompten konstant.
   * Används av enhetsbytesbladet, se computeMeasurementSuffixSlotWidthMm.
   */
  suffixSlotWidthMm?: number;
}

/**
 * "prompt ____ suffix", centrerat som EN enhet kring centerX och krympt om
 * det inte ryms i kolumnen. jsPDF:s `align: 'center'` centrerar bara ett
 * enskilt text()-anrop, så hela bredden räknas ut först och delarna placeras
 * därefter för hand — samma teknik som drawOperandBlank använder för att
 * hålla en tom plats inom en exakt reserverad bredd.
 *
 * Delad av klockans "Klockan är ____" och geometrins "Area = ____ cm²".
 */
function drawCenteredPromptWithBlank(doc: jsPDF, options: CenteredPromptOptions): void {
  const {
    centerX,
    baselineY,
    prompt,
    suffix = '',
    answerStyle,
    maxWidthMm,
    basePt,
    promptSlotWidthMm,
    suffixSlotWidthMm,
  } = options;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(basePt);

  const measure = (): { promptWidth: number; blankWidth: number; suffixWidth: number } => ({
    promptWidth: doc.getTextWidth(prompt),
    blankWidth:
      answerStyle === 'blank'
        ? doc.getTextWidth(BLANK_PLACEHOLDER)
        : answerStyle === 'line'
          ? LINE_LENGTH_MM
          : BOX_SIZE_MM,
    suffixWidth: suffix ? doc.getTextWidth(suffix) : 0,
  });

  // slotWidthAtBasePt är reserverad bredd mätt vid basePt (antingen den
  // explicit angivna promptSlotWidthMm eller promptens egen bredd). Krymps
  // fontstorleken nedan skalas den om i samma proportion, så att den
  // fortfarande representerar samma "antal tecken bred" plats.
  let { promptWidth, blankWidth, suffixWidth } = measure();
  const slotWidthAtBasePt = promptSlotWidthMm ?? promptWidth;
  const suffixSlotWidthAtBasePt = suffixSlotWidthMm ?? suffixWidth;
  let totalWidth = slotWidthAtBasePt + blankWidth + suffixSlotWidthAtBasePt;
  let fontSizePt = basePt;
  if (totalWidth > maxWidthMm) {
    fontSizePt = Math.max(basePt * (maxWidthMm / totalWidth), MIN_CLOCK_LABEL_FONT_PT);
    doc.setFontSize(fontSizePt);
    ({ promptWidth, blankWidth } = measure());
  }

  const scale = fontSizePt / basePt;
  const slotWidth = slotWidthAtBasePt * scale;
  const suffixSlotWidth = suffixSlotWidthAtBasePt * scale;
  totalWidth = slotWidth + blankWidth + suffixSlotWidth;

  const startX = centerX - totalWidth / 2;
  // Prompten högerjusteras mot slottets slut (= tomrummets start) i stället
  // för att alltid börja vid startX, så att tomrummet hamnar på samma plats
  // oavsett promptens egen bredd.
  doc.text(prompt, startX + (slotWidth - promptWidth), baselineY);
  const blankStartX = startX + slotWidth;

  switch (answerStyle) {
    case 'blank':
      doc.text(BLANK_PLACEHOLDER, blankStartX, baselineY);
      break;
    case 'line':
      doc.line(blankStartX, baselineY + 1, blankStartX + blankWidth, baselineY + 1);
      break;
    case 'box':
      doc.rect(blankStartX, baselineY - BOX_SIZE_MM + 2, BOX_SIZE_MM, BOX_SIZE_MM);
      break;
  }

  if (suffix) {
    doc.text(suffix, blankStartX + blankWidth, baselineY);
  }
}

/** Hur brett ett ensamt koordinattal (t.ex. "-10") får vara på linje-/
 * rutsvarsläget — kortare än den vanliga LINE_LENGTH_MM eftersom det bara är
 * EN koordinat, inte ett helt svar, se drawCoordinateReadAnswer. */
const COORDINATE_COMPONENT_LINE_LENGTH_MM = 10;

/**
 * "A(__, __)" — svarsraden för ett 'read'-koordinatuppgift (se
 * drawCoordinateProblem): TVÅ separata tomrum, ett per koordinat, i stället
 * för ett enda långt tomrum för hela paret. Det gör tydligt att eleven ska
 * skriva två tal (x och y) i stället för en enda sträng, och ger varje tal
 * sin egen, rimligt tilltagna plats oavsett hur brett svarsstilen gör det
 * sammanlagda tomrummet. Samma centrerings-/krympteknik som
 * drawCenteredPromptWithBlank, fast med två tomrum i stället för ett.
 */
function drawCoordinateReadAnswer(
  doc: jsPDF,
  label: string,
  centerX: number,
  baselineY: number,
  answerStyle: DocumentConfig['answerStyle'],
  maxWidthMm: number,
  basePt: number,
): void {
  const prompt = `${label}(`;
  const separator = ', ';
  const suffix = ')';

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(basePt);

  const measure = (): {
    promptWidth: number;
    blankWidth: number;
    separatorWidth: number;
    suffixWidth: number;
  } => ({
    promptWidth: doc.getTextWidth(prompt),
    blankWidth:
      answerStyle === 'blank'
        ? doc.getTextWidth(FRACTION_BLANK_PLACEHOLDER)
        : answerStyle === 'line'
          ? COORDINATE_COMPONENT_LINE_LENGTH_MM
          : BOX_SIZE_MM,
    separatorWidth: doc.getTextWidth(separator),
    suffixWidth: doc.getTextWidth(suffix),
  });

  let { promptWidth, blankWidth, separatorWidth, suffixWidth } = measure();
  let totalWidth = promptWidth + blankWidth * 2 + separatorWidth + suffixWidth;
  if (totalWidth > maxWidthMm) {
    const fontSizePt = Math.max(basePt * (maxWidthMm / totalWidth), MIN_CLOCK_LABEL_FONT_PT);
    doc.setFontSize(fontSizePt);
    ({ promptWidth, blankWidth, separatorWidth, suffixWidth } = measure());
    totalWidth = promptWidth + blankWidth * 2 + separatorWidth + suffixWidth;
  }

  const drawBlank = (startX: number): void => {
    switch (answerStyle) {
      case 'blank':
        doc.text(FRACTION_BLANK_PLACEHOLDER, startX, baselineY);
        break;
      case 'line':
        doc.line(startX, baselineY + 1, startX + blankWidth, baselineY + 1);
        break;
      case 'box':
        doc.rect(startX, baselineY - BOX_SIZE_MM + 2, BOX_SIZE_MM, BOX_SIZE_MM);
        break;
    }
  };

  let x = centerX - totalWidth / 2;
  doc.text(prompt, x, baselineY);
  x += promptWidth;
  drawBlank(x);
  x += blankWidth;
  doc.text(separator, x, baselineY);
  x += separatorWidth;
  drawBlank(x);
  x += blankWidth;
  doc.text(suffix, x, baselineY);
}

/** "__:__" — inget prefix behövs (till skillnad från "Klockan är"-prompten)
 * eftersom en digital tomruta läses av sig själv, precis som på en riktig
 * digitalklocka. Bredden är i praktiken alltid liten nog att den aldrig
 * behöver krympas, men går genom samma fit-funktion för konsekvensens skull. */
const DIGITAL_BLANK_PLACEHOLDER = '__:__';

function drawClockDigitalPrompt(
  doc: jsPDF,
  centerX: number,
  baselineY: number,
  answerStyle: DocumentConfig['answerStyle'],
  basePt: number,
): void {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(basePt);

  if (answerStyle === 'blank') {
    doc.text(DIGITAL_BLANK_PLACEHOLDER, centerX, baselineY, { align: 'center' });
    return;
  }

  const widthMm = answerStyle === 'line' ? LINE_LENGTH_MM : BOX_SIZE_MM;
  const startX = centerX - widthMm / 2;
  if (answerStyle === 'line') {
    doc.line(startX, baselineY + 1, startX + widthMm, baselineY + 1);
  } else {
    doc.rect(startX, baselineY - BOX_SIZE_MM + 2, BOX_SIZE_MM, BOX_SIZE_MM);
  }
}

/**
 * Bråkblad delar sidhuvud/sidfot och sidbrytningslogik med de andra
 * renderXToPdf-funktionerna, men har ett eget uppgiftsformat (figur + ett
 * riktigt uppställt bråk i stället för en textrad), se drawFractionProblem.
 */
/** Den del av FractionGeneratorConfig som faktiskt behövs för att RITA ett
 * bråkblad — count/avoidDuplicates/seed styr bara genereringen, se
 * core/fractions.ts. `directions` behövs (utöver per-uppgift på
 * FractionProblem) för att avgöra vilken layoutMode hela sidan ska använda
 * INNAN uppgifterna finns, se renderFractionSheetToPdf — bara 'toPercent'
 * saknar figur och använder då 'fractionText' i stället för 'fraction'. Samma mönster
 * som ClockDocumentOptions i övrigt. */
export type FractionDocumentOptions = Pick<FractionGeneratorConfig, 'showPercent' | 'directions'>;

export function renderFractionSheetToPdf(
  problems: FractionProblem[],
  config: DocumentConfig,
  fractionOptions: FractionDocumentOptions,
): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  // Den lägre 'fractionText'-raden räcker bara när INGEN uppgift har figur
  // ('toPercent'/'ofNumber'/'percentOfNumber'). Blandas de med
  // figuruppgifter används figurlayouten för hela sidan — drawFractionProblem
  // ritar dem ändå utan figur per uppgift.
  const layoutMode =
    fractionOptions.directions.length > 0 &&
    fractionOptions.directions.every(
      (d) => d === 'toPercent' || d === 'ofNumber' || d === 'percentOfNumber' || d === 'addSub',
    )
      ? 'fractionText'
      : 'fraction';
  const layout = computeGridLayout({
    problemCount: problems.length,
    fontSizePt: config.fontSizePt,
    columns: config.columns,
    layout: layoutMode,
    metrics: layoutMetricsFor(config, problems.length),
  });

  if (layout.pageCount === 0) {
    drawHeader(doc, config, null, false);
    drawFooter(doc, 0, 1, config);
    return doc;
  }

  renderFractionSection(doc, problems, layout, config, fractionOptions, {
    showAnswers: false,
    sectionLabel: null,
  });

  if (config.includeAnswerKey) {
    doc.addPage();
    renderFractionSection(doc, problems, layout, config, fractionOptions, {
      showAnswers: true,
      sectionLabel: 'Facit',
    });
  }

  return doc;
}

function renderFractionSection(
  doc: jsPDF,
  problems: FractionProblem[],
  layout: GridLayout,
  config: DocumentConfig,
  fractionOptions: FractionDocumentOptions,
  options: SectionOptions,
): void {
  for (let page = 0; page < layout.pageCount; page++) {
    if (page > 0) {
      doc.addPage();
    }
    const showExampleNote = !options.showAnswers && config.exampleFirst && page === 0;
    if (page === 0) {
      drawHeader(doc, config, options.sectionLabel, showExampleNote);
    }
    for (const position of layout.positions) {
      if (position.page === page) {
        const showAnswers = options.showAnswers || (config.exampleFirst && position.index === 0);
        drawFractionProblem(
          doc,
          problems[position.index],
          position,
          layout,
          config,
          fractionOptions,
          showAnswers,
        );
      }
    }
    drawFooter(doc, page, layout.pageCount, config);
  }
}

/**
 * 'identify' — figuren visas alltid färglagd (annars finns inget att läsa
 * av) och eleven skriver bråket; uppgiftssidan visar tomma, uppställda
 * platser i stället för siffrorna. 'shade' — figuren är tom (outline) på
 * uppgiftssidan och det givna bråket står under; facit färglägger figuren.
 * Se motsvarande resonemang för 'read'/'draw' i drawClockProblem.
 */
function drawFractionProblem(
  doc: jsPDF,
  problem: FractionProblem,
  position: CellPosition,
  layout: GridLayout,
  config: DocumentConfig,
  fractionOptions: FractionDocumentOptions,
  showAnswers: boolean,
): void {
  if (problem.direction === 'toPercent') {
    drawFractionToPercentProblem(doc, problem, position, layout, config, showAnswers);
    return;
  }

  if (problem.direction === 'ofNumber') {
    drawFractionOfNumberProblem(doc, problem, position, layout, config, showAnswers);
    return;
  }

  if (problem.direction === 'percentOfNumber') {
    drawFractionPercentOfNumberProblem(doc, problem, position, layout, config, showAnswers);
    return;
  }

  if (problem.direction === 'addSub') {
    drawFractionAddSubProblem(doc, problem, position, layout, config, showAnswers);
    return;
  }

  const size = layout.fractionSizeMm!;
  const centerX = position.xMm + layout.columnWidthMm / 2;

  const isShadeDirection = problem.direction === 'shade';
  const shaded = showAnswers || !isShadeDirection;
  // Samma tal som layout.ts reserverat radhöjd utifrån (se
  // computeGridLayout) — annars kan figuren hamna högre eller lägre än den
  // plats som faktiskt är avsatt åt den.
  const topY =
    position.yMm -
    FRACTION_SHAPE_LABEL_GAP_MM -
    fractionStackReachAboveMm(config.fontSizePt * MM_PER_PT) -
    size;

  drawFractionShape(
    doc,
    problem.shape,
    centerX,
    topY,
    size,
    problem.numerator,
    problem.denominator,
    shaded,
  );

  if (problem.direction === 'identifyPercent') {
    // Som 'identify', men svaret är bråkets andel i procent i stället för
    // bråket självt — se drawFractionIdentifyPercentAnswer. Till skillnad
    // från den tvåradiga täljare/nämnare-stapeln är det här bara EN textrad,
    // så den centreras i den plats som fractionStackReachAboveMm reserverat
    // åt hela stapeln (i stället för att stå kvar nere vid position.yMm, där
    // nämnaren annars hade suttit) — annars blir gapet upp mot figuren
    // onödigt stort och gapet ner mot nästa uppgift onödigt litet.
    const singleLineY = position.yMm - fractionStackReachAboveMm(config.fontSizePt * MM_PER_PT) / 2;
    drawFractionIdentifyPercentAnswer(
      doc,
      problem,
      centerX,
      singleLineY,
      config.answerStyle,
      config.fontSizePt,
      showAnswers,
    );
    return;
  }

  if (isShadeDirection || showAnswers) {
    // 'shade': det givna bråket står kvar oförändrat i både uppgift och
    // facit — bara figurens färgläggning skiljer dem åt. 'identify' i facit:
    // samma plats visar nu det korrekta svaret i stället för tomma platser.
    drawStackedFractionText(
      doc,
      centerX,
      position.yMm,
      String(problem.numerator),
      String(problem.denominator),
      config.fontSizePt,
      fractionOptions.showPercent
        ? { kind: 'percent', text: formatFractionPercent(problem.numerator, problem.denominator) }
        : undefined,
      layout.columnWidthMm,
    );
    return;
  }

  // 'identify', innan facit — figuren är svaret, eleven fyller i täljare/nämnare.
  drawStackedFractionBlank(doc, centerX, position.yMm, config.answerStyle, config.fontSizePt);
}

/**
 * 'toPercent' — helt utan figur (se FRACTION_DIRECTIONS i core/fractions.ts):
 * bråket ritas uppställt precis som facit/"shade" alltid gör, och eleven
 * skriver om det till procent till höger om strecket i stället för att
 * läsa av en färglagd figur. Radhöjden är layoutMode 'fractionText' i
 * layout.ts — samma stapelhöjd som 'fraction' men utan figurens utrymme.
 */
function drawFractionToPercentProblem(
  doc: jsPDF,
  problem: FractionProblem,
  position: CellPosition,
  layout: GridLayout,
  config: DocumentConfig,
  showAnswers: boolean,
): void {
  const centerX = position.xMm + layout.columnWidthMm / 2;
  drawStackedFractionText(
    doc,
    centerX,
    position.yMm,
    String(problem.numerator),
    String(problem.denominator),
    config.fontSizePt,
    showAnswers
      ? { kind: 'percent', text: formatFractionPercent(problem.numerator, problem.denominator) }
      : { kind: 'percentBlank', answerStyle: config.answerStyle },
    layout.columnWidthMm,
  );
}

/**
 * 'ofNumber' — precis som 'toPercent': bråket ritas uppställt utan figur,
 * och till höger om strecket står "av {wholeNumber} = {svar}" i stället för
 * "= {procent} %". Svaret är alltid ett jämnt heltal, se wholeNumber i
 * core/fractions.ts.
 */
function drawFractionOfNumberProblem(
  doc: jsPDF,
  problem: FractionProblem,
  position: CellPosition,
  layout: GridLayout,
  config: DocumentConfig,
  showAnswers: boolean,
): void {
  const centerX = position.xMm + layout.columnWidthMm / 2;
  const wholeNumber = problem.wholeNumber!;
  drawStackedFractionText(
    doc,
    centerX,
    position.yMm,
    String(problem.numerator),
    String(problem.denominator),
    config.fontSizePt,
    showAnswers
      ? {
          kind: 'ofNumber',
          wholeNumber,
          answer: (problem.numerator * wholeNumber) / problem.denominator,
        }
      : { kind: 'ofNumberBlank', wholeNumber, answerStyle: config.answerStyle },
    layout.columnWidthMm,
  );
}

/**
 * 'percentOfNumber' — till skillnad från 'toPercent'/'ofNumber' finns inget
 * uppställt bråk att visa (procent är redan given som text), så hela
 * uppgiften skrivs som EN rad: "{percent} % av {wholeNumber} = {svar}", eller
 * med en tomruta i stället för svaret. Centrerad i samma utrymme som
 * drawFractionIdentifyPercentAnswer centrerar sin enda rad i (se
 * fractionStackReachAboveMm) — radhöjden är densamma ('fractionText'), bara
 * utan den stapling av täljare/nämnare som 'toPercent'/'ofNumber' ritar.
 */
function drawFractionPercentOfNumberProblem(
  doc: jsPDF,
  problem: FractionProblem,
  position: CellPosition,
  layout: GridLayout,
  config: DocumentConfig,
  showAnswers: boolean,
): void {
  const centerX = position.xMm + layout.columnWidthMm / 2;
  const baselineY = position.yMm - fractionStackReachAboveMm(config.fontSizePt * MM_PER_PT) / 2;
  const percent = problem.percent!;
  const wholeNumber = problem.wholeNumber!;
  const prefix = `${percent} % av ${wholeNumber} = `;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(config.fontSizePt);

  if (showAnswers) {
    const answer = (percent * wholeNumber) / 100;
    doc.text(`${prefix}${answer}`, centerX, baselineY, { align: 'center' });
    return;
  }

  const blankWidth =
    config.answerStyle === 'box'
      ? BOX_SIZE_MM
      : config.answerStyle === 'line'
        ? LINE_LENGTH_MM
        : doc.getTextWidth(FRACTION_BLANK_PLACEHOLDER);
  const prefixWidth = doc.getTextWidth(prefix);
  const startX = centerX - (prefixWidth + blankWidth) / 2;
  doc.text(prefix, startX, baselineY);
  drawCenteredBlank(doc, startX + prefixWidth + blankWidth / 2, baselineY, config.answerStyle);
}

/**
 * 'addSub' — addition eller subtraktion av två bråk, helt utan figur (samma
 * 'fractionText'-radhöjd som 'toPercent'/'ofNumber'/'percentOfNumber', se
 * renderFractionSheetToPdf). Hela uttrycket byggs som EN rad från vänster
 * till höger — t.ex. "1/2 + 1/4 = 3/4", eller med ett blandat tal i svaret
 * ("3/4 + 6/4 = 2 1/4", se fractionAddSubAnswer i core/fractions.ts) — med
 * de två bråken (och ev. svaret) ritade uppställda precis som
 * drawStackedFractionText, men placerade sida vid sida i stället för
 * centrerade var för sig. Krymper teckenstorleken (ner till
 * MIN_CLOCK_LABEL_FONT_PT) om raden annars skulle bli bredare än kolumnen —
 * samma princip som drawFractionSuffixText.
 */
function drawFractionAddSubProblem(
  doc: jsPDF,
  problem: FractionProblem,
  position: CellPosition,
  layout: GridLayout,
  config: DocumentConfig,
  showAnswers: boolean,
): void {
  const centerX = position.xMm + layout.columnWidthMm / 2;
  const baselineY = position.yMm;
  const opSymbol = ` ${OPERATION_SYMBOLS[problem.operator === 'sub' ? 'sub' : 'add']} `;
  const eqText = ' = ';

  const maxWidthMm = layout.columnWidthMm - 2 * FRACTION_PERCENT_MARGIN_MM;
  let fontSizePt = config.fontSizePt;
  let m = measureFractionAddSub(doc, problem, fontSizePt, opSymbol, eqText, config, showAnswers);
  if (maxWidthMm > 0 && m.totalWidth > maxWidthMm) {
    fontSizePt = Math.max(fontSizePt * (maxWidthMm / m.totalWidth), MIN_CLOCK_LABEL_FONT_PT);
    m = measureFractionAddSub(doc, problem, fontSizePt, opSymbol, eqText, config, showAnswers);
  }

  let x = centerX - m.totalWidth / 2;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(fontSizePt);

  x += m.leftHalfWidth;
  drawPlainStackedFraction(
    doc,
    x,
    baselineY,
    String(problem.numerator),
    String(problem.denominator),
    fontSizePt,
  );
  x += m.leftHalfWidth;

  doc.text(opSymbol, x, baselineY);
  x += m.opWidth;

  x += m.rightHalfWidth;
  drawPlainStackedFraction(
    doc,
    x,
    baselineY,
    String(problem.secondNumerator),
    String(problem.secondDenominator),
    fontSizePt,
  );
  x += m.rightHalfWidth;

  doc.text(eqText, x, baselineY);
  x += m.eqWidth;

  if (showAnswers && m.answer) {
    if (m.answer.numerator === 0) {
      doc.text(String(m.answer.whole), x, baselineY);
    } else {
      if (m.answerWholeText) {
        doc.text(m.answerWholeText, x, baselineY);
        x += doc.getTextWidth(m.answerWholeText);
      }
      x += m.answerHalfWidth;
      drawPlainStackedFraction(
        doc,
        x,
        baselineY,
        String(m.answer.numerator),
        String(m.answer.denominator),
        fontSizePt,
      );
    }
  } else {
    drawCenteredBlank(doc, x + m.answerWidth / 2, baselineY, config.answerStyle);
  }
}

interface FractionAddSubMeasurements {
  leftHalfWidth: number;
  rightHalfWidth: number;
  opWidth: number;
  eqWidth: number;
  answerWidth: number;
  answerHalfWidth: number;
  answerWholeText: string;
  answer?: { whole: number; numerator: number; denominator: number };
  totalWidth: number;
}

/** Mäter upp bredden på varje del av 'addSub'-raden vid en given
 * teckenstorlek — se drawFractionAddSubProblem, som anropar den här en eller
 * två gånger (en gång till, i en mindre storlek, om raden inte ryms). */
function measureFractionAddSub(
  doc: jsPDF,
  problem: FractionProblem,
  fontSizePt: number,
  opSymbol: string,
  eqText: string,
  config: DocumentConfig,
  showAnswers: boolean,
): FractionAddSubMeasurements {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(fontSizePt);

  const leftHalfWidth = fractionHalfWidth(
    doc,
    String(problem.numerator),
    String(problem.denominator),
  );
  const rightHalfWidth = fractionHalfWidth(
    doc,
    String(problem.secondNumerator),
    String(problem.secondDenominator),
  );
  const opWidth = doc.getTextWidth(opSymbol);
  const eqWidth = doc.getTextWidth(eqText);

  let answerWidth: number;
  let answerHalfWidth = 0;
  let answerWholeText = '';
  let answer: { whole: number; numerator: number; denominator: number } | undefined;
  if (showAnswers) {
    answer = fractionAddSubAnswer(problem);
    if (answer.numerator === 0) {
      answerWidth = doc.getTextWidth(String(answer.whole));
    } else {
      answerWholeText = answer.whole > 0 ? `${answer.whole} ` : '';
      answerHalfWidth = fractionHalfWidth(
        doc,
        String(answer.numerator),
        String(answer.denominator),
      );
      answerWidth = doc.getTextWidth(answerWholeText) + answerHalfWidth * 2;
    }
  } else {
    answerWidth =
      config.answerStyle === 'box'
        ? BOX_SIZE_MM
        : config.answerStyle === 'line'
          ? LINE_LENGTH_MM
          : doc.getTextWidth(FRACTION_BLANK_PLACEHOLDER);
  }

  const totalWidth = leftHalfWidth * 2 + opWidth + rightHalfWidth * 2 + eqWidth + answerWidth;
  return {
    leftHalfWidth,
    rightHalfWidth,
    opWidth,
    eqWidth,
    answerWidth,
    answerHalfWidth,
    answerWholeText,
    answer,
    totalWidth,
  };
}

/** Halva bredden av ett uppställt bråk (täljare/streck/nämnare) — samma
 * formel som bråkstreckets halva bredd i drawStackedFractionText. */
function fractionHalfWidth(doc: jsPDF, numeratorText: string, denominatorText: string): number {
  return (
    Math.max(doc.getTextWidth(numeratorText), doc.getTextWidth(denominatorText)) / 2 +
    FRACTION_RULE_PADDING_MM
  );
}

/** Ritar bara täljare/streck/nämnare (ingen suffix) centrerat på `centerX` —
 * samma geometri som drawStackedFractionText, men utan dess suffix-hantering,
 * för att kunna placera flera bråk efter varandra på samma rad (se
 * drawFractionAddSubProblem). */
function drawPlainStackedFraction(
  doc: jsPDF,
  centerX: number,
  baselineY: number,
  numeratorText: string,
  denominatorText: string,
  fontSizePt: number,
): void {
  const { numeratorY, ruleY, denominatorY } = computeFractionStackYs(baselineY, fontSizePt);
  doc.text(numeratorText, centerX, numeratorY, { align: 'center' });
  doc.text(denominatorText, centerX, denominatorY, { align: 'center' });
  const halfWidth = fractionHalfWidth(doc, numeratorText, denominatorText);
  doc.line(centerX - halfWidth, ruleY, centerX + halfWidth, ruleY);
}

/**
 * 'identifyPercent' — samma centrerade plats under figuren som
 * drawStackedFractionBlank/-Text använder för bråket, men EN rad (procent)
 * i stället för två staplade (täljare/nämnare). "%"-tecknet skrivs alltid
 * ut bredvid tomrummet (även innan facit) så att eleven vet vilken enhet
 * som förväntas, samma princip som klockans "__:__"-platshållare.
 */
function drawFractionIdentifyPercentAnswer(
  doc: jsPDF,
  problem: FractionProblem,
  centerX: number,
  baselineY: number,
  answerStyle: DocumentConfig['answerStyle'],
  fontSizePt: number,
  showAnswers: boolean,
): void {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(fontSizePt);

  if (showAnswers) {
    doc.text(formatFractionPercent(problem.numerator, problem.denominator), centerX, baselineY, {
      align: 'center',
    });
    return;
  }

  const suffix = ' %';
  const blankWidth =
    answerStyle === 'box'
      ? BOX_SIZE_MM
      : answerStyle === 'line'
        ? LINE_LENGTH_MM
        : doc.getTextWidth(FRACTION_BLANK_PLACEHOLDER);
  const suffixWidth = doc.getTextWidth(suffix);
  const blankCenterX = centerX - suffixWidth / 2;

  drawCenteredBlank(doc, blankCenterX, baselineY, answerStyle);
  doc.text(suffix, blankCenterX + blankWidth / 2, baselineY);
}

/**
 * T.ex. "75 %" om det går jämnt upp, annars "~33 %" — avrundat till
 * närmaste heltal så att en obekant elev alltid möts av ett rent tal, med
 * "~" som ärlig markering när avrundningen faktiskt tappar information.
 * Tilde i stället för det matematiska tecknet "≈": jsPDF:s inbyggda
 * Helvetica-typsnitt stöder bara WinAnsiEncoding (ungefär Windows-1252) —
 * "≈" (U+2248) saknas där och renderades som rappakalja ("H 3 3" i stället
 * för "33") tills detta upptäcktes genom visuell verifiering av en
 * rasteriserad PDF-sida.
 */
function formatFractionPercent(numerator: number, denominator: number): string {
  const exact = (numerator / denominator) * 100;
  const rounded = Math.round(exact);
  const prefix = Number.isInteger(exact) ? '' : '~';
  return `${prefix}${rounded} %`;
}

/** Kortare än den vanliga BLANK_PLACEHOLDER — en täljare/nämnare är alltid
 * en kort siffra, aldrig ett flercifrigt tal som behöver ett långt streck. */
const FRACTION_BLANK_PLACEHOLDER = '__';
/** BråkstrecKets bredd när det inte finns någon text att mäta upp mot
 * (drawStackedFractionBlank) — samma bredd som en 'line'-tomruta. */
const FRACTION_RULE_MIN_WIDTH_MM = LINE_LENGTH_MM;
/** Luft mellan siffrornas bredd och bråkstreckets kant, per sida. */
const FRACTION_RULE_PADDING_MM = 1.5;

interface FractionStackYs {
  numeratorY: number;
  ruleY: number;
  denominatorY: number;
}

/**
 * Täljare/streck/nämnare staplas med exakt samma avstånd som en operand/rad i
 * uppställningsläget (VERTICAL_LINE_STEP_FACTOR/VERTICAL_RULE_GAP_FACTOR) —
 * samma geometri som layout.ts:s textskalade term reserverat radhöjd
 * utifrån för layoutMode 'fraction' (se computeGridLayout). Används bara för
 * KÄNDA siffror (facit/"shade"-uppgiften) — se computeFractionBlankStackYs
 * för den obesvarade platshållarvarianten, som har en annan (fast) geometri.
 */
function computeFractionStackYs(baselineY: number, fontSizePt: number): FractionStackYs {
  const fontSizeMm = fontSizePt * MM_PER_PT;
  const denominatorY = baselineY;
  const numeratorY = denominatorY - fontSizeMm * VERTICAL_LINE_STEP_FACTOR;
  const ruleY = numeratorY + fontSizeMm * VERTICAL_RULE_GAP_FACTOR;
  return { numeratorY, ruleY, denominatorY };
}

/** Rutans utsträckning ovanför sin baslinje, se drawCenteredBlank — samma
 * "-2"-konvention som layout.ts:s FRACTION_BLANK_BOX_REACH_ABOVE_MM
 * (hårdkodad separat där för att undvika ett cirkulärt beroende; håll de
 * två i synk om BOX_SIZE_MM ändras). */
const FRACTION_BLANK_BOX_REACH_ABOVE_MM = BOX_SIZE_MM - 2;
/**
 * Var strecket sitter, mm ovanför täljarens plats — mitt emellan täljarens
 * ruta (som sträcker sig FRACTION_BLANK_BOX_REACH_ABOVE_MM − 2 mm NEDANFÖR
 * täljarens plats, se drawCenteredBlanks 'box'-fall) och nämnarens ruta (som
 * på motsvarande sätt sträcker sig FRACTION_BLANK_BOX_REACH_ABOVE_MM mm
 * OVANFÖR nämnarens plats), med samma 1,5 mm marginal på båda sidor om
 * strecket. Räkna själv: täljarens rutas nederkant ligger på
 * täljarplatsen+2, nämnarens rutas överkant ligger på
 * täljarplatsen+FRACTION_BLANK_STACK_GAP_MM−FRACTION_BLANK_BOX_REACH_ABOVE_MM
 * — strecket läggs mitt emellan de två.
 */
const FRACTION_BLANK_RULE_OFFSET_MM =
  (2 + (FRACTION_BLANK_STACK_GAP_MM - FRACTION_BLANK_BOX_REACH_ABOVE_MM)) / 2;

/**
 * Geometrin för en OBESVARAD bråkuppgift (täljare/nämnare är tomma platser,
 * inte siffror) — ett FAST avstånd (FRACTION_BLANK_STACK_GAP_MM, se
 * layout.ts) oavsett teckenstorlek, till skillnad från computeFractionStackYs
 * ovan. Svarsstilen 'box' är alltid BOX_SIZE_MM hög oavsett textstorlek, så
 * en textskalad lucka skulle vid en liten teckenstorlek bli mindre än rutan
 * själv och rutorna/strecket krocka — upptäckt genom visuell verifiering
 * (rasteriserade PDF-sidor, se PLAN.md). Samma fasta avstånd används för
 * alla tre svarsstilarna, för ett enhetligt utseende oavsett vilken som är
 * vald (och eftersom layout.ts ändå måste reservera för värsta fallet).
 */
function computeFractionBlankStackYs(baselineY: number): FractionStackYs {
  const denominatorY = baselineY;
  const numeratorY = denominatorY - FRACTION_BLANK_STACK_GAP_MM;
  const ruleY = numeratorY + FRACTION_BLANK_RULE_OFFSET_MM;
  return { numeratorY, ruleY, denominatorY };
}

/** Luft mellan bråkstrecket/procenttexten och nästa kolumn, i mm — samma
 * princip som CLOCK_LABEL_MAX_WIDTH_MARGIN_MM. */
const FRACTION_PERCENT_MARGIN_MM = 2;

/** Vad som (om något) ska stå till höger om bråkstrecket — kända siffror
 * (facit, eller "shade"-uppgiftens givna procent, eller "ofNumber"s
 * uträknade svar) eller en tomruta att fylla i (obesvarad "toPercent"/
 * "ofNumber"). undefined = inget alls (t.ex. "Visa procent" avstängt för
 * identify/shade), se drawFractionProblem. */
type FractionSuffix =
  | { kind: 'percent'; text: string }
  | { kind: 'percentBlank'; answerStyle: DocumentConfig['answerStyle'] }
  | { kind: 'ofNumber'; wholeNumber: number; answer: number }
  | { kind: 'ofNumberBlank'; wholeNumber: number; answerStyle: DocumentConfig['answerStyle'] };

function drawStackedFractionText(
  doc: jsPDF,
  centerX: number,
  baselineY: number,
  numeratorText: string,
  denominatorText: string,
  fontSizePt: number,
  suffix?: FractionSuffix,
  columnWidthMm?: number,
): void {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(fontSizePt);
  const { numeratorY, ruleY, denominatorY } = computeFractionStackYs(baselineY, fontSizePt);

  doc.text(numeratorText, centerX, numeratorY, { align: 'center' });
  doc.text(denominatorText, centerX, denominatorY, { align: 'center' });

  const ruleHalfWidth =
    Math.max(doc.getTextWidth(numeratorText), doc.getTextWidth(denominatorText)) / 2 +
    FRACTION_RULE_PADDING_MM;
  doc.line(centerX - ruleHalfWidth, ruleY, centerX + ruleHalfWidth, ruleY);

  if (suffix === undefined) return;

  switch (suffix.kind) {
    case 'percent':
      drawFractionSuffixText(
        doc,
        centerX,
        ruleHalfWidth,
        ruleY,
        ` = ${suffix.text}`,
        fontSizePt,
        columnWidthMm,
      );
      break;
    case 'percentBlank':
      drawFractionSuffixBlank(
        doc,
        centerX,
        ruleHalfWidth,
        ruleY,
        ' = ',
        ' %',
        suffix.answerStyle,
        fontSizePt,
      );
      break;
    case 'ofNumber':
      drawFractionSuffixText(
        doc,
        centerX,
        ruleHalfWidth,
        ruleY,
        ` av ${suffix.wholeNumber} = ${suffix.answer}`,
        fontSizePt,
        columnWidthMm,
      );
      break;
    case 'ofNumberBlank':
      drawFractionSuffixBlank(
        doc,
        centerX,
        ruleHalfWidth,
        ruleY,
        ` av ${suffix.wholeNumber} = `,
        '',
        suffix.answerStyle,
        fontSizePt,
      );
      break;
  }
}

/**
 * Skriver en färdig text (t.ex. "= 75 %" eller "av 240 = 96") till höger om
 * bråkstrecket, i höjd med strecket (i stället för under nämnaren, som
 * annars hade krävt extra radhöjd — kolumnbredden har oftare ledigt utrymme
 * i sidled, se drawFractionShape). Krymper teckenstorleken (aldrig under
 * MIN_CLOCK_LABEL_FONT_PT, samma princip som drawFittedCenteredClockLabel)
 * om den annars skulle sticka in i nästa kolumn.
 */
function drawFractionSuffixText(
  doc: jsPDF,
  centerX: number,
  ruleHalfWidth: number,
  ruleY: number,
  suffix: string,
  basePt: number,
  columnWidthMm: number | undefined,
): void {
  const startX = centerX + ruleHalfWidth;
  const maxWidthMm =
    columnWidthMm !== undefined
      ? columnWidthMm / 2 - ruleHalfWidth - FRACTION_PERCENT_MARGIN_MM
      : undefined;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(basePt);
  const width = doc.getTextWidth(suffix);
  if (maxWidthMm !== undefined && maxWidthMm > 0 && width > maxWidthMm) {
    doc.setFontSize(Math.max(basePt * (maxWidthMm / width), MIN_CLOCK_LABEL_FONT_PT));
  }
  // Baslinjen sänks en bit under strecket så texten optiskt centreras kring
  // det, i stället för att sitta ovanpå det.
  doc.text(suffix, startX, ruleY + basePt * MM_PER_PT * 0.32);
}

/**
 * Tomrum i stället för svaret (drawFractionSuffixText), i väntan på facit —
 * "toPercent"/"ofNumber" innan facit. Samma tre svarsstilar som resten av
 * dokumentet, positionerat på samma plats till höger om bråkstrecket, med
 * `afterBlank` (t.ex. " %") skrivet ut direkt efter tomrummet så att eleven
 * vet vilken enhet som förväntas (samma princip som klockans "__:__") —
 * "ofNumber" har ingen sådan enhet, så afterBlank är då en tom sträng.
 */
function drawFractionSuffixBlank(
  doc: jsPDF,
  centerX: number,
  ruleHalfWidth: number,
  ruleY: number,
  beforeBlank: string,
  afterBlank: string,
  answerStyle: DocumentConfig['answerStyle'],
  fontSizePt: number,
): void {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(fontSizePt);
  const baselineY = ruleY + fontSizePt * MM_PER_PT * 0.32;

  const startX = centerX + ruleHalfWidth;
  doc.text(beforeBlank, startX, baselineY);
  const beforeWidth = doc.getTextWidth(beforeBlank);

  const blankWidth =
    answerStyle === 'box'
      ? BOX_SIZE_MM
      : answerStyle === 'line'
        ? LINE_LENGTH_MM
        : doc.getTextWidth(FRACTION_BLANK_PLACEHOLDER);
  const blankCenterX = startX + beforeWidth + blankWidth / 2;
  drawCenteredBlank(doc, blankCenterX, baselineY, answerStyle);

  if (afterBlank) {
    doc.text(afterBlank, blankCenterX + blankWidth / 2, baselineY);
  }
}

function drawStackedFractionBlank(
  doc: jsPDF,
  centerX: number,
  baselineY: number,
  answerStyle: DocumentConfig['answerStyle'],
  fontSizePt: number,
): void {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(fontSizePt);
  const { numeratorY, ruleY, denominatorY } = computeFractionBlankStackYs(baselineY);

  drawCenteredBlank(doc, centerX, numeratorY, answerStyle);
  drawCenteredBlank(doc, centerX, denominatorY, answerStyle);
  doc.line(
    centerX - FRACTION_RULE_MIN_WIDTH_MM / 2,
    ruleY,
    centerX + FRACTION_RULE_MIN_WIDTH_MM / 2,
    ruleY,
  );
}

/** Samma tre svarsstilar som resten av dokumentet, men centrerade kring
 * centerX i stället för högerjusterade — se drawOperandBlank för motsvarande
 * högerjusterade variant. */
function drawCenteredBlank(
  doc: jsPDF,
  centerX: number,
  baselineY: number,
  answerStyle: DocumentConfig['answerStyle'],
): void {
  switch (answerStyle) {
    case 'blank':
      doc.text(FRACTION_BLANK_PLACEHOLDER, centerX, baselineY, { align: 'center' });
      break;
    case 'line':
      doc.line(
        centerX - LINE_LENGTH_MM / 2,
        baselineY + 1,
        centerX + LINE_LENGTH_MM / 2,
        baselineY + 1,
      );
      break;
    case 'box':
      doc.rect(centerX - BOX_SIZE_MM / 2, baselineY - BOX_SIZE_MM + 2, BOX_SIZE_MM, BOX_SIZE_MM);
      break;
  }
}

/**
 * Geometriblad delar sidhuvud/sidfot och sidbrytningslogik med de andra
 * renderXToPdf-funktionerna, men har ett eget uppgiftsformat: en måttsatt
 * figur med en svarsrad under, se drawGeometryProblem.
 */
/** Den del av GeometryGeneratorConfig som faktiskt behövs för att RITA ett
 * geometriblad — resten styr bara genereringen, se core/geometry.ts. Samma
 * mönster som ClockDocumentOptions. */
export type GeometryDocumentOptions = Pick<GeometryGeneratorConfig, 'showUnits'>;

export function renderGeometrySheetToPdf(
  problems: GeometryProblem[],
  config: DocumentConfig,
  geometryOptions: GeometryDocumentOptions,
): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const layout = computeGridLayout({
    problemCount: problems.length,
    fontSizePt: config.fontSizePt,
    columns: config.columns,
    layout: 'geometry',
    metrics: layoutMetricsFor(config, problems.length),
  });

  if (layout.pageCount === 0) {
    drawHeader(doc, config, null, false);
    drawFooter(doc, 0, 1, config);
    return doc;
  }

  renderGeometrySection(doc, problems, layout, config, geometryOptions, {
    showAnswers: false,
    sectionLabel: null,
  });

  if (config.includeAnswerKey) {
    doc.addPage();
    renderGeometrySection(doc, problems, layout, config, geometryOptions, {
      showAnswers: true,
      sectionLabel: 'Facit',
    });
  }

  return doc;
}

function renderGeometrySection(
  doc: jsPDF,
  problems: GeometryProblem[],
  layout: GridLayout,
  config: DocumentConfig,
  geometryOptions: GeometryDocumentOptions,
  options: SectionOptions,
): void {
  for (let page = 0; page < layout.pageCount; page++) {
    if (page > 0) {
      doc.addPage();
    }
    const showExampleNote = !options.showAnswers && config.exampleFirst && page === 0;
    if (page === 0) {
      drawHeader(doc, config, options.sectionLabel, showExampleNote);
    }
    for (const position of layout.positions) {
      if (position.page === page) {
        const showAnswers = options.showAnswers || (config.exampleFirst && position.index === 0);
        drawGeometryProblem(
          doc,
          problems[position.index],
          position,
          layout,
          config,
          geometryOptions,
          showAnswers,
        );
      }
    }
    drawFooter(doc, page, layout.pageCount, config);
  }
}

/**
 * Figuren (med sina mått) överst, svarsraden under: "Area = ____ cm²", eller
 * med svaret ifyllt i facit. Etiketten skrivs ut även när bara ett mått är
 * valt — är båda valda växlar uppgifterna mellan area och omkrets, och då
 * måste varje uppgift säga vilket den frågar efter.
 *
 * position.yMm är (liksom i de andra layouterna) baslinjen för radens sista
 * textrad. Figurrutans topp räknas uppåt därifrån med exakt samma tal
 * (geometryFigureSizeMm, GEOMETRY_FIGURE_LABEL_GAP_MM) som layout.ts
 * reserverade radhöjd utifrån.
 */
function drawGeometryProblem(
  doc: jsPDF,
  problem: GeometryProblem,
  position: CellPosition,
  layout: GridLayout,
  config: DocumentConfig,
  geometryOptions: GeometryDocumentOptions,
  showAnswers: boolean,
): void {
  const size = layout.geometryFigureSizeMm!;
  const centerX = position.xMm + layout.columnWidthMm / 2;
  const topY = position.yMm - GEOMETRY_FIGURE_LABEL_GAP_MM - size;

  drawGeometryFigure(
    doc,
    problem,
    centerX,
    topY,
    size,
    geometryOptions.showUnits,
    config.fontSizePt,
  );

  const maxWidthMm = layout.columnWidthMm - GEOMETRY_LABEL_MAX_WIDTH_MARGIN_MM;
  const label = geometryMeasureLabel(problem.measure);
  const unit = geometryOptions.showUnits ? ` ${geometryUnit(problem.measure)}` : '';

  if (showAnswers) {
    drawFittedCenteredClockLabel(
      doc,
      `${label} = ${formatGeometryValue(geometryAnswer(problem))}${unit}`,
      centerX,
      position.yMm,
      maxWidthMm,
      config.fontSizePt,
    );
    return;
  }

  drawCenteredPromptWithBlank(doc, {
    centerX,
    baselineY: position.yMm,
    prompt: `${label} = `,
    suffix: unit,
    answerStyle: config.answerStyle,
    maxWidthMm,
    basePt: config.fontSizePt,
  });
}

/** Samma marginal som geometrins svarsrad, delad här av samma skäl, se
 * drawNumberLineProblem. */
const NUMBERLINE_LABEL_MAX_WIDTH_MARGIN_MM = GEOMETRY_LABEL_MAX_WIDTH_MARGIN_MM;

/**
 * Tallinje-/hundrutablad delar sidhuvud/sidfot och sidbrytningslogik med de
 * andra renderXToPdf-funktionerna, men har ett eget uppgiftsformat: en
 * tallinje eller hundraruta överst, med en svarsrad ("36 + 7 = ____") under —
 * samma uppbyggnad som geometribladets måttsatta figur, se
 * drawNumberLineProblem.
 */
export function renderNumberLineSheetToPdf(
  problems: NumberLineProblem[],
  config: DocumentConfig,
): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const layout = computeGridLayout({
    problemCount: problems.length,
    fontSizePt: config.fontSizePt,
    columns: config.columns,
    layout: 'numberline',
    metrics: layoutMetricsFor(config, problems.length),
  });

  if (layout.pageCount === 0) {
    drawHeader(doc, config, null, false);
    drawFooter(doc, 0, 1, config);
    return doc;
  }

  renderNumberLineSection(doc, problems, layout, config, {
    showAnswers: false,
    sectionLabel: null,
  });

  if (config.includeAnswerKey) {
    doc.addPage();
    renderNumberLineSection(doc, problems, layout, config, {
      showAnswers: true,
      sectionLabel: 'Facit',
    });
  }

  return doc;
}

function renderNumberLineSection(
  doc: jsPDF,
  problems: NumberLineProblem[],
  layout: GridLayout,
  config: DocumentConfig,
  options: SectionOptions,
): void {
  for (let page = 0; page < layout.pageCount; page++) {
    if (page > 0) {
      doc.addPage();
    }
    const showExampleNote = !options.showAnswers && config.exampleFirst && page === 0;
    if (page === 0) {
      drawHeader(doc, config, options.sectionLabel, showExampleNote);
    }
    for (const position of layout.positions) {
      if (position.page === page) {
        const showAnswers = options.showAnswers || (config.exampleFirst && position.index === 0);
        drawNumberLineProblem(doc, problems[position.index], position, layout, config, showAnswers);
      }
    }
    drawFooter(doc, page, layout.pageCount, config);
  }
}

/**
 * Figuren (tallinje eller hundraruta) överst, svarsraden under: "36 + 7 =
 * ____", eller med svaret ifyllt i facit — samma princip som
 * drawGeometryProblem, inklusive hur position.yMm/figurrutans topp hänger
 * ihop med layout.ts:s radhöjdsreservation.
 */
function drawNumberLineProblem(
  doc: jsPDF,
  problem: NumberLineProblem,
  position: CellPosition,
  layout: GridLayout,
  config: DocumentConfig,
  showAnswers: boolean,
): void {
  const size = layout.numberLineFigureSizeMm!;
  const centerX = position.xMm + layout.columnWidthMm / 2;
  const topY = position.yMm - NUMBERLINE_FIGURE_LABEL_GAP_MM - size;

  drawNumberLineFigure(doc, problem, centerX, topY, size, config.fontSizePt, showAnswers);

  const maxWidthMm = layout.columnWidthMm - NUMBERLINE_LABEL_MAX_WIDTH_MARGIN_MM;
  const symbol = OPERATION_SYMBOLS[problem.op];

  if (showAnswers) {
    drawFittedCenteredClockLabel(
      doc,
      `${problem.a} ${symbol} ${problem.b} = ${problem.answer}`,
      centerX,
      position.yMm,
      maxWidthMm,
      config.fontSizePt,
    );
    return;
  }

  drawCenteredPromptWithBlank(doc, {
    centerX,
    baselineY: position.yMm,
    prompt: `${problem.a} ${symbol} ${problem.b} = `,
    answerStyle: config.answerStyle,
    maxWidthMm,
    basePt: config.fontSizePt,
  });
}

/** Samma marginal som geometrins/tallinjens svarsrad, delad här av samma
 * skäl, se drawCoordinateProblem. */
const COORDINATE_LABEL_MAX_WIDTH_MARGIN_MM = GEOMETRY_LABEL_MAX_WIDTH_MARGIN_MM;

/**
 * Koordinatsystemblad delar sidhuvud/sidfot och sidbrytningslogik med de
 * andra renderXToPdf-funktionerna, men har ett eget uppgiftsformat: ett
 * rutnät med en utsatt punkt överst, med en svarsrad under — samma
 * uppbyggnad som tallinje-/hundrutabladet, se drawCoordinateProblem.
 */
/** Den del av CoordinateGeneratorConfig som faktiskt behövs för att RITA ett
 * koordinatsystemblad — count/avoidDuplicates/seed styr bara genereringen,
 * se core/coordinates.ts. Samma mönster som NumberLineDocumentOptions. */
export type CoordinateDocumentOptions = Pick<CoordinateGeneratorConfig, 'quadrants' | 'gridMax'>;

export function renderCoordinateSheetToPdf(
  problems: CoordinateProblem[],
  config: DocumentConfig,
  coordinateOptions: CoordinateDocumentOptions,
): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const layout = computeGridLayout({
    problemCount: problems.length,
    fontSizePt: config.fontSizePt,
    columns: config.columns,
    layout: 'coordinate',
    metrics: layoutMetricsFor(config, problems.length),
  });

  if (layout.pageCount === 0) {
    drawHeader(doc, config, null, false);
    drawFooter(doc, 0, 1, config);
    return doc;
  }

  renderCoordinateSection(doc, problems, layout, config, coordinateOptions, {
    showAnswers: false,
    sectionLabel: null,
  });

  if (config.includeAnswerKey) {
    doc.addPage();
    renderCoordinateSection(doc, problems, layout, config, coordinateOptions, {
      showAnswers: true,
      sectionLabel: 'Facit',
    });
  }

  return doc;
}

function renderCoordinateSection(
  doc: jsPDF,
  problems: CoordinateProblem[],
  layout: GridLayout,
  config: DocumentConfig,
  coordinateOptions: CoordinateDocumentOptions,
  options: SectionOptions,
): void {
  for (let page = 0; page < layout.pageCount; page++) {
    if (page > 0) {
      doc.addPage();
    }
    const showExampleNote = !options.showAnswers && config.exampleFirst && page === 0;
    if (page === 0) {
      drawHeader(doc, config, options.sectionLabel, showExampleNote);
    }
    for (const position of layout.positions) {
      if (position.page === page) {
        const showAnswers = options.showAnswers || (config.exampleFirst && position.index === 0);
        drawCoordinateProblem(
          doc,
          problems[position.index],
          position,
          layout,
          config,
          coordinateOptions,
          showAnswers,
        );
      }
    }
    drawFooter(doc, page, layout.pageCount, config);
  }
}

/**
 * Rutnätet (med den utsatta punkten) överst, svarsraden under:
 * "A(____, ____)", eller med koordinaterna ifyllda i facit — samma princip
 * som drawNumberLineProblem/drawGeometryProblem.
 *
 * 'plot'-uppgifter (se CoordinateDirection) visar INTE punkten i rutnätet
 * förrän facit (samma "läs av"/"rita"-uppdelning som drawClockProblem) —
 * koordinaterna står då redan givna i svarsraden i stället, oförändrat
 * mellan uppgift och facit.
 */
function drawCoordinateProblem(
  doc: jsPDF,
  problem: CoordinateProblem,
  position: CellPosition,
  layout: GridLayout,
  config: DocumentConfig,
  coordinateOptions: CoordinateDocumentOptions,
  showAnswers: boolean,
): void {
  const size = layout.coordinateFigureSizeMm!;
  const centerX = position.xMm + layout.columnWidthMm / 2;
  const topY = position.yMm - COORDINATE_FIGURE_LABEL_GAP_MM - size;

  const isPlotDirection = problem.direction === 'plot';
  const showPoint = showAnswers || !isPlotDirection;
  drawCoordinateFigure(
    doc,
    problem,
    coordinateOptions.quadrants,
    coordinateOptions.gridMax,
    centerX,
    topY,
    size,
    config.fontSizePt,
    showPoint,
  );

  const maxWidthMm = layout.columnWidthMm - COORDINATE_LABEL_MAX_WIDTH_MARGIN_MM;
  const coordinateText = `${problem.label}(${problem.x}, ${problem.y})`;

  if (isPlotDirection || showAnswers) {
    drawFittedCenteredClockLabel(
      doc,
      coordinateText,
      centerX,
      position.yMm,
      maxWidthMm,
      config.fontSizePt,
    );
    return;
  }

  drawCoordinateReadAnswer(
    doc,
    problem.label,
    centerX,
    position.yMm,
    config.answerStyle,
    maxWidthMm,
    config.fontSizePt,
  );
}

/**
 * Mönsterblad delar sidhuvud/sidfot och sidbrytningslogik med de andra
 * renderXToPdf-funktionerna, men har ett eget uppgiftsformat: en rad med
 * termCount termer i följd, där hiddenIndices pekar ut vilka som är tomma,
 * se drawPatternProblem.
 */
/** Den del av PatternGeneratorConfig som faktiskt behövs för att RITA ett
 * mönsterblad — termCount styr radens bredd (se computeGridLayout/
 * resolveColumns i layout.ts), resten styr bara genereringen. Samma mönster
 * som ClockDocumentOptions. */
export type PatternDocumentOptions = Pick<PatternGeneratorConfig, 'termCount'>;

/**
 * Hur bred varje termkolumn behöver vara — EN gemensam bredd för alla
 * termer i hela dokumentet (max antal siffertecken över alla uppgifter och
 * positioner), inte en bredd per index. Det gör att alla tal (och tomrum)
 * tar upp exakt lika stor plats, så följden läses som en rad likvärdiga
 * rutor i stället för tal med olika bredd, samma princip som
 * computeOperandDigitCounts/ProblemMetrics för räknesättsbladet.
 *
 * `fontSizePt` kan vara MINDRE än dokumentets valda teckenstorlek: till
 * skillnad från klockans/bråkets/geometrins figur (som alltid klämmer till
 * sin faktiska kolumnbredd, se computeGridLayout) skalas INTE en talföljds
 * radbredd automatiskt av layout.ts — den beror på termCount, ett fritt
 * användarval som kan göra raden bredare än en manuellt satt (icke-"auto")
 * kolumnbredd. Hela raden krymps därför gemensamt, precis som
 * drawCenteredPromptWithBlank krymper en enskild etikett, annars skulle
 * termerna sticka ut i nästa kolumn.
 */
interface PatternMetrics {
  fontSizePt: number;
  termWidthMm: number;
  separatorWidthMm: number;
}

function computePatternMetrics(
  doc: jsPDF,
  problems: PatternProblem[],
  fontSizePt: number,
  termCount: number,
  maxWidthMm: number,
): PatternMetrics {
  const measure = (pt: number): { termWidthMm: number; separatorWidthMm: number } => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(pt);
    const digitWidthMm = doc.getTextWidth('0');
    let maxDigitCount = 1;
    for (const problem of problems) {
      for (const term of problem.terms) {
        maxDigitCount = Math.max(maxDigitCount, String(term).length);
      }
    }
    return {
      termWidthMm: maxDigitCount * digitWidthMm,
      separatorWidthMm: doc.getTextWidth(PATTERN_SEPARATOR),
    };
  };

  let { termWidthMm, separatorWidthMm } = measure(fontSizePt);
  const naturalWidthMm = (termWidth: number, sepWidth: number): number =>
    termWidth * termCount + (termCount - 1) * sepWidth;

  let effectiveFontSizePt = fontSizePt;
  const totalWidthMm = naturalWidthMm(termWidthMm, separatorWidthMm);
  if (totalWidthMm > maxWidthMm) {
    effectiveFontSizePt = Math.max(
      fontSizePt * (maxWidthMm / totalWidthMm),
      MIN_CLOCK_LABEL_FONT_PT,
    );
    ({ termWidthMm, separatorWidthMm } = measure(effectiveFontSizePt));
  }

  return { fontSizePt: effectiveFontSizePt, termWidthMm, separatorWidthMm };
}

/** Luft mellan varje term i en talföljd, t.ex. "2   4   6   __   10". */
const PATTERN_SEPARATOR = '   ';

export function renderPatternSheetToPdf(
  problems: PatternProblem[],
  config: DocumentConfig,
  patternOptions: PatternDocumentOptions,
): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const layout = computeGridLayout({
    problemCount: problems.length,
    fontSizePt: config.fontSizePt,
    columns: config.columns,
    layout: 'pattern',
    metrics: layoutMetricsFor(config, problems.length),
  });

  if (layout.pageCount === 0) {
    drawHeader(doc, config, null, false);
    drawFooter(doc, 0, 1, config);
    return doc;
  }

  const metrics = computePatternMetrics(
    doc,
    problems,
    config.fontSizePt * PATTERN_FONT_SCALE,
    patternOptions.termCount,
    layout.columnWidthMm - GEOMETRY_LABEL_MAX_WIDTH_MARGIN_MM,
  );

  renderPatternSection(doc, problems, layout, config, metrics, {
    showAnswers: false,
    sectionLabel: null,
  });

  if (config.includeAnswerKey) {
    doc.addPage();
    renderPatternSection(doc, problems, layout, config, metrics, {
      showAnswers: true,
      sectionLabel: 'Facit',
    });
  }

  return doc;
}

function renderPatternSection(
  doc: jsPDF,
  problems: PatternProblem[],
  layout: GridLayout,
  config: DocumentConfig,
  metrics: PatternMetrics,
  options: SectionOptions,
): void {
  for (let page = 0; page < layout.pageCount; page++) {
    if (page > 0) {
      doc.addPage();
    }
    const showExampleNote = !options.showAnswers && config.exampleFirst && page === 0;
    if (page === 0) {
      drawHeader(doc, config, options.sectionLabel, showExampleNote);
    }
    for (const position of layout.positions) {
      if (position.page === page) {
        const showAnswers = options.showAnswers || (config.exampleFirst && position.index === 0);
        drawPatternProblem(
          doc,
          problems[position.index],
          position,
          layout.columnWidthMm,
          config,
          showAnswers,
          metrics,
        );
      }
    }
    drawFooter(doc, page, layout.pageCount, config);
  }
}

/**
 * Ritar termCount termer i följd, var och en högerjusterad inom en
 * gemensam, lika bred kolumn (metrics.termWidthMm) — samma teknik som
 * drawGridProblem använder för operand A/B, så att mellanrummen mellan
 * termerna hamnar på samma x-position rad efter rad oavsett hur många siffror en
 * enskild term råkar ha. Hela raden centreras i kolumnen (layoutColumnWidthMm)
 * i stället för att växa från vänsterkanten, så att talföljden ser ut som en
 * sammanhållen enhet mitt i rutan. Dolda termer (problem.hiddenIndices) ritas
 * som en tom plats med drawOperandBlank, precis som "Saknat tal"-läget i
 * drawGridProblem.
 */
function drawPatternProblem(
  doc: jsPDF,
  problem: PatternProblem,
  position: CellPosition,
  layoutColumnWidthMm: number,
  config: DocumentConfig,
  showAnswers: boolean,
  metrics: PatternMetrics,
): void {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(metrics.fontSizePt);

  const separatorWidth = metrics.separatorWidthMm;
  const termCount = problem.terms.length;
  const rowWidthMm = metrics.termWidthMm * termCount + separatorWidth * Math.max(0, termCount - 1);
  let x = position.xMm + (layoutColumnWidthMm - rowWidthMm) / 2;

  problem.terms.forEach((term, index) => {
    const slotWidthMm = metrics.termWidthMm;
    const rightEdgeX = x + slotWidthMm;
    const isHidden = !showAnswers && problem.hiddenIndices.includes(index);

    if (isHidden) {
      drawOperandBlank(doc, rightEdgeX, position.yMm, slotWidthMm, config.answerStyle);
    } else {
      doc.text(String(term), rightEdgeX, position.yMm, { align: 'right' });
    }

    x = rightEdgeX;
    if (index < problem.terms.length - 1) {
      doc.text(PATTERN_SEPARATOR, x, position.yMm);
      x += separatorWidth;
    }
  });
}

/** Luft mellan figurrutan/kolumnkanten och en centrerad textrad — samma
 * marginal som geometrins svarsrad använder, delad här av samma skäl. */
const EQUATION_LABEL_MAX_WIDTH_MARGIN_MM = GEOMETRY_LABEL_MAX_WIDTH_MARGIN_MM;

/**
 * "x + 5" eller "12 - x" — den obekanta operanden skrivs som bokstaven x,
 * den kända skrivs ut som siffra. Reser inte in räknesättets ² eller andra
 * WinAnsi-känsliga tecken, bara +/−/×/÷ som redan används i OPERATION_SYMBOLS.
 */
function formatEquationLeftSide(problem: EquationProblem): string {
  const symbol = OPERATION_SYMBOLS[problem.op];
  const left = problem.unknownSlot === 'a' ? 'x' : String(problem.a);
  const right = problem.unknownSlot === 'b' ? 'x' : String(problem.b);
  return `${left} ${symbol} ${right}`;
}

/**
 * Ekvationsblad delar sidhuvud/sidfot och sidbrytningslogik med de andra
 * renderXToPdf-funktionerna. Uppgiftsformatet beror på varje uppgifts direction:
 * 'symbolic' — en centrerad rad "x + 5 = 12   x = ____", se
 * drawEquationSymbolicProblem. 'word' — en radbruten textuppgift plus en
 * egen "Svar: ..."-rad, se drawEquationWordProblem. Det är den enda delen av
 * EquationGeneratorConfig som behöver finnas kvar vid ritningen (resten
 * påverkar bara genereringen), därav EquationDocumentOptions — samma mönster
 * som ClockDocumentOptions/PatternDocumentOptions. Ingår textuppgifter
 * används textuppgifternas (högre) radhöjd för hela sidan, även för de
 * symboliska raderna.
 */
export type EquationDocumentOptions = Pick<
  EquationGeneratorConfig,
  'directions' | 'wordDifficulty'
>;

/** 'equationWord'/'equationWordMedium'/'equationWordHard' beroende på
 * svårighetsgrad, se EQUATION_WORD_MAX_LINES_BY_DIFFICULTY nedan för samma
 * uppdelning. Delad av renderEquationSheetToPdf (väljer layoutMode) och
 * drawEquationWordProblem (väljer radantal att radbryta till). */
function equationWordLayoutMode(wordDifficulty: EquationWordDifficulty): DocumentLayoutMode {
  return wordDifficulty === 'hard'
    ? 'equationWordHard'
    : wordDifficulty === 'medium'
      ? 'equationWordMedium'
      : 'equationWord';
}

/** Hur många rader frågan radbryts till innan teckenstorleken krymps, per
 * svårighetsgrad — layout.ts har reserverat exakt lika mycket radhöjd för
 * respektive läge, se EQUATION_WORD_QUESTION_MAX_LINES m.fl. där. */
const EQUATION_WORD_MAX_LINES_BY_DIFFICULTY: Record<EquationWordDifficulty, number> = {
  easy: EQUATION_WORD_QUESTION_MAX_LINES,
  medium: EQUATION_WORD_MEDIUM_QUESTION_MAX_LINES,
  hard: EQUATION_WORD_HARD_QUESTION_MAX_LINES,
};

/**
 * Bredden (vid config.fontSizePt) av det längsta "vänsterled = resultat   x = "
 * bland alla symboliska uppgifter på bladet. Samma tal används för varenda
 * rad (se promptSlotWidthMm i drawEquationSymbolicProblem) så att "x = ____"
 * hamnar på exakt samma x-position oavsett hur kort eller långt just den
 * radens vänsterled/resultat råkar vara — ekvationerna "tar lika mycket
 * plats" och kolumnens svarsfält linjerar rakt under varandra.
 */
function computeEquationPromptSlotWidthMm(
  doc: jsPDF,
  problems: EquationProblem[],
  basePt: number,
): number {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(basePt);
  let maxWidth = 0;
  for (const problem of problems) {
    if (problem.direction === 'word') {
      continue;
    }
    const prompt = `${formatEquationLeftSide(problem)} = ${problem.result}   x = `;
    maxWidth = Math.max(maxWidth, doc.getTextWidth(prompt));
  }
  return maxWidth;
}

/**
 * Samma idé som computeEquationPromptSlotWidthMm, men för facitets svarstal
 * (x:s värde) i stället för vänsterledet — så att "x = <svar>" i facit
 * centreras utifrån en konstant total bredd (promptSlotWidthMm +
 * answerSlotWidthMm) och därmed hamnar på samma x-position rad för rad, i
 * stället för att flytta sig med antalet siffror i just det svaret.
 */
function computeEquationAnswerSlotWidthMm(
  doc: jsPDF,
  problems: EquationProblem[],
  basePt: number,
): number {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(basePt);
  let maxWidth = 0;
  for (const problem of problems) {
    if (problem.direction === 'word') {
      continue;
    }
    maxWidth = Math.max(maxWidth, doc.getTextWidth(String(equationAnswer(problem))));
  }
  return maxWidth;
}

export function renderEquationSheetToPdf(
  problems: EquationProblem[],
  config: DocumentConfig,
  equationOptions: EquationDocumentOptions,
): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const layout = computeGridLayout({
    problemCount: problems.length,
    fontSizePt: config.fontSizePt,
    columns: config.columns,
    layout: equationOptions.directions.includes('word')
      ? equationWordLayoutMode(equationOptions.wordDifficulty)
      : 'equation',
    metrics: layoutMetricsFor(config, problems.length),
  });

  if (layout.pageCount === 0) {
    drawHeader(doc, config, null, false);
    drawFooter(doc, 0, 1, config);
    return doc;
  }

  const promptSlotWidthMm = computeEquationPromptSlotWidthMm(doc, problems, config.fontSizePt);
  const answerSlotWidthMm = computeEquationAnswerSlotWidthMm(doc, problems, config.fontSizePt);

  renderEquationSection(
    doc,
    problems,
    layout,
    config,
    equationOptions,
    promptSlotWidthMm,
    answerSlotWidthMm,
    {
      showAnswers: false,
      sectionLabel: null,
    },
  );

  if (config.includeAnswerKey) {
    doc.addPage();
    renderEquationSection(
      doc,
      problems,
      layout,
      config,
      equationOptions,
      promptSlotWidthMm,
      answerSlotWidthMm,
      {
        showAnswers: true,
        sectionLabel: 'Facit',
      },
    );
  }

  return doc;
}

function renderEquationSection(
  doc: jsPDF,
  problems: EquationProblem[],
  layout: GridLayout,
  config: DocumentConfig,
  equationOptions: EquationDocumentOptions,
  promptSlotWidthMm: number,
  answerSlotWidthMm: number,
  options: SectionOptions,
): void {
  for (let page = 0; page < layout.pageCount; page++) {
    if (page > 0) {
      doc.addPage();
    }
    const showExampleNote = !options.showAnswers && config.exampleFirst && page === 0;
    if (page === 0) {
      drawHeader(doc, config, options.sectionLabel, showExampleNote);
    }
    for (const position of layout.positions) {
      if (position.page === page) {
        const showAnswers = options.showAnswers || (config.exampleFirst && position.index === 0);
        if (problems[position.index].direction === 'word') {
          drawEquationWordProblem(
            doc,
            problems[position.index],
            position,
            layout,
            config,
            showAnswers,
            EQUATION_WORD_MAX_LINES_BY_DIFFICULTY[equationOptions.wordDifficulty],
          );
        } else {
          drawEquationSymbolicProblem(
            doc,
            problems[position.index],
            position,
            layout,
            config,
            showAnswers,
            promptSlotWidthMm,
            answerSlotWidthMm,
          );
        }
      }
    }
    drawFooter(doc, page, layout.pageCount, config);
  }
}

/**
 * "x + 5 = 12   x = ____" (eller med svaret ifyllt i facit) — centrerad som
 * en helhet i kolumnen, precis som geometrins "Area = ____ cm²". Både den
 * tomma och den ifyllda varianten reserverar samma promptSlotWidthMm (se
 * computeEquationPromptSlotWidthMm) åt "vänsterled = resultat   x = ", så
 * att "x = ____"/"x = <svar>" hamnar på samma x-position rad för rad även
 * när vänsterledet varierar i längd.
 */
function drawEquationSymbolicProblem(
  doc: jsPDF,
  problem: EquationProblem,
  position: CellPosition,
  layout: GridLayout,
  config: DocumentConfig,
  showAnswers: boolean,
  promptSlotWidthMm: number,
  answerSlotWidthMm: number,
): void {
  const centerX = position.xMm + layout.columnWidthMm / 2;
  const maxWidthMm = layout.columnWidthMm - EQUATION_LABEL_MAX_WIDTH_MARGIN_MM;
  const leftSide = formatEquationLeftSide(problem);
  const prompt = `${leftSide} = ${problem.result}   x = `;

  if (showAnswers) {
    drawAlignedPromptAnswerRow(
      doc,
      prompt,
      String(equationAnswer(problem)),
      centerX,
      position.yMm,
      maxWidthMm,
      config.fontSizePt,
      promptSlotWidthMm,
      answerSlotWidthMm,
    );
    return;
  }

  drawCenteredPromptWithBlank(doc, {
    centerX,
    baselineY: position.yMm,
    prompt,
    answerStyle: config.answerStyle,
    maxWidthMm,
    basePt: config.fontSizePt,
    promptSlotWidthMm,
  });
}

/**
 * Facit-varianten av drawCenteredPromptWithBlank: samma teknik (prompten
 * högerjusteras mot slottets slut, se promptSlotWidthMm där) men skriver ut
 * svarstexten direkt i stället för ett tomrum, eftersom facitraden inte ska
 * ha någon ifyllbar plats. Centreringen görs mot den FASTA totalbredden
 * promptSlotWidthMm + answerSlotWidthMm (längsta vänsterled/prompt
 * respektive längsta svarstext på hela bladet) i stället för just den här
 * radens egna bredder — annars skulle svarsdelen flytta sig i sidled
 * beroende på hur lång just den radens prompt eller svar råkar vara. Delad
 * av ekvationsbladets "x = <svar>" (se computeEquationPromptSlotWidthMm/
 * computeEquationAnswerSlotWidthMm) och enhetsbytesbladets "<svar> <enhet>"
 * (se computeMeasurementPromptSlotWidthMm/computeMeasurementAnswerSlotWidthMm).
 */
function drawAlignedPromptAnswerRow(
  doc: jsPDF,
  prompt: string,
  answerText: string,
  centerX: number,
  baselineY: number,
  maxWidthMm: number,
  basePt: number,
  promptSlotWidthMm: number,
  answerSlotWidthMm: number,
): void {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(basePt);

  let promptWidth = doc.getTextWidth(prompt);
  let totalWidth = promptSlotWidthMm + answerSlotWidthMm;
  let fontSizePt = basePt;
  if (totalWidth > maxWidthMm) {
    fontSizePt = Math.max(basePt * (maxWidthMm / totalWidth), MIN_CLOCK_LABEL_FONT_PT);
    doc.setFontSize(fontSizePt);
    promptWidth = doc.getTextWidth(prompt);
  }

  const scale = fontSizePt / basePt;
  const slotWidth = promptSlotWidthMm * scale;
  totalWidth = slotWidth + answerSlotWidthMm * scale;

  const startX = centerX - totalWidth / 2;
  doc.text(prompt, startX + (slotWidth - promptWidth), baselineY);
  doc.text(answerText, startX + slotWidth, baselineY);
}

/**
 * Radbryter `text` (via jsPDF:s egen splitTextToSize, som känner till det
 * redan uppsatta typsnittet/storleken) till högst `maxLines` rader —
 * krymper teckenstorleken stegvis (aldrig under MIN_CLOCK_LABEL_FONT_PT,
 * samma säkerhetsgolv som drawFittedCenteredClockLabel) om texten annars
 * skulle bli för många rader vid den begärda storleken. `maxLines` är en av
 * EQUATION_WORD_QUESTION_MAX_LINES/_MEDIUM_/_HARD_ (se
 * EQUATION_WORD_MAX_LINES_BY_DIFFICULTY ovan) — layout.ts:s
 * computeGridLayout har reserverat radhöjd för exakt lika många rader (+1
 * för svarsraden).
 */
function fitEquationWordLines(
  doc: jsPDF,
  text: string,
  maxWidthMm: number,
  basePt: number,
  maxLines: number,
): { lines: string[]; fontSizePt: number } {
  let fontSizePt = basePt;
  for (;;) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(fontSizePt);
    const lines = doc.splitTextToSize(text, maxWidthMm) as string[];
    if (lines.length <= maxLines || fontSizePt <= MIN_CLOCK_LABEL_FONT_PT) {
      return { lines, fontSizePt };
    }
    fontSizePt = Math.max(fontSizePt * 0.92, MIN_CLOCK_LABEL_FONT_PT);
  }
}

/**
 * En textuppgift ("Anna hade några kulor...") radbruten och centrerad rad
 * för rad, med en egen "Svar: ____"-rad (eller, i facit, den färdiga
 * "Svar: 7 kulor"-raden från problem.word.answerLine) under frågan.
 * position.yMm är — precis som i drawVerticalProblem — den SISTA radens
 * (svarsradens) baslinje; frågans rader byggs uppåt därifrån, alltid
 * "hopklumpade" mot svarsraden oavsett hur många rader frågan själv blev.
 * `maxLines` beror på svårighetsgrad, se EQUATION_WORD_MAX_LINES_BY_DIFFICULTY.
 */
function drawEquationWordProblem(
  doc: jsPDF,
  problem: EquationProblem,
  position: CellPosition,
  layout: GridLayout,
  config: DocumentConfig,
  showAnswers: boolean,
  maxLines: number,
): void {
  const centerX = position.xMm + layout.columnWidthMm / 2;
  const maxWidthMm = layout.columnWidthMm - EQUATION_LABEL_MAX_WIDTH_MARGIN_MM;

  const { lines, fontSizePt } = fitEquationWordLines(
    doc,
    problem.word.question,
    maxWidthMm,
    config.fontSizePt,
    maxLines,
  );

  const fontSizeMm = fontSizePt * MM_PER_PT;
  const lineStepMm = fontSizeMm * VERTICAL_LINE_STEP_FACTOR;
  const svarY = position.yMm;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(fontSizePt);
  for (let i = 0; i < lines.length; i++) {
    const y = svarY - (lines.length - i) * lineStepMm;
    doc.text(lines[i], centerX, y, { align: 'center' });
  }

  if (showAnswers) {
    drawFittedCenteredClockLabel(
      doc,
      problem.word.answerLine,
      centerX,
      svarY,
      maxWidthMm,
      fontSizePt,
    );
    return;
  }

  drawCenteredPromptWithBlank(doc, {
    centerX,
    baselineY: svarY,
    prompt: 'Svar: ',
    answerStyle: config.answerStyle,
    maxWidthMm,
    basePt: fontSizePt,
  });
}

/** Luft mellan kolumnkanten och en centrerad textrad — samma marginal som
 * geometrins/ekvationens svarsrad använder, delad här av samma skäl. */
const MEASUREMENT_LABEL_MAX_WIDTH_MARGIN_MM = GEOMETRY_LABEL_MAX_WIDTH_MARGIN_MM;

function measurementPrompt(problem: MeasurementProblem): string {
  return `${problem.fromValue} ${problem.fromUnit} = `;
}

/**
 * Bredden (vid config.fontSizePt) av det längsta "<värde> <enhet> = " bland
 * alla uppgifter på bladet. Samma tal används för varenda rad (se
 * promptSlotWidthMm i drawMeasurementProblem) så att tomrummet hamnar på
 * exakt samma x-position oavsett hur långt just den radens tal/enhet råkar
 * vara — precis som computeEquationPromptSlotWidthMm gör för ekvationernas
 * vänsterled.
 */
function computeMeasurementPromptSlotWidthMm(
  doc: jsPDF,
  problems: MeasurementProblem[],
  basePt: number,
): number {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(basePt);
  let maxWidth = 0;
  for (const problem of problems) {
    maxWidth = Math.max(maxWidth, doc.getTextWidth(measurementPrompt(problem)));
  }
  return maxWidth;
}

/**
 * Samma idé som computeMeasurementPromptSlotWidthMm, men för suffixet
 * (" <till-enhet>") — reserverar en fast bredd åt den delen av raden så att
 * tomrummet inte flyttar sig i sidled när till-enheten varierar i längd
 * (t.ex. "cm" kontra "dl"), se suffixSlotWidthMm i drawCenteredPromptWithBlank.
 */
function computeMeasurementSuffixSlotWidthMm(
  doc: jsPDF,
  problems: MeasurementProblem[],
  basePt: number,
): number {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(basePt);
  let maxWidth = 0;
  for (const problem of problems) {
    maxWidth = Math.max(maxWidth, doc.getTextWidth(` ${problem.toUnit}`));
  }
  return maxWidth;
}

/**
 * Samma idé som computeEquationAnswerSlotWidthMm, men för enhetsbytets
 * "<svar> <till-enhet>" i stället för ekvationens rena svarstal — så att
 * facitradens svarsdel centreras utifrån en konstant total bredd
 * (promptSlotWidthMm + answerSlotWidthMm) och hamnar på samma x-position
 * rad för rad, i stället för att flytta sig med hur långa just det svarets
 * tal och enhet råkar vara.
 */
function computeMeasurementAnswerSlotWidthMm(
  doc: jsPDF,
  problems: MeasurementProblem[],
  basePt: number,
): number {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(basePt);
  let maxWidth = 0;
  for (const problem of problems) {
    maxWidth = Math.max(maxWidth, doc.getTextWidth(`${problem.answerText} ${problem.toUnit}`));
  }
  return maxWidth;
}

/**
 * Enhetsbytesblad delar sidhuvud/sidfot och sidbrytningslogik med de andra
 * renderXToPdf-funktionerna, men har ett eget uppgiftsformat: en centrerad
 * rad "3,5 m = ____ cm", se drawMeasurementProblem. Precis som
 * EquationGeneratorConfig behövs ingen del av MeasurementGeneratorConfig
 * kvar vid ritningen (bara vid genereringen), så det finns ingen
 * MeasurementDocumentOptions-typ.
 */
export function renderMeasurementSheetToPdf(
  problems: MeasurementProblem[],
  config: DocumentConfig,
): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const layout = computeGridLayout({
    problemCount: problems.length,
    fontSizePt: config.fontSizePt,
    columns: config.columns,
    layout: 'measurement',
    metrics: layoutMetricsFor(config, problems.length),
  });

  if (layout.pageCount === 0) {
    drawHeader(doc, config, null, false);
    drawFooter(doc, 0, 1, config);
    return doc;
  }

  const promptSlotWidthMm = computeMeasurementPromptSlotWidthMm(doc, problems, config.fontSizePt);
  const suffixSlotWidthMm = computeMeasurementSuffixSlotWidthMm(doc, problems, config.fontSizePt);
  const answerSlotWidthMm = computeMeasurementAnswerSlotWidthMm(doc, problems, config.fontSizePt);

  renderMeasurementSection(
    doc,
    problems,
    layout,
    config,
    promptSlotWidthMm,
    suffixSlotWidthMm,
    answerSlotWidthMm,
    {
      showAnswers: false,
      sectionLabel: null,
    },
  );

  if (config.includeAnswerKey) {
    doc.addPage();
    renderMeasurementSection(
      doc,
      problems,
      layout,
      config,
      promptSlotWidthMm,
      suffixSlotWidthMm,
      answerSlotWidthMm,
      {
        showAnswers: true,
        sectionLabel: 'Facit',
      },
    );
  }

  return doc;
}

function renderMeasurementSection(
  doc: jsPDF,
  problems: MeasurementProblem[],
  layout: GridLayout,
  config: DocumentConfig,
  promptSlotWidthMm: number,
  suffixSlotWidthMm: number,
  answerSlotWidthMm: number,
  options: SectionOptions,
): void {
  for (let page = 0; page < layout.pageCount; page++) {
    if (page > 0) {
      doc.addPage();
    }
    const showExampleNote = !options.showAnswers && config.exampleFirst && page === 0;
    if (page === 0) {
      drawHeader(doc, config, options.sectionLabel, showExampleNote);
    }
    for (const position of layout.positions) {
      if (position.page === page) {
        const showAnswers = options.showAnswers || (config.exampleFirst && position.index === 0);
        drawMeasurementProblem(
          doc,
          problems[position.index],
          position,
          layout,
          config,
          showAnswers,
          promptSlotWidthMm,
          suffixSlotWidthMm,
          answerSlotWidthMm,
        );
      }
    }
    drawFooter(doc, page, layout.pageCount, config);
  }
}

/**
 * "3,5 m = ____ cm" (eller med svaret ifyllt i facit) — centrerad som en
 * helhet i kolumnen, precis som ekvationens "x + 5 = 12   x = ____". Både
 * den tomma och den ifyllda varianten reserverar samma promptSlotWidthMm/
 * suffixSlotWidthMm/answerSlotWidthMm (se compute*-funktionerna ovan) åt
 * "<värde> <enhet> = " respektive " <till-enhet>"/"<svar> <till-enhet>", så
 * att tomrummet och facitsvaret hamnar på exakt samma x-position rad för
 * rad även när talen/enheterna varierar i längd — uppgifterna tar därmed
 * lika mycket plats i kolumnen.
 */
function drawMeasurementProblem(
  doc: jsPDF,
  problem: MeasurementProblem,
  position: CellPosition,
  layout: GridLayout,
  config: DocumentConfig,
  showAnswers: boolean,
  promptSlotWidthMm: number,
  suffixSlotWidthMm: number,
  answerSlotWidthMm: number,
): void {
  const centerX = position.xMm + layout.columnWidthMm / 2;
  const maxWidthMm = layout.columnWidthMm - MEASUREMENT_LABEL_MAX_WIDTH_MARGIN_MM;
  const prompt = measurementPrompt(problem);

  if (showAnswers) {
    drawAlignedPromptAnswerRow(
      doc,
      prompt,
      `${problem.answerText} ${problem.toUnit}`,
      centerX,
      position.yMm,
      maxWidthMm,
      config.fontSizePt,
      promptSlotWidthMm,
      answerSlotWidthMm,
    );
    return;
  }

  drawCenteredPromptWithBlank(doc, {
    centerX,
    baselineY: position.yMm,
    prompt,
    suffix: ` ${problem.toUnit}`,
    answerStyle: config.answerStyle,
    maxWidthMm,
    basePt: config.fontSizePt,
    promptSlotWidthMm,
    suffixSlotWidthMm,
  });
}

/**
 * T.ex. "0,25" (decimaltal, svenskt decimalkomma) eller "8" (heltal, oförändrat)
 * — `problem.a`/`problem.b`/`problem.answer` är alla plana JS-nummer, men
 * konstruerade (se core/decimals.ts:s multiplyByFactor) så att de ALDRIG har
 * flyttalsbrus: String() ger alltid exakt rätt antal decimaler.
 */
function formatDecimalOperand(n: number): string {
  return Number.isInteger(n) ? String(n) : String(n).replace('.', ',');
}

/**
 * Delar upp en formaterad decimaltext i heltalsdel (utan komma) och
 * decimaldel (kommat plus siffrorna efter, eller tom sträng för ett rent
 * heltal) — används för att kunna linjera decimalkommat i uppställningsläget
 * (se drawDecimalVerticalProblem). Höger- justering av HELA strängen (som
 * grid-läget gör) skulle annars slå fel så fort bara ett av de två staplade
 * talen har decimaler — "8" skulle hamna under "5" i "0,25" i stället för
 * under dess ones-siffra "0".
 */
function splitDecimalText(text: string): { intPart: string; fracPart: string } {
  const commaIndex = text.indexOf(',');
  return commaIndex === -1
    ? { intPart: text, fracPart: '' }
    : { intPart: text.slice(0, commaIndex), fracPart: text.slice(commaIndex) };
}

interface DecimalProblemMetrics {
  /** Grid-läge: hela strängens bredd per kolumn — bara vanlig
   * högerjustering, ingen komma-linjering mellan A och B behövs när de ändå
   * står på samma rad (se drawDecimalGridProblem). */
  gridSlotAWidthMm: number;
  gridSlotBWidthMm: number;
  /** Uppställningsläge: A, B och svaret delar en och samma kolumn och ska
   * komma-linjeras, så heltalsdel/decimaldel mäts separat (se
   * drawDecimalVerticalProblem). */
  verticalIntWidthMm: number;
  verticalFracWidthMm: number;
  operatorSlotWidthMm: number;
}

function computeDecimalProblemMetrics(
  doc: jsPDF,
  problems: DecimalProblem[],
  fontSizePt: number,
): DecimalProblemMetrics {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(fontSizePt);

  let gridSlotAWidthMm = 0;
  let gridSlotBWidthMm = 0;
  let verticalIntWidthMm = 0;
  let verticalFracWidthMm = 0;

  const measureVertical = (text: string): void => {
    const { intPart, fracPart } = splitDecimalText(text);
    verticalIntWidthMm = Math.max(verticalIntWidthMm, doc.getTextWidth(intPart));
    verticalFracWidthMm = Math.max(verticalFracWidthMm, doc.getTextWidth(fracPart));
  };

  for (const problem of problems) {
    const aText = formatDecimalOperand(problem.a);
    const bText = formatDecimalOperand(problem.b);
    gridSlotAWidthMm = Math.max(gridSlotAWidthMm, doc.getTextWidth(aText));
    gridSlotBWidthMm = Math.max(gridSlotBWidthMm, doc.getTextWidth(bText));
    measureVertical(aText);
    measureVertical(bText);
    measureVertical(formatDecimalOperand(problem.answer));
  }

  const operatorSlotWidthMm = Math.max(
    doc.getTextWidth(OPERATION_SYMBOLS.mul),
    doc.getTextWidth(OPERATION_SYMBOLS.div),
  );

  return {
    gridSlotAWidthMm,
    gridSlotBWidthMm,
    verticalIntWidthMm,
    verticalFracWidthMm,
    operatorSlotWidthMm,
  };
}

/**
 * Decimaltalsblad delar sidhuvud/sidfot och sidbrytningslogik med
 * renderProblemsToPdf, och precis som räknesättsbladet stödjer det BÅDA
 * uppställningslägena (config.layout) — till skillnad från
 * ekvationens/mätningens enda centrerade rad. Egna metrics/rita-funktioner
 * i stället för att återanvända computeProblemMetrics/drawGridProblem m.fl.
 * eftersom decimaltal behöver svenskt decimalkomma och (i uppställningsläget)
 * komma-linjering, som den delade Problem-vägen inte känner till — se
 * formatDecimalOperand/splitDecimalText.
 */
export function renderDecimalSheetToPdf(problems: DecimalProblem[], config: DocumentConfig): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const layout = computeGridLayout({
    problemCount: problems.length,
    fontSizePt: config.fontSizePt,
    columns: config.columns,
    layout: config.layout,
    metrics: layoutMetricsFor(config, problems.length),
  });

  if (layout.pageCount === 0) {
    drawHeader(doc, config, null, false);
    drawFooter(doc, 0, 1, config);
    return doc;
  }

  const metrics = computeDecimalProblemMetrics(doc, problems, config.fontSizePt);

  renderDecimalSection(doc, problems, layout, config, metrics, {
    showAnswers: false,
    sectionLabel: null,
  });

  if (config.includeAnswerKey) {
    doc.addPage();
    renderDecimalSection(doc, problems, layout, config, metrics, {
      showAnswers: true,
      sectionLabel: 'Facit',
    });
  }

  return doc;
}

function renderDecimalSection(
  doc: jsPDF,
  problems: DecimalProblem[],
  layout: GridLayout,
  config: DocumentConfig,
  metrics: DecimalProblemMetrics,
  options: SectionOptions,
): void {
  for (let page = 0; page < layout.pageCount; page++) {
    if (page > 0) {
      doc.addPage();
    }
    const showExampleNote = !options.showAnswers && config.exampleFirst && page === 0;
    if (page === 0) {
      drawHeader(doc, config, options.sectionLabel, showExampleNote);
    }
    for (const position of layout.positions) {
      if (position.page === page) {
        const showAnswers = options.showAnswers || (config.exampleFirst && position.index === 0);
        drawDecimalProblem(doc, problems[position.index], position, config, showAnswers, metrics);
      }
    }
    drawFooter(doc, page, layout.pageCount, config);
  }
}

function drawDecimalProblem(
  doc: jsPDF,
  problem: DecimalProblem,
  position: CellPosition,
  config: DocumentConfig,
  showAnswers: boolean,
  metrics: DecimalProblemMetrics,
): void {
  if (config.layout === 'vertical') {
    drawDecimalVerticalProblem(doc, problem, position, config, showAnswers, metrics);
  } else {
    drawDecimalGridProblem(doc, problem, position, config, showAnswers, metrics);
  }
}

/**
 * Vågrätt: "8 × 0,25 = ____" — samma uppbyggnad som drawGridProblem, men
 * utan "Saknat tal" (decimaltalsbladet har inget sådant läge: svaret är
 * alltid den enda tomma platsen) och med formatDecimalOperand i stället för
 * en rå String().
 */
function drawDecimalGridProblem(
  doc: jsPDF,
  problem: DecimalProblem,
  position: CellPosition,
  config: DocumentConfig,
  showAnswers: boolean,
  metrics: DecimalProblemMetrics,
): void {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(config.fontSizePt);

  const aX = position.xMm + metrics.gridSlotAWidthMm;
  doc.text(formatDecimalOperand(problem.a), aX, position.yMm, { align: 'right' });

  const symbol = OPERATION_SYMBOLS[problem.op];
  const symbolSlotStartX = aX + SYMBOL_GAP_MM;
  const symbolWidth = doc.getTextWidth(symbol);
  doc.text(
    symbol,
    symbolSlotStartX + (metrics.operatorSlotWidthMm - symbolWidth) / 2,
    position.yMm,
  );

  const bX =
    symbolSlotStartX + metrics.operatorSlotWidthMm + SYMBOL_GAP_MM + metrics.gridSlotBWidthMm;
  doc.text(formatDecimalOperand(problem.b), bX, position.yMm, { align: 'right' });

  const equalsX = bX + SYMBOL_GAP_MM;
  doc.text('=', equalsX, position.yMm);

  const answerX = equalsX + doc.getTextWidth('=') + GAP_AFTER_PROMPT_MM;

  if (showAnswers) {
    doc.text(formatDecimalOperand(problem.answer), answerX, position.yMm);
    return;
  }

  switch (config.answerStyle) {
    case 'blank':
      doc.text(BLANK_PLACEHOLDER, answerX, position.yMm);
      break;
    case 'line':
      doc.line(answerX, position.yMm + 1, answerX + LINE_LENGTH_MM, position.yMm + 1);
      break;
    case 'box':
      doc.rect(answerX, position.yMm - BOX_SIZE_MM + 2, BOX_SIZE_MM, BOX_SIZE_MM);
      break;
  }
}

/**
 * Skriver ut en decimaltext med decimalkommat linjerat mot `decimalPointX`
 * i stället för hela strängens högerkant — heltalsdelen högerjusteras mot
 * den gemensamma punkten, decimaldelen (kommat + siffrorna efter) fortsätter
 * sedan åt höger DÄRIFRÅN. Ett rent heltal (tom fracPart) hamnar därför
 * ändå rätt: det får bara sin heltalsdel ritad, med samma högerkant som
 * grannradens heltalsdel, se splitDecimalText.
 */
function drawAlignedDecimal(doc: jsPDF, text: string, decimalPointX: number, yMm: number): void {
  const { intPart, fracPart } = splitDecimalText(text);
  doc.text(intPart, decimalPointX, yMm, { align: 'right' });
  if (fracPart) {
    doc.text(fracPart, decimalPointX, yMm);
  }
}

/**
 * Uppställning: talen staplade med decimalkommat linjerat (inte bara
 * högerjusterade som i det vanliga heltalsläget, se drawAlignedDecimal),
 * operatorn i en egen fast kolumn till vänster och ett streck ovanför
 * svaret — samma allmänna uppbyggnad som drawVerticalProblem:
 *
 *      8,00
 *   ×  0,25
 *   ------
 *      2,00
 *
 * (fast decimaltal skrivs bara ut med så många decimaler som de faktiskt
 * har, se formatDecimalOperand — exemplet ovan visar bara var kommat hamnar).
 */
function drawDecimalVerticalProblem(
  doc: jsPDF,
  problem: DecimalProblem,
  position: CellPosition,
  config: DocumentConfig,
  showAnswers: boolean,
  metrics: DecimalProblemMetrics,
): void {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(config.fontSizePt);

  const fontSizeMm = config.fontSizePt * MM_PER_PT;
  const lineStepMm = fontSizeMm * VERTICAL_LINE_STEP_FACTOR;
  const decimalPointX =
    position.xMm + metrics.operatorSlotWidthMm + SYMBOL_GAP_MM + metrics.verticalIntWidthMm;
  const rightEdgeX = decimalPointX + metrics.verticalFracWidthMm;

  const answerY = position.yMm;
  const operand2Y = answerY - lineStepMm;
  const operand1Y = operand2Y - lineStepMm;

  drawAlignedDecimal(doc, formatDecimalOperand(problem.a), decimalPointX, operand1Y);

  const symbol = OPERATION_SYMBOLS[problem.op];
  const symbolWidth = doc.getTextWidth(symbol);
  doc.text(symbol, position.xMm + (metrics.operatorSlotWidthMm - symbolWidth) / 2, operand2Y);

  drawAlignedDecimal(doc, formatDecimalOperand(problem.b), decimalPointX, operand2Y);

  const ruleY = operand2Y + fontSizeMm * VERTICAL_RULE_GAP_FACTOR;
  doc.line(position.xMm, ruleY, rightEdgeX, ruleY);

  if (showAnswers) {
    drawAlignedDecimal(doc, formatDecimalOperand(problem.answer), decimalPointX, answerY);
    return;
  }

  // 'blank' och 'line' ritar inget extra — strecket ovanför är redan den
  // sedvanliga platsen att skriva svaret för hand, precis som
  // drawVerticalProblem. 'box' ritar en ruta för svaret ändå.
  if (config.answerStyle === 'box') {
    doc.rect(
      position.xMm,
      ruleY + fontSizeMm * VERTICAL_BOX_GAP_FACTOR,
      rightEdgeX - position.xMm,
      fontSizeMm * VERTICAL_BOX_HEIGHT_FACTOR,
    );
  }
}

/**
 * Statistikblad delar sidhuvud/sidfot och sidbrytningslogik med de andra
 * renderXToPdf-funktionerna, men har ett eget uppgiftsformat: en tabell
 * eller ett stapeldiagram överst, en frågetext (radbruten, se
 * fitEquationWordLines) och en svarsrad under — samma princip som
 * drawEquationWordProblem, fast med en figur ovanför frågan i stället för
 * bara text.
 */
export function renderStatisticsSheetToPdf(
  problems: StatisticsProblem[],
  config: DocumentConfig,
): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const layout = computeGridLayout({
    problemCount: problems.length,
    fontSizePt: config.fontSizePt,
    columns: config.columns,
    layout: 'statistics',
    metrics: layoutMetricsFor(config, problems.length),
  });

  if (layout.pageCount === 0) {
    drawHeader(doc, config, null, false);
    drawFooter(doc, 0, 1, config);
    return doc;
  }

  renderStatisticsSection(doc, problems, layout, config, {
    showAnswers: false,
    sectionLabel: null,
  });

  if (config.includeAnswerKey) {
    doc.addPage();
    renderStatisticsSection(doc, problems, layout, config, {
      showAnswers: true,
      sectionLabel: 'Facit',
    });
  }

  return doc;
}

function renderStatisticsSection(
  doc: jsPDF,
  problems: StatisticsProblem[],
  layout: GridLayout,
  config: DocumentConfig,
  options: SectionOptions,
): void {
  for (let page = 0; page < layout.pageCount; page++) {
    if (page > 0) {
      doc.addPage();
    }
    const showExampleNote = !options.showAnswers && config.exampleFirst && page === 0;
    if (page === 0) {
      drawHeader(doc, config, options.sectionLabel, showExampleNote);
    }
    for (const position of layout.positions) {
      if (position.page === page) {
        const showAnswers = options.showAnswers || (config.exampleFirst && position.index === 0);
        drawStatisticsProblem(doc, problems[position.index], position, layout, config, showAnswers);
      }
    }
    drawFooter(doc, page, layout.pageCount, config);
  }
}

const STATISTICS_LABEL_MAX_WIDTH_MARGIN_MM = GEOMETRY_LABEL_MAX_WIDTH_MARGIN_MM;

/**
 * 'mean'/'median'/'mode' har ingen figur — bara talen skrivna ut inline i
 * inledningstexten (problem.context + listan), se createListProblem i
 * core/statistics.ts. 'table'/'diagram' ritar sin tabell/sitt stapeldiagram
 * med drawStatisticsFigure ovanför frågan i stället.
 */
function drawStatisticsProblem(
  doc: jsPDF,
  problem: StatisticsProblem,
  position: CellPosition,
  layout: GridLayout,
  config: DocumentConfig,
  showAnswers: boolean,
): void {
  const centerX = position.xMm + layout.columnWidthMm / 2;
  const maxWidthMm = layout.columnWidthMm - STATISTICS_LABEL_MAX_WIDTH_MARGIN_MM;

  let introText: string;
  if (isStatisticsTableProblem(problem)) {
    introText = problem.questionText;
  } else {
    introText = `${problem.context} ${problem.values.join(', ')}  ${problem.questionText}`;
  }

  if (isStatisticsTableProblem(problem)) {
    const figureHeight = layout.statisticsFigureHeightMm!;
    const figureTopY = position.yMm - figureHeight - figureBlockReserveMm(config.fontSizePt);
    drawStatisticsFigure(
      doc,
      problem,
      position.xMm,
      figureTopY,
      layout.columnWidthMm,
      figureHeight,
      config.fontSizePt,
    );
  }

  const { lines, fontSizePt } = fitEquationWordLines(
    doc,
    introText,
    maxWidthMm,
    config.fontSizePt,
    STATISTICS_QUESTION_MAX_LINES,
  );

  const fontSizeMm = fontSizePt * MM_PER_PT;
  const lineStepMm = fontSizeMm * VERTICAL_LINE_STEP_FACTOR;
  const svarY = position.yMm;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(fontSizePt);
  for (let i = 0; i < lines.length; i++) {
    const y = svarY - (lines.length - i) * lineStepMm;
    doc.text(lines[i], centerX, y, { align: 'center' });
  }

  if (showAnswers) {
    drawFittedCenteredClockLabel(
      doc,
      `Svar: ${problem.answer}`,
      centerX,
      svarY,
      maxWidthMm,
      fontSizePt,
    );
    return;
  }

  drawCenteredPromptWithBlank(doc, {
    centerX,
    baselineY: svarY,
    prompt: 'Svar: ',
    answerStyle: config.answerStyle,
    maxWidthMm,
    basePt: fontSizePt,
  });
}

/** Avstånd mellan figurens nederkant och frågans ÖVERSTA rad — frågan kan bli
 * upp till STATISTICS_QUESTION_MAX_LINES rader, så figuren placeras
 * STATISTICS_FIGURE_LABEL_GAP_MM ovanför den översta möjliga raden (inte
 * svarsraden direkt), annars överlappar figuren en tvåradig fråga. */
function figureBlockReserveMm(fontSizePt: number): number {
  const fontSizeMm = fontSizePt * MM_PER_PT;
  return (
    STATISTICS_FIGURE_LABEL_GAP_MM +
    STATISTICS_QUESTION_MAX_LINES * fontSizeMm * VERTICAL_LINE_STEP_FACTOR
  );
}

/**
 * Sannolikhetsblad delar uppbyggnad med statistikbladet (se kommentaren vid
 * renderStatisticsSheetToPdf): en frågetext (radbruten) och en svarsrad,
 * med en figur (lyckohjulet) ovanför frågan för 'spinner'-uppgifter — de
 * övriga tre uppgiftstyperna (dice/bag/combinatorics) har redan hela sin
 * beskrivning sammanfogad i `questionText` vid genereringen (se
 * core/probability.ts) och ritas därför helt utan figur.
 */
export function renderProbabilitySheetToPdf(
  problems: ProbabilityProblem[],
  config: DocumentConfig,
): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const layout = computeGridLayout({
    problemCount: problems.length,
    fontSizePt: config.fontSizePt,
    columns: config.columns,
    layout: 'probability',
    metrics: layoutMetricsFor(config, problems.length),
  });

  if (layout.pageCount === 0) {
    drawHeader(doc, config, null, false);
    drawFooter(doc, 0, 1, config);
    return doc;
  }

  renderProbabilitySection(doc, problems, layout, config, {
    showAnswers: false,
    sectionLabel: null,
  });

  if (config.includeAnswerKey) {
    doc.addPage();
    renderProbabilitySection(doc, problems, layout, config, {
      showAnswers: true,
      sectionLabel: 'Facit',
    });
  }

  return doc;
}

function renderProbabilitySection(
  doc: jsPDF,
  problems: ProbabilityProblem[],
  layout: GridLayout,
  config: DocumentConfig,
  options: SectionOptions,
): void {
  for (let page = 0; page < layout.pageCount; page++) {
    if (page > 0) {
      doc.addPage();
    }
    const showExampleNote = !options.showAnswers && config.exampleFirst && page === 0;
    if (page === 0) {
      drawHeader(doc, config, options.sectionLabel, showExampleNote);
    }
    for (const position of layout.positions) {
      if (position.page === page) {
        const showAnswers = options.showAnswers || (config.exampleFirst && position.index === 0);
        drawProbabilityProblem(
          doc,
          problems[position.index],
          position,
          layout,
          config,
          showAnswers,
        );
      }
    }
    drawFooter(doc, page, layout.pageCount, config);
  }
}

const PROBABILITY_LABEL_MAX_WIDTH_MARGIN_MM = GEOMETRY_LABEL_MAX_WIDTH_MARGIN_MM;

function drawProbabilityProblem(
  doc: jsPDF,
  problem: ProbabilityProblem,
  position: CellPosition,
  layout: GridLayout,
  config: DocumentConfig,
  showAnswers: boolean,
): void {
  const centerX = position.xMm + layout.columnWidthMm / 2;
  const maxWidthMm = layout.columnWidthMm - PROBABILITY_LABEL_MAX_WIDTH_MARGIN_MM;

  if (isProbabilitySpinnerProblem(problem)) {
    const figureSize = layout.probabilityFigureSizeMm!;
    const figureTopY =
      position.yMm - figureSize - probabilityFigureBlockReserveMm(config.fontSizePt);
    drawProbabilityFigure(doc, problem, centerX, figureTopY, figureSize, config.fontSizePt);
  }

  const { lines, fontSizePt } = fitEquationWordLines(
    doc,
    problem.questionText,
    maxWidthMm,
    config.fontSizePt,
    PROBABILITY_QUESTION_MAX_LINES,
  );

  const fontSizeMm = fontSizePt * MM_PER_PT;
  const lineStepMm = fontSizeMm * VERTICAL_LINE_STEP_FACTOR;
  const svarY = position.yMm;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(fontSizePt);
  for (let i = 0; i < lines.length; i++) {
    const y = svarY - (lines.length - i) * lineStepMm;
    doc.text(lines[i], centerX, y, { align: 'center' });
  }

  if (showAnswers) {
    drawFittedCenteredClockLabel(
      doc,
      `Svar: ${problem.answer}`,
      centerX,
      svarY,
      maxWidthMm,
      fontSizePt,
    );
    return;
  }

  drawCenteredPromptWithBlank(doc, {
    centerX,
    baselineY: svarY,
    prompt: 'Svar: ',
    answerStyle: config.answerStyle,
    maxWidthMm,
    basePt: fontSizePt,
  });
}

/** Avstånd mellan figurens nederkant och frågans ÖVERSTA rad — samma princip
 * som figureBlockReserveMm (statistikbladet), fast med
 * PROBABILITY_QUESTION_MAX_LINES. */
function probabilityFigureBlockReserveMm(fontSizePt: number): number {
  const fontSizeMm = fontSizePt * MM_PER_PT;
  return (
    PROBABILITY_FIGURE_LABEL_GAP_MM +
    PROBABILITY_QUESTION_MAX_LINES * fontSizeMm * VERTICAL_LINE_STEP_FACTOR
  );
}

const GRAPHS_LABEL_MAX_WIDTH_MARGIN_MM = GEOMETRY_LABEL_MAX_WIDTH_MARGIN_MM;

/**
 * Grafblad delar uppbyggnad med statistik-/sannolikhetsbladet (se
 * kommentaren vid renderStatisticsSheetToPdf): en figur (grafen) överst, en
 * frågetext (radbruten) och en svarsrad under. Till skillnad från
 * statistikens tabell/diagram visar grafen i facit ENDAST de punkter eleven
 * faktiskt behövde läsa av (problem.highlightPoints, se drawGraphsFigure) —
 * inte hela lösningen, precis som drawCoordinateFigure bara visar punkten
 * för 'read'-uppgifter i facit.
 */
export function renderGraphsSheetToPdf(problems: GraphsProblem[], config: DocumentConfig): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const layout = computeGridLayout({
    problemCount: problems.length,
    fontSizePt: config.fontSizePt,
    columns: config.columns,
    layout: 'graphs',
    metrics: layoutMetricsFor(config, problems.length),
  });

  if (layout.pageCount === 0) {
    drawHeader(doc, config, null, false);
    drawFooter(doc, 0, 1, config);
    return doc;
  }

  renderGraphsSection(doc, problems, layout, config, { showAnswers: false, sectionLabel: null });

  if (config.includeAnswerKey) {
    doc.addPage();
    renderGraphsSection(doc, problems, layout, config, {
      showAnswers: true,
      sectionLabel: 'Facit',
    });
  }

  return doc;
}

function renderGraphsSection(
  doc: jsPDF,
  problems: GraphsProblem[],
  layout: GridLayout,
  config: DocumentConfig,
  options: SectionOptions,
): void {
  for (let page = 0; page < layout.pageCount; page++) {
    if (page > 0) {
      doc.addPage();
    }
    const showExampleNote = !options.showAnswers && config.exampleFirst && page === 0;
    if (page === 0) {
      drawHeader(doc, config, options.sectionLabel, showExampleNote);
    }
    for (const position of layout.positions) {
      if (position.page === page) {
        const showAnswers = options.showAnswers || (config.exampleFirst && position.index === 0);
        drawGraphsProblem(doc, problems[position.index], position, layout, config, showAnswers);
      }
    }
    drawFooter(doc, page, layout.pageCount, config);
  }
}

function drawGraphsProblem(
  doc: jsPDF,
  problem: GraphsProblem,
  position: CellPosition,
  layout: GridLayout,
  config: DocumentConfig,
  showAnswers: boolean,
): void {
  const centerX = position.xMm + layout.columnWidthMm / 2;
  const maxWidthMm = layout.columnWidthMm - GRAPHS_LABEL_MAX_WIDTH_MARGIN_MM;

  const figureHeight = layout.graphsFigureHeightMm!;
  const figureTopY = position.yMm - figureHeight - graphsFigureBlockReserveMm(config.fontSizePt);
  drawGraphsFigure(
    doc,
    problem,
    position.xMm,
    figureTopY,
    layout.columnWidthMm,
    figureHeight,
    config.fontSizePt,
    showAnswers,
  );

  const { lines, fontSizePt } = fitEquationWordLines(
    doc,
    problem.questionText,
    maxWidthMm,
    config.fontSizePt,
    GRAPHS_QUESTION_MAX_LINES,
  );

  const fontSizeMm = fontSizePt * MM_PER_PT;
  const lineStepMm = fontSizeMm * VERTICAL_LINE_STEP_FACTOR;
  const svarY = position.yMm;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(fontSizePt);
  for (let i = 0; i < lines.length; i++) {
    const y = svarY - (lines.length - i) * lineStepMm;
    doc.text(lines[i], centerX, y, { align: 'center' });
  }

  if (showAnswers) {
    drawFittedCenteredClockLabel(
      doc,
      `Svar: ${problem.answer}`,
      centerX,
      svarY,
      maxWidthMm,
      fontSizePt,
    );
    return;
  }

  drawCenteredPromptWithBlank(doc, {
    centerX,
    baselineY: svarY,
    prompt: 'Svar: ',
    answerStyle: config.answerStyle,
    maxWidthMm,
    basePt: fontSizePt,
  });
}

/** Avstånd mellan figurens nederkant och frågans ÖVERSTA rad — samma princip
 * som figureBlockReserveMm (statistikbladet), fast med
 * GRAPHS_QUESTION_MAX_LINES. */
function graphsFigureBlockReserveMm(fontSizePt: number): number {
  const fontSizeMm = fontSizePt * MM_PER_PT;
  return (
    GRAPHS_FIGURE_LABEL_GAP_MM + GRAPHS_QUESTION_MAX_LINES * fontSizeMm * VERTICAL_LINE_STEP_FACTOR
  );
}
