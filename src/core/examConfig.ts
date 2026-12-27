/**
 * Konfiguration för "Övningsprov" — ett blandat prov som efterliknar
 * strukturen i det nationella provet i matematik (flera områden i samma
 * utskrift, med en fördelning som grovt speglar hur brett det riktiga provet
 * täcker ämnet), men byggt helt av appens egna uppgiftsgeneratorer. Se
 * pdf/examRender.ts för hur det här faktiskt blir en PDF.
 *
 * Varje sektion återanvänder en befintlig preset (src/ui/presets.ts) för att
 * slippa duplicera uppgiftstyper/inställningar — presets.build() ger både
 * sheetType och den ifyllda konfigurationen. `count` skriver bara över
 * presetens egen count, så att hela provet blir en rimlig längd.
 */
export type ExamGrade = '3' | '6';

export interface ExamSection {
  /** id i PRESETS (src/ui/presets.ts) vars build() ger bladtyp och konfiguration. */
  presetId: string;
  /** Antal uppgifter i just den här delen av provet. */
  count: number;
}

export interface ExamConfig {
  grade: ExamGrade;
  title: string;
  sections: ExamSection[];
  /**
   * Områden som det riktiga nationella provet återkommande innehåller men som
   * appen (ännu) saknar ett blad för — redovisas ärligt på provets försättssida
   * i stället för att tiga om dem.
   */
  notCovered: string[];
}

export const EXAM_CONFIGS: Record<ExamGrade, ExamConfig> = {
  '6': {
    grade: '6',
    title: 'Övningsprov — åk 6',
    sections: [
      { presetId: 'mixed-0-100', count: 6 },
      { presetId: 'equation-add-sub', count: 4 },
      { presetId: 'geometry-area', count: 4 },
      { presetId: 'measurement-mixed', count: 4 },
      { presetId: 'fraction-percent-of-number', count: 4 },
      { presetId: 'coordinate-first-quadrant', count: 3 },
      { presetId: 'statistics-mean-mode', count: 4 },
      { presetId: 'probability-dice-bag', count: 3 },
      { presetId: 'graphs-single-line', count: 3 },
    ],
    notCovered: [
      'Att tolka lutningen i en graf tillsammans med koordinater i samma uppgift',
      'Symmetri och spegelbilder',
      'Talegenskaper som delbarhet och primtal',
      'Talsystem i en annan bas än tio',
      'Negativa tal i vardagssammanhang, t.ex. temperatur',
    ],
  },
  '3': {
    grade: '3',
    title: 'Övningsprov — åk 3',
    sections: [
      { presetId: 'multiplication-tables', count: 6 },
      { presetId: 'clock-quarter', count: 3 },
      { presetId: 'fraction-circle', count: 3 },
      { presetId: 'pattern-ascending', count: 3 },
      { presetId: 'equation-add-sub', count: 4 },
      { presetId: 'measurement-length', count: 3 },
      { presetId: 'numberline-ten-crossing', count: 4 },
      { presetId: 'statistics-table-diagram', count: 3 },
      { presetId: 'probability-dice-bag', count: 3 },
      { presetId: 'equation-division-remainder', count: 3 },
    ],
    notCovered: [
      'Platsvärde — att bygga, tolka och storleksordna tal utifrån dess siffror',
      'Namnge och känna igen 3D-kroppar (t.ex. klot, kon, cylinder, prisma)',
      'Läsa av en linjal eller skatta en längd',
    ],
  },
};
