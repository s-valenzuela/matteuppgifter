import { jsPDF } from 'jspdf';
import { PDFDocument } from 'pdf-lib';
import { EXAM_CONFIGS, type ExamGrade } from '../core/examConfig';
import { generateClockProblems } from '../core/clock';
import { generateCoordinateProblems } from '../core/coordinates';
import { generateDecimalProblems } from '../core/decimals';
import { generateEquationProblems } from '../core/equations';
import { generateFractionProblems } from '../core/fractions';
import { generateProblems } from '../core/generate';
import { generateGeometryProblems } from '../core/geometry';
import { generateGraphsProblems } from '../core/graphs';
import { generateMeasurementProblems } from '../core/measurement';
import { generateNumberLineProblems } from '../core/numberline';
import { generatePatternProblems } from '../core/patterns';
import { generateStatisticsProblems } from '../core/statistics';
import { generateProbabilityProblems } from '../core/probability';
import {
  validateClockConfig,
  validateConfig,
  validateCoordinateConfig,
  validateDecimalConfig,
  validateEquationConfig,
  validateFractionConfig,
  validateGeometryConfig,
  validateGraphsConfig,
  validateMeasurementConfig,
  validateNumberLineConfig,
  validatePatternConfig,
  validateProbabilityConfig,
  validateStatisticsConfig,
} from '../core/validate';
import {
  renderClockSheetToPdf,
  renderCoordinateSheetToPdf,
  renderDecimalSheetToPdf,
  renderEquationSheetToPdf,
  renderFractionSheetToPdf,
  renderGeometrySheetToPdf,
  renderGraphsSheetToPdf,
  renderMeasurementSheetToPdf,
  renderNumberLineSheetToPdf,
  renderPatternSheetToPdf,
  renderProbabilitySheetToPdf,
  renderProblemsToPdf,
  renderStatisticsSheetToPdf,
} from './render';
import { PRESETS, type Preset } from '../ui/presets';
import { toDocumentConfig, type AppState } from '../ui/state';
import type { DocumentConfig } from '../types';

/**
 * Bygger en sektion (ett delprov) av bladtypen state.sheetType, med en egen
 * kompletta jsPDF-sida (rubrik/sidfot ritas av render.ts precis som i den
 * vanliga förhandsvisningen) — se renderExamToPdf för hur flera sådana
 * dokument sedan slås ihop till ett enda provdokument med pdf-lib. Speglar
 * medvetet switch-dispatchen i main.ts:s regenerate()/buildCurrentPdf() i
 * stället för att generalisera den, så att den befintliga, väl testade
 * per-bladtyp-logiken i render.ts/core/*.ts förblir orörd.
 */
function renderSectionToPdf(state: AppState, config: DocumentConfig): jsPDF {
  switch (state.sheetType) {
    case 'clock': {
      const { config: clockConfig } = validateClockConfig(state.clock);
      return renderClockSheetToPdf(generateClockProblems(clockConfig), config, clockConfig);
    }
    case 'fraction': {
      const { config: fractionConfig } = validateFractionConfig(state.fraction);
      return renderFractionSheetToPdf(
        generateFractionProblems(fractionConfig),
        config,
        fractionConfig,
      );
    }
    case 'geometry': {
      const { config: geometryConfig } = validateGeometryConfig(state.geometry);
      return renderGeometrySheetToPdf(
        generateGeometryProblems(geometryConfig),
        config,
        geometryConfig,
      );
    }
    case 'pattern': {
      const { config: patternConfig } = validatePatternConfig(state.pattern);
      return renderPatternSheetToPdf(generatePatternProblems(patternConfig), config, patternConfig);
    }
    case 'equation': {
      const { config: equationConfig } = validateEquationConfig(state.equation);
      return renderEquationSheetToPdf(generateEquationProblems(equationConfig), config, {
        directions: equationConfig.directions,
        wordDifficulty: equationConfig.wordDifficulty,
      });
    }
    case 'measurement': {
      const { config: measurementConfig } = validateMeasurementConfig(state.measurement);
      return renderMeasurementSheetToPdf(generateMeasurementProblems(measurementConfig), config);
    }
    case 'decimal': {
      const { config: decimalConfig } = validateDecimalConfig(state.decimal);
      return renderDecimalSheetToPdf(generateDecimalProblems(decimalConfig), config);
    }
    case 'numberline': {
      const { config: numberLineConfig } = validateNumberLineConfig(state.numberline);
      return renderNumberLineSheetToPdf(generateNumberLineProblems(numberLineConfig), config);
    }
    case 'coordinate': {
      const { config: coordinateConfig } = validateCoordinateConfig(state.coordinate);
      return renderCoordinateSheetToPdf(
        generateCoordinateProblems(coordinateConfig),
        config,
        coordinateConfig,
      );
    }
    case 'statistics': {
      const { config: statisticsConfig } = validateStatisticsConfig(state.statistics);
      return renderStatisticsSheetToPdf(generateStatisticsProblems(statisticsConfig), config);
    }
    case 'probability': {
      const { config: probabilityConfig } = validateProbabilityConfig(state.probability);
      return renderProbabilitySheetToPdf(generateProbabilityProblems(probabilityConfig), config);
    }
    case 'graphs': {
      const { config: graphsConfig } = validateGraphsConfig(state.graphs);
      return renderGraphsSheetToPdf(generateGraphsProblems(graphsConfig), config);
    }
    case 'arithmetic': {
      const { config: generatorConfig } = validateConfig(state.generator);
      return renderProblemsToPdf(generateProblems(generatorConfig), config);
    }
  }
}

/** Skriver över count-fältet på just den konfiguration som hör till
 * state.sheetType — alla andra fält (bl.a. talområde, riktningar) lämnas
 * orörda, så sektionen behåller presetens egna inställningar och bara längden
 * ändras till provets sektionslängd. */
function withSectionCount(state: AppState, count: number): AppState {
  switch (state.sheetType) {
    case 'clock':
      return { ...state, clock: { ...state.clock, count } };
    case 'fraction':
      return { ...state, fraction: { ...state.fraction, count } };
    case 'geometry':
      return { ...state, geometry: { ...state.geometry, count } };
    case 'pattern':
      return { ...state, pattern: { ...state.pattern, count } };
    case 'equation':
      return { ...state, equation: { ...state.equation, count } };
    case 'measurement':
      return { ...state, measurement: { ...state.measurement, count } };
    case 'decimal':
      return { ...state, decimal: { ...state.decimal, count } };
    case 'numberline':
      return { ...state, numberline: { ...state.numberline, count } };
    case 'coordinate':
      return { ...state, coordinate: { ...state.coordinate, count } };
    case 'statistics':
      return { ...state, statistics: { ...state.statistics, count } };
    case 'probability':
      return { ...state, probability: { ...state.probability, count } };
    case 'graphs':
      return { ...state, graphs: { ...state.graphs, count } };
    case 'arithmetic':
      return { ...state, generator: { ...state.generator, count } };
  }
}

function findPreset(presetId: string): Preset {
  const preset = PRESETS.find((p) => p.id === presetId);
  if (!preset) {
    throw new Error(`Okänd preset i övningsprovets konfiguration: ${presetId}`);
  }
  return preset;
}

/** Bygger en försättssida respektive en facit-avdelare som fristående
 * endasidiga jsPDF-dokument, helt utan att återanvända render.ts:s interna
 * sidhuvud/sidfot (de hör till de vanliga uppgiftsbladen, inte provets
 * ramtext). */
interface CoverSectionInfo {
  shortTitle: string;
  recommendedMinutes: number;
}

function buildCoverPage(
  grade: ExamGrade,
  sections: CoverSectionInfo[],
  notCovered: string[],
): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const marginMm = 20;
  let y = marginMm;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text(EXAM_CONFIGS[grade].title, marginMm, y);
  y += 12;

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(11);
  const disclaimer = doc.splitTextToSize(
    'Det här är ett övningsprov som är genererat av matteuppgifter.se. Det är INTE ett officiellt ' +
      'nationellt prov och ingår inte i Skolverkets provmaterial — uppgifterna är appens egna och ' +
      'byts ut varje gång provet skapas.',
    170,
  );
  doc.text(disclaimer, marginMm, y);
  y += disclaimer.length * 5.5 + 10;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.text('Namn: _______________________________', marginMm, y);
  y += 10;
  doc.text('Datum: ______________________', marginMm, y);
  y += 14;

  const totalMinutes = sections.reduce((sum, s) => sum + s.recommendedMinutes, 0);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(`Provet omfattar (rekommenderad tid totalt: ca ${totalMinutes} minuter):`, marginMm, y);
  y += 7;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  for (const section of sections) {
    doc.text(`•  ${section.shortTitle} (ca ${section.recommendedMinutes} min)`, marginMm + 2, y);
    y += 6;
  }

  if (notCovered.length > 0) {
    y += 6;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('Provet täcker INTE (men nationella provet kan innehålla):', marginMm, y);
    y += 7;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    for (const item of notCovered) {
      const lines = doc.splitTextToSize(`•  ${item}`, 170);
      doc.text(lines, marginMm + 2, y);
      y += lines.length * 6;
    }
  }

  return doc;
}

function buildAnswerKeyDivider(): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(26);
  doc.text('Facit', 20, 30);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text('Facit till samtliga delar av övningsprovet, i samma ordning som uppgifterna.', 20, 42);
  return doc;
}

function pageCount(doc: jsPDF): number {
  return doc.getNumberOfPages();
}

/**
 * Bygger ett helt övningsprov (försättssida + en sektion per område + ett
 * samlat facit sist) för en given årskurs, och slår ihop allt till en enda
 * PDF med pdf-lib — se filkommentaren högst upp för varför sektionerna
 * genereras som fristående jsPDF-dokument i stället för att byggas direkt
 * i ett delat dokument.
 */
export async function buildExamPdf(grade: ExamGrade): Promise<Uint8Array> {
  const examConfig = EXAM_CONFIGS[grade];

  const sectionDocs = examConfig.sections.map((section, index) => {
    const preset = findPreset(section.presetId);
    const baseState = withSectionCount(preset.build(), section.count);
    const shortTitle = `Del ${index + 1}: ${preset.label}`;
    baseState.document.header.title = `${examConfig.title} — ${shortTitle}`;
    baseState.document.header.showName = false;
    baseState.document.header.showDate = false;
    const timeNote = `Rekommenderad tid: ${section.recommendedMinutes} minuter.`;
    baseState.document.header.instructions = baseState.document.header.instructions.trim()
      ? `${baseState.document.header.instructions.trim()} ${timeNote}`
      : timeNote;

    const taskConfig: DocumentConfig = {
      ...toDocumentConfig(baseState),
      includeAnswerKey: false,
    };
    const taskDoc = renderSectionToPdf(baseState, taskConfig);
    const taskPageCount = pageCount(taskDoc);

    const fullConfig: DocumentConfig = { ...taskConfig, includeAnswerKey: true };
    const fullDoc = renderSectionToPdf(baseState, fullConfig);
    const fullPageCount = pageCount(fullDoc);

    return {
      shortTitle,
      recommendedMinutes: section.recommendedMinutes,
      taskDoc,
      taskPageCount,
      fullDoc,
      fullPageCount,
    };
  });

  const coverDoc = buildCoverPage(
    grade,
    sectionDocs.map((s) => ({
      shortTitle: s.shortTitle,
      recommendedMinutes: s.recommendedMinutes,
    })),
    examConfig.notCovered,
  );
  const dividerDoc = buildAnswerKeyDivider();

  const merged = await PDFDocument.create();

  const appendAll = async (doc: jsPDF, pageIndices: number[]): Promise<void> => {
    const bytes = doc.output('arraybuffer') as ArrayBuffer;
    const source = await PDFDocument.load(bytes);
    const copied = await merged.copyPages(source, pageIndices);
    for (const page of copied) {
      merged.addPage(page);
    }
  };

  await appendAll(coverDoc, [0]);

  for (const section of sectionDocs) {
    await appendAll(
      section.taskDoc,
      Array.from({ length: section.taskPageCount }, (_, i) => i),
    );
  }

  await appendAll(dividerDoc, [0]);

  for (const section of sectionDocs) {
    const answerPageCount = section.fullPageCount - section.taskPageCount;
    await appendAll(
      section.fullDoc,
      Array.from({ length: answerPageCount }, (_, i) => section.taskPageCount + i),
    );
  }

  return merged.save();
}
