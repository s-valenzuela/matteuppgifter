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
  /**
   * Egen uppskattning av hur lång tid delen tar att göra, i minuter — skrivs
   * ut på delens sida (se examRender.ts) så att provet känns som ett riktigt
   * prov att planera efter. Inte hämtad från någon officiell källa (det
   * nationella provets egna tider gäller bara dess egna, fasta delprov) —
   * bara en rimlig tumregel utifrån antal uppgifter och hur resonerande
   * bladtypen är.
   */
  recommendedMinutes: number;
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
      { presetId: 'mixed-0-100', count: 6, recommendedMinutes: 10 },
      { presetId: 'equation-add-sub', count: 4, recommendedMinutes: 10 },
      { presetId: 'geometry-area', count: 4, recommendedMinutes: 10 },
      { presetId: 'measurement-mixed', count: 4, recommendedMinutes: 8 },
      { presetId: 'fraction-percent-of-number', count: 4, recommendedMinutes: 10 },
      { presetId: 'coordinate-first-quadrant', count: 3, recommendedMinutes: 8 },
      { presetId: 'statistics-mean-mode', count: 4, recommendedMinutes: 10 },
      { presetId: 'probability-dice-bag', count: 3, recommendedMinutes: 8 },
      { presetId: 'graphs-single-line', count: 3, recommendedMinutes: 10 },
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
      { presetId: 'multiplication-tables', count: 6, recommendedMinutes: 8 },
      { presetId: 'clock-quarter', count: 3, recommendedMinutes: 6 },
      { presetId: 'fraction-circle', count: 3, recommendedMinutes: 6 },
      { presetId: 'pattern-ascending', count: 3, recommendedMinutes: 6 },
      { presetId: 'equation-add-sub', count: 4, recommendedMinutes: 8 },
      { presetId: 'measurement-length', count: 3, recommendedMinutes: 6 },
      { presetId: 'numberline-ten-crossing', count: 4, recommendedMinutes: 8 },
      { presetId: 'statistics-table-diagram', count: 3, recommendedMinutes: 8 },
      { presetId: 'probability-dice-bag', count: 3, recommendedMinutes: 6 },
      { presetId: 'equation-division-remainder', count: 3, recommendedMinutes: 8 },
    ],
    notCovered: [
      'Platsvärde — att bygga, tolka och storleksordna tal utifrån dess siffror',
      'Namnge och känna igen 3D-kroppar (t.ex. klot, kon, cylinder, prisma)',
      'Läsa av en linjal eller skatta en längd',
    ],
  },
};
