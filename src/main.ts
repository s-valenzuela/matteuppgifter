import './style.css';
import type { jsPDF } from 'jspdf';
import { generateClockProblems } from './core/clock';
import { generateCoordinateProblems } from './core/coordinates';
import { generateDecimalProblems } from './core/decimals';
import { generateEquationProblems } from './core/equations';
import { generateFractionProblems } from './core/fractions';
import { generateProblems } from './core/generate';
import { generateGeometryProblems } from './core/geometry';
import { generateGraphsProblems } from './core/graphs';
import { generateMeasurementProblems } from './core/measurement';
import { generateNumberLineProblems } from './core/numberline';
import { generatePatternProblems } from './core/patterns';
import { generateStatisticsProblems } from './core/statistics';
import { generateProbabilityProblems } from './core/probability';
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
} from './core/validate';
import type * as RenderModule from './pdf/render';
import type * as ExamRenderModule from './pdf/examRender';
import type { ExamGrade } from './core/examConfig';
import { decodeState, encodeState } from './state/urlState';
import { loadState, saveState } from './state/storage';
import { mountForm } from './ui/form';
import { mountGallery } from './ui/gallery';
import { mountPreview } from './ui/preview';
import { PRESETS } from './ui/presets';
import { createDefaultState, toDocumentConfig, type AppState } from './ui/state';

function mustQuery<T extends Element>(selector: string): T {
  const el = document.querySelector<T>(selector);
  if (!el) {
    throw new Error(`Sidan saknar förväntat element: ${selector}`);
  }
  return el;
}

const settingsPanel = mustQuery<HTMLDivElement>('#settings-panel');
const galleryView = mustQuery<HTMLElement>('#gallery-view');
const brandLink = mustQuery<HTMLAnchorElement>('#brand-link');
const backToGalleryLink = mustQuery<HTMLAnchorElement>('#back-to-gallery');
const previewFallback = mustQuery<HTMLDivElement>('#preview-fallback');
const mobileSeedButton = mustQuery<HTMLButtonElement>('#mobile-seed-button');
const mobilePrintButton = mustQuery<HTMLButtonElement>('#mobile-print-button');
const warningsContainer = mustQuery<HTMLDivElement>('#warnings');
const previewFrame = mustQuery<HTMLIFrameElement>('#preview');
const downloadButton = mustQuery<HTMLButtonElement>('#download-button');
const printButton = mustQuery<HTMLButtonElement>('#print-button');
const copyLinkButton = mustQuery<HTMLButtonElement>('#copy-link-button');
const copyLinkStatus = mustQuery<HTMLSpanElement>('#copy-link-status');
const seedRandomizeButton = mustQuery<HTMLButtonElement>('#seed-randomize-button');
const resetButton = mustQuery<HTMLButtonElement>('#reset-button');

type View = 'gallery' | 'editor';

// En delad länk öppnar bladet direkt; utan länk börjar man i galleriet.
const sharedState = decodeState(window.location.search);
let view: View = sharedState ? 'editor' : 'gallery';

const form = mountForm(settingsPanel, sharedState ?? loadState() ?? createDefaultState());
const preview = mountPreview(previewFrame);

// Mobilwebbläsare (framför allt Chrome på Android) kan inte visa en PDF inuti
// sidan — där visas en förklaring i stället för en tom ruta.
const canPreviewPdf = navigator.pdfViewerEnabled !== false;
previewFrame.hidden = !canPreviewPdf;
previewFallback.hidden = canPreviewPdf;

function stateUrl(state: AppState): string {
  return `${window.location.pathname}?${encodeState(state).toString()}`;
}

function showView(next: View): void {
  view = next;
  document.body.dataset.view = next;
  window.scrollTo(0, 0);
  if (next === 'editor') {
    void regenerate(form.getState());
  }
}

function openEditor(state: AppState): void {
  window.history.pushState(null, '', stateUrl(state));
  showView('editor');
  form.setState(state);
}

function openGallery(): void {
  window.history.pushState(null, '', window.location.pathname);
  showView('gallery');
}

mountGallery(galleryView, PRESETS, {
  onSelect: (preset) => openEditor(preset.build()),
  onCustom: () => openEditor(loadState() ?? createDefaultState()),
  onExam: (grade) => handleExamDownload(grade),
});

for (const link of [brandLink, backToGalleryLink]) {
  link.addEventListener('click', (event) => {
    event.preventDefault();
    openGallery();
  });
}

window.addEventListener('popstate', () => {
  const state = decodeState(window.location.search);
  if (state) {
    showView('editor');
    form.setState(state);
  } else {
    showView('gallery');
  }
});

/**
 * pdf/render.ts drar med sig jsPDF, som ensam står för merparten av appens
 * JS-vikt (jsPDF:s källa är över 800 kB oförminskad). Den behövs INTE för att
 * rita upp och koppla in formuläret — bara för att faktiskt bygga en PDF —
 * så den laddas här på begäran (Vites `import()`-kodklyvning) i stället för
 * att vara en del av det skript som måste hämtas och köras innan sidan ens
 * blir interaktiv. Modulen cachas i en delad promise så att bara det FÖRSTA
 * anropet (regenerate() vid sidladdning) faktiskt väntar in nedladdningen —
 * varje senare anrop (formulärändringar, Ladda ner, Skriv ut) återanvänder
 * samma redan uppladdade modul.
 */
let renderModulePromise: Promise<typeof RenderModule> | undefined;

function loadRenderModule(): Promise<typeof RenderModule> {
  renderModulePromise ??= import('./pdf/render');
  return renderModulePromise;
}

/** Övningsprovet drar med sig både pdf/render.ts och pdf-lib (för att slå
 * ihop flera bladtypers PDF-dokument till ett enda prov, se
 * pdf/examRender.ts) — precis lika sällan behövt som render.ts självt, så det
 * laddas på samma sätt: bara när någon faktiskt klickar på en
 * övningsprovsknapp. */
let examRenderModulePromise: Promise<typeof ExamRenderModule> | undefined;

function loadExamRenderModule(): Promise<typeof ExamRenderModule> {
  examRenderModulePromise ??= import('./pdf/examRender');
  return examRenderModulePromise;
}

function downloadBytesAsPdf(bytes: Uint8Array, filename: string): void {
  const blob = new Blob([bytes as BlobPart], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

async function handleExamDownload(grade: ExamGrade): Promise<void> {
  try {
    const { buildExamPdf } = await loadExamRenderModule();
    const bytes = await buildExamPdf(grade);
    downloadBytesAsPdf(bytes, `ovningsprov-ak${grade}.pdf`);
  } catch (error) {
    console.error('Kunde inte skapa övningsprovet', error);
    window.alert('Något gick fel när övningsprovet skulle skapas. Försök gärna igen.');
  }
}

function renderWarnings(warnings: string[]): void {
  if (warnings.length === 0) {
    warningsContainer.innerHTML = '';
    return;
  }
  const items = warnings.map((w) => `<li>${escapeHtml(w)}</li>`).join('');
  warningsContainer.innerHTML = `<div class="warnings"><strong>Att tänka på:</strong><ul>${items}</ul></div>`;
}

function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

async function regenerate(state: AppState): Promise<void> {
  if (view !== 'editor') return;
  if (!canPreviewPdf) {
    renderWarnings(currentWarnings(state));
    return;
  }
  const render = await loadRenderModule();

  if (state.sheetType === 'clock') {
    const { config, warnings } = validateClockConfig(state.clock);
    renderWarnings(warnings);
    preview.update(() =>
      render.renderClockSheetToPdf(generateClockProblems(config), toDocumentConfig(state), config),
    );
    return;
  }

  if (state.sheetType === 'fraction') {
    const { config, warnings } = validateFractionConfig(state.fraction);
    renderWarnings(warnings);
    preview.update(() =>
      render.renderFractionSheetToPdf(
        generateFractionProblems(config),
        toDocumentConfig(state),
        config,
      ),
    );
    return;
  }

  if (state.sheetType === 'geometry') {
    const { config, warnings } = validateGeometryConfig(state.geometry);
    renderWarnings(warnings);
    preview.update(() =>
      render.renderGeometrySheetToPdf(
        generateGeometryProblems(config),
        toDocumentConfig(state),
        config,
      ),
    );
    return;
  }

  if (state.sheetType === 'pattern') {
    const { config, warnings } = validatePatternConfig(state.pattern);
    renderWarnings(warnings);
    preview.update(() =>
      render.renderPatternSheetToPdf(
        generatePatternProblems(config),
        toDocumentConfig(state),
        config,
      ),
    );
    return;
  }

  if (state.sheetType === 'equation') {
    const { config, warnings } = validateEquationConfig(state.equation);
    renderWarnings(warnings);
    preview.update(() =>
      render.renderEquationSheetToPdf(generateEquationProblems(config), toDocumentConfig(state), {
        directions: config.directions,
        wordDifficulty: config.wordDifficulty,
      }),
    );
    return;
  }

  if (state.sheetType === 'measurement') {
    const { config, warnings } = validateMeasurementConfig(state.measurement);
    renderWarnings(warnings);
    preview.update(() =>
      render.renderMeasurementSheetToPdf(
        generateMeasurementProblems(config),
        toDocumentConfig(state),
      ),
    );
    return;
  }

  if (state.sheetType === 'decimal') {
    const { config, warnings } = validateDecimalConfig(state.decimal);
    renderWarnings(warnings);
    preview.update(() =>
      render.renderDecimalSheetToPdf(generateDecimalProblems(config), toDocumentConfig(state)),
    );
    return;
  }

  if (state.sheetType === 'numberline') {
    const { config, warnings } = validateNumberLineConfig(state.numberline);
    renderWarnings(warnings);
    preview.update(() =>
      render.renderNumberLineSheetToPdf(
        generateNumberLineProblems(config),
        toDocumentConfig(state),
      ),
    );
    return;
  }

  if (state.sheetType === 'coordinate') {
    const { config, warnings } = validateCoordinateConfig(state.coordinate);
    renderWarnings(warnings);
    preview.update(() =>
      render.renderCoordinateSheetToPdf(
        generateCoordinateProblems(config),
        toDocumentConfig(state),
        config,
      ),
    );
    return;
  }

  if (state.sheetType === 'statistics') {
    const { config, warnings } = validateStatisticsConfig(state.statistics);
    renderWarnings(warnings);
    preview.update(() =>
      render.renderStatisticsSheetToPdf(
        generateStatisticsProblems(config),
        toDocumentConfig(state),
      ),
    );
    return;
  }

  if (state.sheetType === 'probability') {
    const { config, warnings } = validateProbabilityConfig(state.probability);
    renderWarnings(warnings);
    preview.update(() =>
      render.renderProbabilitySheetToPdf(
        generateProbabilityProblems(config),
        toDocumentConfig(state),
      ),
    );
    return;
  }

  if (state.sheetType === 'graphs') {
    const { config, warnings } = validateGraphsConfig(state.graphs);
    renderWarnings(warnings);
    preview.update(() =>
      render.renderGraphsSheetToPdf(generateGraphsProblems(config), toDocumentConfig(state)),
    );
    return;
  }

  const { config, warnings } = validateConfig(state.generator);
  renderWarnings(warnings);
  preview.update(() =>
    render.renderProblemsToPdf(generateProblems(config), toDocumentConfig(state)),
  );
}

let copyLinkStatusTimeoutId: number | undefined;

/**
 * Håller URL:en och localStorage i synk med formuläret. history.replaceState
 * (inte pushState) så att varje tangenttryckning inte fyller bakåtknappen
 * med mellansteg — bara den senaste, delbara länken behövs.
 */
function persistState(state: AppState): void {
  if (view !== 'editor') return;
  saveState(state);
  window.history.replaceState(null, '', stateUrl(state));
}

function currentWarnings(state: AppState): string[] {
  switch (state.sheetType) {
    case 'clock':
      return validateClockConfig(state.clock).warnings;
    case 'fraction':
      return validateFractionConfig(state.fraction).warnings;
    case 'geometry':
      return validateGeometryConfig(state.geometry).warnings;
    case 'pattern':
      return validatePatternConfig(state.pattern).warnings;
    case 'equation':
      return validateEquationConfig(state.equation).warnings;
    case 'measurement':
      return validateMeasurementConfig(state.measurement).warnings;
    case 'decimal':
      return validateDecimalConfig(state.decimal).warnings;
    case 'numberline':
      return validateNumberLineConfig(state.numberline).warnings;
    case 'coordinate':
      return validateCoordinateConfig(state.coordinate).warnings;
    case 'statistics':
      return validateStatisticsConfig(state.statistics).warnings;
    case 'probability':
      return validateProbabilityConfig(state.probability).warnings;
    case 'graphs':
      return validateGraphsConfig(state.graphs).warnings;
    case 'arithmetic':
      return validateConfig(state.generator).warnings;
  }
}

async function buildCurrentPdf(): Promise<jsPDF> {
  const render = await loadRenderModule();
  const state = form.getState();
  if (state.sheetType === 'clock') {
    const { config } = validateClockConfig(state.clock);
    return render.renderClockSheetToPdf(
      generateClockProblems(config),
      toDocumentConfig(state),
      config,
    );
  }
  if (state.sheetType === 'fraction') {
    const { config } = validateFractionConfig(state.fraction);
    return render.renderFractionSheetToPdf(
      generateFractionProblems(config),
      toDocumentConfig(state),
      config,
    );
  }
  if (state.sheetType === 'geometry') {
    const { config } = validateGeometryConfig(state.geometry);
    return render.renderGeometrySheetToPdf(
      generateGeometryProblems(config),
      toDocumentConfig(state),
      config,
    );
  }
  if (state.sheetType === 'pattern') {
    const { config } = validatePatternConfig(state.pattern);
    return render.renderPatternSheetToPdf(
      generatePatternProblems(config),
      toDocumentConfig(state),
      config,
    );
  }
  if (state.sheetType === 'equation') {
    const { config } = validateEquationConfig(state.equation);
    return render.renderEquationSheetToPdf(
      generateEquationProblems(config),
      toDocumentConfig(state),
      { directions: config.directions, wordDifficulty: config.wordDifficulty },
    );
  }
  if (state.sheetType === 'measurement') {
    const { config } = validateMeasurementConfig(state.measurement);
    return render.renderMeasurementSheetToPdf(
      generateMeasurementProblems(config),
      toDocumentConfig(state),
    );
  }
  if (state.sheetType === 'decimal') {
    const { config } = validateDecimalConfig(state.decimal);
    return render.renderDecimalSheetToPdf(generateDecimalProblems(config), toDocumentConfig(state));
  }
  if (state.sheetType === 'numberline') {
    const { config } = validateNumberLineConfig(state.numberline);
    return render.renderNumberLineSheetToPdf(
      generateNumberLineProblems(config),
      toDocumentConfig(state),
    );
  }
  if (state.sheetType === 'coordinate') {
    const { config } = validateCoordinateConfig(state.coordinate);
    return render.renderCoordinateSheetToPdf(
      generateCoordinateProblems(config),
      toDocumentConfig(state),
      config,
    );
  }
  if (state.sheetType === 'statistics') {
    const { config } = validateStatisticsConfig(state.statistics);
    return render.renderStatisticsSheetToPdf(
      generateStatisticsProblems(config),
      toDocumentConfig(state),
    );
  }
  if (state.sheetType === 'probability') {
    const { config } = validateProbabilityConfig(state.probability);
    return render.renderProbabilitySheetToPdf(
      generateProbabilityProblems(config),
      toDocumentConfig(state),
    );
  }
  if (state.sheetType === 'graphs') {
    const { config } = validateGraphsConfig(state.graphs);
    return render.renderGraphsSheetToPdf(generateGraphsProblems(config), toDocumentConfig(state));
  }
  const { config } = validateConfig(state.generator);
  return render.renderProblemsToPdf(generateProblems(config), toDocumentConfig(state));
}

function sanitizeFilename(title: string): string {
  return title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9åäö]+/gi, '-')
    .replace(/^-+|-+$/g, '');
}

downloadButton.addEventListener('click', () => {
  void handleDownload();
});

async function handleDownload(): Promise<void> {
  const doc = await buildCurrentPdf();
  const filename = sanitizeFilename(form.getState().document.header.title) || 'matteuppgifter';
  doc.save(`${filename}.pdf`);
}

for (const button of [printButton, mobilePrintButton]) {
  button.addEventListener('click', () => {
    void handlePrint();
  });
}

async function handlePrint(): Promise<void> {
  const doc = await buildCurrentPdf();
  // output('bloburl') returnerar i praktiken en sträng, trots vad jsPDF:s
  // typer säger — se kommentaren i ui/preview.ts.
  const url = doc.output('bloburl') as unknown as string;
  window.open(url, '_blank', 'noopener');
}

copyLinkButton.addEventListener('click', () => {
  void copyCurrentLink();
});

async function copyCurrentLink(): Promise<void> {
  try {
    await navigator.clipboard.writeText(window.location.href);
    showCopyLinkStatus('Länk kopierad!');
  } catch {
    showCopyLinkStatus('Kunde inte kopiera länken.');
  }
}

function showCopyLinkStatus(message: string): void {
  copyLinkStatus.textContent = message;
  if (copyLinkStatusTimeoutId !== undefined) {
    window.clearTimeout(copyLinkStatusTimeoutId);
  }
  copyLinkStatusTimeoutId = window.setTimeout(() => {
    copyLinkStatus.textContent = '';
  }, 2500);
}

for (const button of [seedRandomizeButton, mobileSeedButton]) {
  button.addEventListener('click', () => form.randomizeSeed());
}

resetButton.addEventListener('click', () => form.setState(createDefaultState()));

form.onChange((state) => void regenerate(state));
form.onChange(persistState);
showView(view);
persistState(form.getState());

// Registrerar service workern (public/sw.js) så appen fungerar offline efter
// första besöket, se PLAN.md avsnitt 8. BASE_URL respekterar vite.config.ts:s
// `base` i både dev och prod. Offline/PWA är en bonus, inte kritiskt — en
// misslyckad registrering (äldre webbläsare, testmiljö utan https) ska
// aldrig störa resten av appen.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
      // Se kommentaren ovan — tystnar avsiktligt.
    });
  });
}
