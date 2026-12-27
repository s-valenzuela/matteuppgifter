/**
 * Ren mm-matematik för rutnätslayouten på ett A4-blad. Inga beroenden mot
 * jsPDF eller DOM här — det gör den här filen lätt att enhetstesta.
 */

export interface PageMetrics {
  pageWidthMm: number;
  pageHeightMm: number;
  marginMm: number;
  headerHeightMm: number;
  footerHeightMm: number;
}

export const A4_METRICS: PageMetrics = {
  pageWidthMm: 210,
  pageHeightMm: 297,
  marginMm: 15,
  headerHeightMm: 20,
  footerHeightMm: 8,
};

/** Extra höjd i sidhuvudet per extra textrad (instruktion, "löst
 * exempel"-notis) utöver den vanliga titel+namn/datum-höjden — se
 * drawHeader i render.ts, som skriver ut raderna med exakt samma
 * radavstånd. */
export const HEADER_EXTRA_LINE_MM = 6;

/**
 * Sidhuvudets totala höjd givet hur många extra rader (instruktion, "löst
 * exempel"-notis) som faktiskt ska skrivas ut — annars krockar den sista
 * extraraden med uppgifternas första rad. `baseHeaderHeightMm` är den
 * vanliga höjden (normalt A4_METRICS.headerHeightMm, men tar emot värdet
 * som parameter i stället för att hårdkoda konstanten så att ett anpassat
 * metrics-objekt, t.ex. i tester, fortfarande respekteras).
 */
export function computeHeaderHeightMm(baseHeaderHeightMm: number, extraLineCount: number): number {
  return baseHeaderHeightMm + extraLineCount * HEADER_EXTRA_LINE_MM;
}

/** Exporterad eftersom render.ts behöver samma mm/pt-omräkning för att
 * positionera raderna inom ett uppställningsblock (se drawVerticalProblem) —
 * annars kan de två filerna glida isär och rader börja överlappa. */
export const MM_PER_PT = 0.352778;
/**
 * Ungefärlig teckenbredd i förhållande till teckenstorleken, för Helvetica.
 * Kalibrerad mot jsPDF:s faktiska doc.getTextWidth(): ca 0.464 uppmätt,
 * här satt till 0.5 med liten marginal uppåt.
 */
const AVG_CHAR_WIDTH_FACTOR = 0.5;
/** Radhöjd som multipel av teckenstorleken, för luft mellan raderna. */
const LINE_HEIGHT_FACTOR = 2.4;
/** Minsta tillåtna radhöjd, oavsett hur liten teckenstorleken är. */
const MIN_ROW_HEIGHT_MM = 6;
/**
 * Uppskattat antal tecken i den längsta rimliga uppgiftssträngen, t.ex.
 * "100 + 100 = _______" (tresiffriga operander, tomt svarsfält — uppgifter
 * har inget uppgiftsnummer, se render.ts). Satt lågt ger för många kolumner
 * och text som överlappar nästa kolumn, så den här ska hellre vara i
 * överkant. Kalibrerad mot jsPDF:s doc.getTextWidth() (uppmätt värsta fall:
 * 19 tecken), med någon marginal.
 */
const ESTIMATED_CHARS_PER_PROBLEM = 20;
/**
 * Samma uppskattning men för uppställningsläget, där varje kolumn bara
 * behöver rymma operator + det bredaste talet (staplat, inte i följd på en
 * rad) — se drawVerticalProblem i render.ts.
 */
const ESTIMATED_CHARS_PER_PROBLEM_VERTICAL = 7;
/** Extra luft per kolumn utöver den uppskattade textbredden. */
const COLUMN_GUTTER_MM = 4;
/**
 * Avstånd mellan baslinjerna INOM ett uppställningsblock (operand 1 →
 * operand 2 → svar), som multipel av teckenstorleken. Delad med render.ts av
 * samma skäl som MM_PER_PT — layout.ts måste reservera exakt lika mycket
 * radhöjd som render.ts faktiskt använder för att rita blocket.
 */
export const VERTICAL_LINE_STEP_FACTOR = 1.6;
/**
 * Luft mellan operand 2:s baslinje och strecket, som multipel av
 * teckenstorleken. Exporterad av samma skäl som VERTICAL_LINE_STEP_FACTOR.
 */
export const VERTICAL_RULE_GAP_FACTOR = 0.25;
/** Luft mellan strecket och svarsrutan (endast 'box'-svarsstil). */
export const VERTICAL_BOX_GAP_FACTOR = 0.3;
/** Svarsrutans höjd i uppställningsläget (endast 'box'-svarsstil). */
export const VERTICAL_BOX_HEIGHT_FACTOR = 1.4;
/**
 * Extra luft under ett uppställningsblock innan nästa rads block börjar.
 * Måste rymma streck + eventuell svarsruta oavsett vilken answerStyle som
 * faktiskt används (computeGridLayout känner inte till answerStyle här) —
 * annars kan nästa uppgifts översta tal hamna ovanpå svarsrutan, se
 * drawVerticalProblem i render.ts.
 */
const VERTICAL_ROW_EXTRA_GAP_FACTOR =
  VERTICAL_RULE_GAP_FACTOR + VERTICAL_BOX_GAP_FACTOR + VERTICAL_BOX_HEIGHT_FACTOR + 0.5;

/**
 * Urtavlans målstorlek som multipel av teckenstorleken, innan den klämmer mot
 * kolumnbredden (se resolveColumns/computeGridLayout). Skalar med
 * textstorleken så att "större text" också ger större, lättlästa urtavlor.
 */
const CLOCK_DIAMETER_FONT_FACTOR = 8;
const CLOCK_DIAMETER_MIN_MM = 16;
const CLOCK_DIAMETER_MAX_MM = 65;
/** Luft runt urtavlan i kolumnbredden, respektive mellan kolumner. */
const CLOCK_COLUMN_GUTTER_MM = 6;
/**
 * Avstånd mellan urtavlans nederkant och textradens baslinje, i mm — fast
 * mått oavsett teckenstorlek, samma princip som t.ex. GAP_AFTER_PROMPT_MM i
 * render.ts. Exporterad så att render.ts kan placera urtavlans centrum
 * utifrån exakt samma tal som här reserverats i radhöjden.
 */
export const CLOCK_FACE_LABEL_GAP_MM = 5;
/** Extra luft under textraden, för nedstick (g, j, å) innan nästa rads urtavla. */
const CLOCK_LABEL_DESCENDER_MM = 2;
/** Extra luft mellan en klockrads block och nästa rads block. */
const CLOCK_ROW_EXTRA_GAP_MM = 4;

/**
 * Bråkfigurens målstorlek — samma faktor/min/max som klockans urtavla (se
 * ovan) för att de två visuella bladtyperna ska kännas lika stora i
 * förhållande till varandra.
 */
const FRACTION_SHAPE_FONT_FACTOR = 8;
const FRACTION_SHAPE_MIN_MM = 16;
const FRACTION_SHAPE_MAX_MM = 65;
/** Luft runt figuren i kolumnbredden, respektive mellan kolumner. */
const FRACTION_COLUMN_GUTTER_MM = 6;
/** Avstånd mellan figurens nederkant och täljarens överkant, i mm — samma
 * princip som CLOCK_FACE_LABEL_GAP_MM. Exporterad så att render.ts kan
 * placera figurens centrum utifrån exakt samma tal som här reserverats. */
export const FRACTION_SHAPE_LABEL_GAP_MM = 6;
/** Extra luft under nämnarraden, för nedstick, innan nästa rads figur. */
const FRACTION_LABEL_DESCENDER_MM = 2;
/** Extra luft mellan en bråkrads block och nästa rads block. */
const FRACTION_ROW_EXTRA_GAP_MM = 4;
/**
 * Fast avstånd (oavsett teckenstorlek) mellan täljarens och nämnarens
 * platser i en OBESVARAD bråkuppgift (drawStackedFractionBlank i
 * render.ts) — inte skalat med teckenstorleken som textvarianten
 * (drawStackedFractionText), eftersom svarsstilen 'box' alltid är
 * BOX_SIZE_MM (7 mm) hög oavsett textstorlek: vid en liten teckenstorlek
 * skulle en textskalad lucka bli mindre än rutan själv och rutorna/strecket
 * krocka (upptäckt genom visuell verifiering av just den kombinationen).
 * Exporterad så att render.ts placerar täljare/streck/nämnare utifrån exakt
 * samma tal som här reserverats i radhöjden.
 */
export const FRACTION_BLANK_STACK_GAP_MM = 10;
/** Hur långt en rute-svarsplats (render.ts:s BOX_SIZE_MM=7 med samma "+2"
 * nedåtjustering som drawOperandBlank m.fl.) sträcker sig OVANFÖR sin
 * baslinje — hårdkodad separat här (i stället för importerad från
 * render.ts) för att undvika ett cirkulärt beroende; ändras BOX_SIZE_MM i
 * render.ts måste den här uppdateras manuellt. */
const FRACTION_BLANK_BOX_REACH_ABOVE_MM = 5;
/**
 * Uppskattat antal tecken i den längsta rimliga raden i 'fractionText'-läget
 * (utan figur), t.ex. "12/12 = 100 %" ('toPercent') eller "11/12 av 480 =
 * 440" ('ofNumber') — se ESTIMATED_CHARS_PER_PROBLEM för samma princip i det
 * vågräta räknesättsläget.
 */
const ESTIMATED_CHARS_PER_PROBLEM_FRACTION_TEXT = 18;

/**
 * Uppskattat antal tecken i den längsta rimliga ekvationsraden, t.ex.
 * "100 × x = 1000   x = _______" — se ESTIMATED_CHARS_PER_PROBLEM för samma
 * princip i räknesättets vågräta läge.
 */
const ESTIMATED_CHARS_PER_PROBLEM_EQUATION = 28;

/**
 * Uppskattat antal tecken per rad för en textuppgift ("Anna hade några
 * kulor...") — mycket högre än ESTIMATED_CHARS_PER_PROBLEM_EQUATION eftersom
 * en textuppgift radbryts (se EQUATION_WORD_QUESTION_MAX_LINES) i stället
 * för att krympas till en enda rad: en alltför smal kolumn skulle annars ge
 * fler rader än det reserverade utrymmet rymmer. Styr bara
 * standardkolumnantalet ("auto") — användaren kan fortfarande välja fler,
 * smalare kolumner för hand.
 */
const ESTIMATED_CHARS_PER_PROBLEM_EQUATION_WORD = 38;
/**
 * Samma uppskattning men för textuppgiftens medelsvåra nivå (tvåsteg) —
 * längre frågetext än 'easy', se EQUATION_WORD_MEDIUM_QUESTION_MAX_LINES.
 */
const ESTIMATED_CHARS_PER_PROBLEM_EQUATION_WORD_MEDIUM = 46;
/**
 * Samma uppskattning men för textuppgiftens svåra nivå (tre personer,
 * bråkdel + fast belopp) — ännu längre frågetext, se
 * EQUATION_WORD_HARD_QUESTION_MAX_LINES.
 */
const ESTIMATED_CHARS_PER_PROBLEM_EQUATION_WORD_HARD = 58;

/**
 * Uppskattat antal tecken i den längsta rimliga enhetsbytesraden, t.ex.
 * "1234 dm = _______ km" — se ESTIMATED_CHARS_PER_PROBLEM för samma princip
 * i räknesättets vågräta läge.
 */
const ESTIMATED_CHARS_PER_PROBLEM_MEASUREMENT = 22;

/**
 * Geometrifigurens målstorlek — samma faktor/min/max som klockan och bråket
 * (se ovan) så att alla tre figurbaserade bladtyperna känns lika stora.
 * Rutan rymmer BÅDE figuren och dess måttetiketter; geometryFigure.ts drar in
 * själva figuren så att etiketterna får plats innanför samma ruta, vilket gör
 * att radhöjden nedan kan räknas precis som klockans.
 */
const GEOMETRY_FIGURE_FONT_FACTOR = 8;
const GEOMETRY_FIGURE_MIN_MM = 16;
const GEOMETRY_FIGURE_MAX_MM = 65;
/** Luft runt figuren i kolumnbredden, respektive mellan kolumner. */
const GEOMETRY_COLUMN_GUTTER_MM = 6;
/** Avstånd mellan figurrutans nederkant och svarsradens baslinje, i mm —
 * samma princip som CLOCK_FACE_LABEL_GAP_MM. Exporterad så att render.ts
 * placerar figuren utifrån exakt samma tal som här reserverats. */
export const GEOMETRY_FIGURE_LABEL_GAP_MM = 5;
/** Extra luft under svarsraden, för nedstick, innan nästa rads figur. */
const GEOMETRY_LABEL_DESCENDER_MM = 2;
/** Extra luft mellan en geometrirads block och nästa rads block. */
const GEOMETRY_ROW_EXTRA_GAP_MM = 4;

/**
 * Tallinjens/hundrutans målstorlek. Högre faktor och min/max än de andra
 * figurbaserade bladtyperna — hundrutan behöver rymma 100 tal i ett 10×10
 * rutnät och blir annars för liten för att vara läsbar, se
 * pdf/numberLineFigure.ts.
 */
const NUMBERLINE_FIGURE_FONT_FACTOR = 12;
const NUMBERLINE_FIGURE_MIN_MM = 30;
const NUMBERLINE_FIGURE_MAX_MM = 70;
/** Luft runt figuren i kolumnbredden, respektive mellan kolumner. */
const NUMBERLINE_COLUMN_GUTTER_MM = 6;
/** Avstånd mellan figurrutans nederkant och svarsradens baslinje, i mm —
 * samma princip som GEOMETRY_FIGURE_LABEL_GAP_MM. Exporterad så att
 * render.ts placerar figuren utifrån exakt samma tal som här reserverats. */
export const NUMBERLINE_FIGURE_LABEL_GAP_MM = 5;
/** Extra luft under svarsraden, för nedstick, innan nästa rads figur. */
const NUMBERLINE_LABEL_DESCENDER_MM = 2;
/** Extra luft mellan en tallinje-/hundrutrads block och nästa rads block. */
const NUMBERLINE_ROW_EXTRA_GAP_MM = 4;

/**
 * Koordinatsystemets målstorlek — mellan geometrins/klockans (8) och
 * tallinjens/hundrutans (12): ett rutnät behöver mer plats än en enkel figur
 * för att siffror och punkt ska rymmas läsligt, men mindre än hundrutans 100
 * utsatta tal.
 */
const COORDINATE_FIGURE_FONT_FACTOR = 10;
const COORDINATE_FIGURE_MIN_MM = 25;
const COORDINATE_FIGURE_MAX_MM = 65;
/** Luft runt figuren i kolumnbredden, respektive mellan kolumner. */
const COORDINATE_COLUMN_GUTTER_MM = 6;
/** Avstånd mellan figurrutans nederkant och svarsradens baslinje, i mm —
 * samma princip som NUMBERLINE_FIGURE_LABEL_GAP_MM. Exporterad så att
 * render.ts placerar figuren utifrån exakt samma tal som här reserverats. */
export const COORDINATE_FIGURE_LABEL_GAP_MM = 5;
/** Extra luft under svarsraden, för nedstick, innan nästa rads figur. */
const COORDINATE_LABEL_DESCENDER_MM = 2;
/** Extra luft mellan en koordinatrads block och nästa rads block. */
const COORDINATE_ROW_EXTRA_GAP_MM = 4;

/**
 * Statistikfigurens (tabell/stapeldiagram) höjd — till skillnad från de andra
 * figurbaserade bladtyperna är den INTE kvadratisk: bredden är alltid hela
 * kolumnbredden (kolumnantalet tvingas till 1, se resolveColumns), eftersom
 * kategorinamn och staplar behöver bredd snarare än höjd.
 */
const STATISTICS_FIGURE_HEIGHT_FONT_FACTOR = 5;
const STATISTICS_FIGURE_HEIGHT_MIN_MM = 30;
const STATISTICS_FIGURE_HEIGHT_MAX_MM = 48;
/** Avstånd mellan figurens nederkant och frågans första rad, i mm — samma
 * princip som GEOMETRY_FIGURE_LABEL_GAP_MM. Exporterad så att render.ts
 * placerar figuren utifrån exakt samma tal som här reserverats. */
export const STATISTICS_FIGURE_LABEL_GAP_MM = 6;
/** Hur många rader frågetexten radbryts till högst, se
 * EQUATION_WORD_QUESTION_MAX_LINES för samma princip. Exporterad så att
 * render.ts radbryter till exakt lika många rader som reserverats här. */
export const STATISTICS_QUESTION_MAX_LINES = 2;
/** Extra luft mellan en statistikrads block och nästa rads block. */
const STATISTICS_ROW_EXTRA_GAP_MM = 6;

/**
 * Lyckohjulets målstorlek — en kvadratisk ruta (cirkeln ska vara lika bred
 * som hög), i stil med klockans/bråkets figurer, men mindre eftersom
 * sannolikhetsbladet (till skillnad från de rent figurbaserade bladen)
 * tvingas till en enda kolumn (se resolveColumns) och figuren bara används
 * för en av de fyra uppgiftstyperna (spinner) — en alltför stor ruta skulle
 * slösa bort utrymme för de övriga (rena text-) uppgifterna.
 */
const PROBABILITY_FIGURE_HEIGHT_FONT_FACTOR = 8;
const PROBABILITY_FIGURE_MIN_MM = 20;
const PROBABILITY_FIGURE_MAX_MM = 40;
/** Avstånd mellan figurens nederkant och frågans första rad, i mm — samma
 * princip som STATISTICS_FIGURE_LABEL_GAP_MM. Exporterad så att render.ts
 * placerar figuren utifrån exakt samma tal som här reserverats. */
export const PROBABILITY_FIGURE_LABEL_GAP_MM = 6;
/** Hur många rader frågetexten radbryts till högst — en bagge-/påsuppgift
 * kan bli en längre mening än statistikens frågor, se
 * STATISTICS_QUESTION_MAX_LINES för samma princip. */
export const PROBABILITY_QUESTION_MAX_LINES = 3;
/** Extra luft mellan en sannolikhetsrads block och nästa rads block. */
const PROBABILITY_ROW_EXTRA_GAP_MM = 6;

/**
 * Grafuppgiftens höjd — samma "bredare än hög, hela kolumnbredden"-princip
 * som statistikens tabell/diagram (STATISTICS_FIGURE_HEIGHT_FONT_FACTOR):
 * axeletiketter i båda led behöver sidbredd snarare än höjd, och en
 * jämförelseuppgift (två linjer + etiketter) behöver ännu mer bredd än
 * statistikens stapeldiagram. Något högre min/max än statistikens för att
 * rymma både axelrubriker och rutnätssiffror utan att bli för hoptryckt.
 */
const GRAPHS_FIGURE_HEIGHT_FONT_FACTOR = 6;
const GRAPHS_FIGURE_HEIGHT_MIN_MM = 35;
const GRAPHS_FIGURE_HEIGHT_MAX_MM = 55;
/** Avstånd mellan figurens nederkant och frågans första rad, i mm — samma
 * princip som STATISTICS_FIGURE_LABEL_GAP_MM. Exporterad så att render.ts
 * placerar figuren utifrån exakt samma tal som här reserverats. */
export const GRAPHS_FIGURE_LABEL_GAP_MM = 6;
/** Hur många rader frågetexten radbryts till högst, se
 * STATISTICS_QUESTION_MAX_LINES för samma princip. */
export const GRAPHS_QUESTION_MAX_LINES = 2;
/** Extra luft mellan en grafrads block och nästa rads block. */
const GRAPHS_ROW_EXTRA_GAP_MM = 6;

/**
 * Hur långt en obesvarad ELLER besvarad bråkuppgifts täljar/streck/nämnare
 * -stapel sträcker sig OVANFÖR nämnarens baslinje — den textskalade
 * varianten (siffror, se drawStackedFractionText i render.ts) ELLER den
 * fasta rute-varianten (svarsstil 'box', se drawStackedFractionBlank),
 * vilken som vinner beror på teckenstorleken. Delad mellan 'fraction'- och
 * 'fractionText'-lägets radhöjd nedan OCH render.ts:s figurplacering, så att
 * de aldrig kan glida isär (samma klass av bugg som tidigare hittades här).
 */
export function fractionStackReachAboveMm(fontSizeMm: number): number {
  return Math.max(
    fontSizeMm * (1 + VERTICAL_LINE_STEP_FACTOR),
    FRACTION_BLANK_STACK_GAP_MM + FRACTION_BLANK_BOX_REACH_ABOVE_MM,
  );
}

/** Extra luft under en talföljdsrad innan nästa rads talföljd börjar — samma
 * roll som CLOCK_ROW_EXTRA_GAP_MM m.fl., men större: en enkel textrad med
 * siffror läses lättare isär med mer luft mellan raderna än en vanlig
 * uppgift. */
const PATTERN_ROW_EXTRA_GAP_MM = 6;
/**
 * Hur mycket större talföljdens text ritas jämfört med dokumentets valda
 * teckenstorlek (config.fontSizePt) — en enda rad med få tecken per
 * kolumn (en siffra i taget) läser annars lätt som liten text trots att
 * den har gott om plats. Exporterad så att render.ts (som faktiskt sätter
 * teckenstorleken, se computePatternMetrics) och radhöjden här alltid
 * utgår från samma bastal.
 */
export const PATTERN_FONT_SCALE = 1.15;

export type DocumentLayoutMode =
  | 'grid'
  | 'vertical'
  | 'clock'
  | 'fraction'
  | 'fractionText'
  | 'geometry'
  | 'pattern'
  | 'equation'
  | 'equationWord'
  | 'equationWordMedium'
  | 'equationWordHard'
  | 'measurement'
  | 'numberline'
  | 'coordinate'
  | 'statistics'
  | 'probability'
  | 'graphs';

/**
 * Antal rader som reserveras för SJÄLVA FRÅGAN i en textuppgift (utöver
 * detta tillkommer alltid en extra rad för "Svar: ..."), se
 * computeEquationWordMetrics i render.ts — den krymper teckenstorleken tills
 * frågan radbryts till högst så här många rader. Exporterad så att render.ts
 * (som faktiskt radbryter texten) och den här filens radhöjdsberäkning
 * nedan alltid reserverar exakt lika mycket utrymme, samma princip som
 * fractionStackReachAboveMm.
 */
export const EQUATION_WORD_QUESTION_MAX_LINES = 3;
/**
 * Samma roll som EQUATION_WORD_QUESTION_MAX_LINES, men för den medelsvåra
 * nivåns tvåstegsfråga (längre text — en startmängd, två förändringar och
 * ett sluttal, se createMediumWordProblem i core/equations.ts).
 */
export const EQUATION_WORD_MEDIUM_QUESTION_MAX_LINES = 5;
/**
 * Samma roll som EQUATION_WORD_QUESTION_MAX_LINES, men för den svåra
 * nivåns fråga om tre personer som delar en summa (längst text av de tre
 * nivåerna, se createHardWordProblem i core/equations.ts).
 */
export const EQUATION_WORD_HARD_QUESTION_MAX_LINES = 7;
/** Extra luft under en textuppgifts block (fråga + svarsrad) innan nästa
 * rads block börjar — samma roll som CLOCK_ROW_EXTRA_GAP_MM m.fl. */
const EQUATION_WORD_ROW_EXTRA_GAP_MM = 6;

export interface GridLayoutInput {
  problemCount: number;
  fontSizePt: number;
  columns: number | 'auto';
  /** Standard 'grid' om utelämnad. */
  layout?: DocumentLayoutMode;
  metrics?: PageMetrics;
}

export interface CellPosition {
  /** 0-baserat index i den fullständiga uppgiftslistan. */
  index: number;
  /** 0-baserat sidnummer. */
  page: number;
  row: number;
  column: number;
  xMm: number;
  yMm: number;
}

export interface GridLayout {
  columns: number;
  columnWidthMm: number;
  rowHeightMm: number;
  rowsPerPage: number;
  problemsPerPage: number;
  pageCount: number;
  positions: CellPosition[];
  /** Bara satt när layout är 'clock' — urtavlans diameter, se drawClockProblem i render.ts. */
  clockDiameterMm?: number;
  /** Bara satt när layout är 'fraction' — figurens sida (cirkelns diameter,
   * stapelns bredd), se drawFractionProblem i render.ts. */
  fractionSizeMm?: number;
  /** Bara satt när layout är 'geometry' — sidan på den ruta figuren och dess
   * måttetiketter ritas inom, se drawGeometryProblem i render.ts. */
  geometryFigureSizeMm?: number;
  /** Bara satt när layout är 'numberline' — sidan på den ruta tallinjen/
   * hundrutan ritas inom, se drawNumberLineProblem i render.ts. */
  numberLineFigureSizeMm?: number;
  /** Bara satt när layout är 'coordinate' — sidan på den ruta koordinatsystemet
   * ritas inom, se drawCoordinateProblem i render.ts. */
  coordinateFigureSizeMm?: number;
  /** Bara satt när layout är 'statistics' — höjden på rutan tabellen/
   * diagrammet ritas inom (bredden är alltid columnWidthMm), se
   * drawStatisticsProblem i render.ts. */
  statisticsFigureHeightMm?: number;
  /** Bara satt när layout är 'probability' — sidan på den kvadratiska ruta
   * lyckohjulet ritas inom, se drawProbabilityProblem i render.ts. */
  probabilityFigureSizeMm?: number;
  /** Bara satt när layout är 'graphs' — höjden på rutan grafen ritas inom
   * (bredden är alltid columnWidthMm), se drawGraphsProblem i render.ts. */
  graphsFigureHeightMm?: number;
}

export function computeGridLayout(input: GridLayoutInput): GridLayout {
  const metrics = input.metrics ?? A4_METRICS;
  const layoutMode = input.layout ?? 'grid';
  const fontSizeMm = input.fontSizePt * MM_PER_PT;
  const availableWidthMm = metrics.pageWidthMm - 2 * metrics.marginMm;
  const availableHeightMm =
    metrics.pageHeightMm - 2 * metrics.marginMm - metrics.headerHeightMm - metrics.footerHeightMm;

  const targetClockDiameterMm = clamp(
    fontSizeMm * CLOCK_DIAMETER_FONT_FACTOR,
    CLOCK_DIAMETER_MIN_MM,
    CLOCK_DIAMETER_MAX_MM,
  );
  const targetFractionSizeMm = clamp(
    fontSizeMm * FRACTION_SHAPE_FONT_FACTOR,
    FRACTION_SHAPE_MIN_MM,
    FRACTION_SHAPE_MAX_MM,
  );
  const targetGeometryFigureSizeMm = clamp(
    fontSizeMm * GEOMETRY_FIGURE_FONT_FACTOR,
    GEOMETRY_FIGURE_MIN_MM,
    GEOMETRY_FIGURE_MAX_MM,
  );
  const targetNumberLineFigureSizeMm = clamp(
    fontSizeMm * NUMBERLINE_FIGURE_FONT_FACTOR,
    NUMBERLINE_FIGURE_MIN_MM,
    NUMBERLINE_FIGURE_MAX_MM,
  );
  const targetCoordinateFigureSizeMm = clamp(
    fontSizeMm * COORDINATE_FIGURE_FONT_FACTOR,
    COORDINATE_FIGURE_MIN_MM,
    COORDINATE_FIGURE_MAX_MM,
  );
  const statisticsFigureHeightMm =
    layoutMode === 'statistics'
      ? clamp(
          fontSizeMm * STATISTICS_FIGURE_HEIGHT_FONT_FACTOR,
          STATISTICS_FIGURE_HEIGHT_MIN_MM,
          STATISTICS_FIGURE_HEIGHT_MAX_MM,
        )
      : undefined;
  const probabilityFigureSizeMm =
    layoutMode === 'probability'
      ? clamp(
          fontSizeMm * PROBABILITY_FIGURE_HEIGHT_FONT_FACTOR,
          PROBABILITY_FIGURE_MIN_MM,
          PROBABILITY_FIGURE_MAX_MM,
        )
      : undefined;
  const graphsFigureHeightMm =
    layoutMode === 'graphs'
      ? clamp(
          fontSizeMm * GRAPHS_FIGURE_HEIGHT_FONT_FACTOR,
          GRAPHS_FIGURE_HEIGHT_MIN_MM,
          GRAPHS_FIGURE_HEIGHT_MAX_MM,
        )
      : undefined;
  const targetVisualSizeMm =
    layoutMode === 'fraction'
      ? targetFractionSizeMm
      : layoutMode === 'geometry'
        ? targetGeometryFigureSizeMm
        : layoutMode === 'numberline'
          ? targetNumberLineFigureSizeMm
          : layoutMode === 'coordinate'
            ? targetCoordinateFigureSizeMm
            : targetClockDiameterMm;

  const columns = resolveColumns(
    input.columns,
    layoutMode,
    fontSizeMm,
    availableWidthMm,
    targetVisualSizeMm,
  );
  const columnWidthMm = availableWidthMm / columns;

  // Ett manuellt valt kolumnantal kan ge en kolumn som är smalare eller
  // bredare än målstorleken — figuren klämmer till kolumnens faktiska bredd i
  // stället för att sticka ut i nästa kolumn eller bli onödigt liten.
  const clockDiameterMm =
    layoutMode === 'clock'
      ? clamp(
          Math.min(targetClockDiameterMm, columnWidthMm - CLOCK_COLUMN_GUTTER_MM),
          CLOCK_DIAMETER_MIN_MM,
          CLOCK_DIAMETER_MAX_MM,
        )
      : undefined;
  const fractionSizeMm =
    layoutMode === 'fraction'
      ? clamp(
          Math.min(targetFractionSizeMm, columnWidthMm - FRACTION_COLUMN_GUTTER_MM),
          FRACTION_SHAPE_MIN_MM,
          FRACTION_SHAPE_MAX_MM,
        )
      : undefined;
  const geometryFigureSizeMm =
    layoutMode === 'geometry'
      ? clamp(
          Math.min(targetGeometryFigureSizeMm, columnWidthMm - GEOMETRY_COLUMN_GUTTER_MM),
          GEOMETRY_FIGURE_MIN_MM,
          GEOMETRY_FIGURE_MAX_MM,
        )
      : undefined;
  const numberLineFigureSizeMm =
    layoutMode === 'numberline'
      ? clamp(
          Math.min(targetNumberLineFigureSizeMm, columnWidthMm - NUMBERLINE_COLUMN_GUTTER_MM),
          NUMBERLINE_FIGURE_MIN_MM,
          NUMBERLINE_FIGURE_MAX_MM,
        )
      : undefined;
  const coordinateFigureSizeMm =
    layoutMode === 'coordinate'
      ? clamp(
          Math.min(targetCoordinateFigureSizeMm, columnWidthMm - COORDINATE_COLUMN_GUTTER_MM),
          COORDINATE_FIGURE_MIN_MM,
          COORDINATE_FIGURE_MAX_MM,
        )
      : undefined;

  const rowHeightMm =
    layoutMode === 'vertical'
      ? Math.max(
          fontSizeMm * (2 * VERTICAL_LINE_STEP_FACTOR + VERTICAL_ROW_EXTRA_GAP_FACTOR),
          MIN_ROW_HEIGHT_MM * 2.5,
        )
      : layoutMode === 'clock'
        ? clockDiameterMm! +
          CLOCK_FACE_LABEL_GAP_MM +
          fontSizeMm +
          CLOCK_LABEL_DESCENDER_MM +
          CLOCK_ROW_EXTRA_GAP_MM
        : layoutMode === 'fraction'
          ? fractionSizeMm! +
            FRACTION_SHAPE_LABEL_GAP_MM +
            fractionStackReachAboveMm(fontSizeMm) +
            FRACTION_LABEL_DESCENDER_MM +
            FRACTION_ROW_EXTRA_GAP_MM
          : layoutMode === 'fractionText'
            ? // Samma stapelhöjd som 'fraction', men UTAN figur (och därmed
              // utan FRACTION_SHAPE_LABEL_GAP_MM) — se 'toPercent' i
              // core/fractions.ts och drawFractionToPercentProblem i
              // render.ts.
              fractionStackReachAboveMm(fontSizeMm) +
              FRACTION_LABEL_DESCENDER_MM +
              FRACTION_ROW_EXTRA_GAP_MM
            : layoutMode === 'geometry'
              ? // Samma uppbyggnad som klockläget: figurruta + luft + en
                // textrad (svarsraden) + nedstick + luft till nästa rad.
                geometryFigureSizeMm! +
                GEOMETRY_FIGURE_LABEL_GAP_MM +
                fontSizeMm +
                GEOMETRY_LABEL_DESCENDER_MM +
                GEOMETRY_ROW_EXTRA_GAP_MM
              : layoutMode === 'equationWord'
                ? // Fråga (upp till EQUATION_WORD_QUESTION_MAX_LINES rader)
                  // + en extra rad för "Svar: ...", samma radavstånd
                  // (VERTICAL_LINE_STEP_FACTOR) som räknesättets
                  // uppställningsläge staplar sina rader med.
                  (EQUATION_WORD_QUESTION_MAX_LINES + 1) * fontSizeMm * VERTICAL_LINE_STEP_FACTOR +
                  EQUATION_WORD_ROW_EXTRA_GAP_MM
                : layoutMode === 'equationWordMedium'
                  ? (EQUATION_WORD_MEDIUM_QUESTION_MAX_LINES + 1) *
                      fontSizeMm *
                      VERTICAL_LINE_STEP_FACTOR +
                    EQUATION_WORD_ROW_EXTRA_GAP_MM
                  : layoutMode === 'equationWordHard'
                    ? (EQUATION_WORD_HARD_QUESTION_MAX_LINES + 1) *
                        fontSizeMm *
                        VERTICAL_LINE_STEP_FACTOR +
                      EQUATION_WORD_ROW_EXTRA_GAP_MM
                    : layoutMode === 'pattern'
                      ? Math.max(
                          fontSizeMm * PATTERN_FONT_SCALE * LINE_HEIGHT_FACTOR,
                          MIN_ROW_HEIGHT_MM,
                        ) + PATTERN_ROW_EXTRA_GAP_MM
                      : layoutMode === 'numberline'
                        ? // Samma uppbyggnad som geometriläget: figurruta +
                          // luft + en textrad (svarsraden) + nedstick + luft
                          // till nästa rad.
                          numberLineFigureSizeMm! +
                          NUMBERLINE_FIGURE_LABEL_GAP_MM +
                          fontSizeMm +
                          NUMBERLINE_LABEL_DESCENDER_MM +
                          NUMBERLINE_ROW_EXTRA_GAP_MM
                        : layoutMode === 'coordinate'
                          ? // Samma uppbyggnad som numberline-/geometriläget.
                            coordinateFigureSizeMm! +
                            COORDINATE_FIGURE_LABEL_GAP_MM +
                            fontSizeMm +
                            COORDINATE_LABEL_DESCENDER_MM +
                            COORDINATE_ROW_EXTRA_GAP_MM
                          : layoutMode === 'statistics'
                            ? // Figurruta (tabell/diagram) + luft + fråga
                              // (upp till STATISTICS_QUESTION_MAX_LINES rader)
                              // + en extra rad för svarsraden, samma
                              // radavstånd som equationWord-lägena.
                              statisticsFigureHeightMm! +
                              STATISTICS_FIGURE_LABEL_GAP_MM +
                              (STATISTICS_QUESTION_MAX_LINES + 1) *
                                fontSizeMm *
                                VERTICAL_LINE_STEP_FACTOR +
                              STATISTICS_ROW_EXTRA_GAP_MM
                            : layoutMode === 'probability'
                              ? // Figurruta (lyckohjulet, bara relevant för
                                // 'spinner'-uppgifter) + luft + fråga (upp
                                // till PROBABILITY_QUESTION_MAX_LINES rader)
                                // + en extra rad för svarsraden, samma
                                // radavstånd som statistics-/equationWord-
                                // lägena.
                                probabilityFigureSizeMm! +
                                PROBABILITY_FIGURE_LABEL_GAP_MM +
                                (PROBABILITY_QUESTION_MAX_LINES + 1) *
                                  fontSizeMm *
                                  VERTICAL_LINE_STEP_FACTOR +
                                PROBABILITY_ROW_EXTRA_GAP_MM
                              : layoutMode === 'graphs'
                                ? // Figurruta (grafen) + luft + fråga (upp
                                  // till GRAPHS_QUESTION_MAX_LINES rader) +
                                  // en extra rad för svarsraden, samma
                                  // radavstånd som statistics-/probability-
                                  // lägena.
                                  graphsFigureHeightMm! +
                                  GRAPHS_FIGURE_LABEL_GAP_MM +
                                  (GRAPHS_QUESTION_MAX_LINES + 1) *
                                    fontSizeMm *
                                    VERTICAL_LINE_STEP_FACTOR +
                                  GRAPHS_ROW_EXTRA_GAP_MM
                                : Math.max(fontSizeMm * LINE_HEIGHT_FACTOR, MIN_ROW_HEIGHT_MM);
  const rowsPerPage = Math.max(1, Math.floor(availableHeightMm / rowHeightMm));
  // Rubrik (och namn/datum/instruktion) skrivs bara ut på sidans "sida 1"
  // inom varje sektion (se drawHeader i render.ts) — på senare sidor i
  // samma sektion får uppgifterna använda hela höjden som annars hade gått
  // till sidhuvudet.
  const availableHeightMmContinuation = availableHeightMm + metrics.headerHeightMm;
  const rowsPerPageContinuation = Math.max(
    1,
    Math.floor(availableHeightMmContinuation / rowHeightMm),
  );

  const problemsPerPage = columns * rowsPerPage;
  const problemsPerPageContinuation = columns * rowsPerPageContinuation;
  const pageCount =
    input.problemCount > 0
      ? input.problemCount <= problemsPerPage
        ? 1
        : 1 +
          Math.ceil((input.problemCount - problemsPerPage) / problemsPerPageContinuation)
      : 0;

  const positions: CellPosition[] = [];
  for (let index = 0; index < input.problemCount; index++) {
    const onFirstPage = index < problemsPerPage;
    const indexOnPage = onFirstPage
      ? index
      : (index - problemsPerPage) % problemsPerPageContinuation;
    const page = onFirstPage
      ? 0
      : 1 + Math.floor((index - problemsPerPage) / problemsPerPageContinuation);
    const row = Math.floor(indexOnPage / columns);
    const column = indexOnPage % columns;
    positions.push({
      index,
      page,
      row,
      column,
      xMm: metrics.marginMm + column * columnWidthMm,
      yMm:
        metrics.marginMm +
        (onFirstPage ? metrics.headerHeightMm : 0) +
        (row + 1) * rowHeightMm,
    });
  }

  return {
    columns,
    columnWidthMm,
    rowHeightMm,
    rowsPerPage,
    problemsPerPage,
    pageCount,
    positions,
    clockDiameterMm,
    fractionSizeMm,
    geometryFigureSizeMm,
    numberLineFigureSizeMm,
    coordinateFigureSizeMm,
    statisticsFigureHeightMm,
    probabilityFigureSizeMm,
    graphsFigureHeightMm,
  };
}

function resolveColumns(
  columns: number | 'auto',
  layoutMode: DocumentLayoutMode,
  fontSizeMm: number,
  availableWidthMm: number,
  targetVisualSizeMm: number,
): number {
  // Mönsterblad tillåter aldrig flera kolumner, oavsett vad `columns` säger
  // (manuellt valt tal, "auto", eller en delad länk sparad innan den här
  // spärren fanns) — en rad med många termer (högt termCount) blir annars
  // för bred för en smal kolumn och krymps ner till en teckenstorlek som är
  // jobbig att läsa, se computePatternMetrics i render.ts. En enda kolumn
  // som fyller hela sidbredden ger radet gott om plats i stället.
  // Statistikuppgifter (tabell/stapeldiagram + frågetext) behöver, precis
  // som mönsterbladet, hela sidbredden i stället för flera smala kolumner.
  if (
    layoutMode === 'pattern' ||
    layoutMode === 'statistics' ||
    layoutMode === 'probability' ||
    layoutMode === 'graphs'
  ) {
    return 1;
  }
  if (columns === 'auto') {
    if (
      layoutMode === 'clock' ||
      layoutMode === 'fraction' ||
      layoutMode === 'geometry' ||
      layoutMode === 'numberline' ||
      layoutMode === 'coordinate'
    ) {
      const gutterMm =
        layoutMode === 'clock'
          ? CLOCK_COLUMN_GUTTER_MM
          : layoutMode === 'fraction'
            ? FRACTION_COLUMN_GUTTER_MM
            : layoutMode === 'geometry'
              ? GEOMETRY_COLUMN_GUTTER_MM
              : layoutMode === 'numberline'
                ? NUMBERLINE_COLUMN_GUTTER_MM
                : COORDINATE_COLUMN_GUTTER_MM;
      const estimatedCellWidthMm = targetVisualSizeMm + gutterMm;
      return Math.max(1, Math.floor(availableWidthMm / estimatedCellWidthMm));
    }
    const estimatedChars =
      layoutMode === 'vertical'
        ? ESTIMATED_CHARS_PER_PROBLEM_VERTICAL
        : layoutMode === 'fractionText'
          ? ESTIMATED_CHARS_PER_PROBLEM_FRACTION_TEXT
          : layoutMode === 'equation'
            ? ESTIMATED_CHARS_PER_PROBLEM_EQUATION
            : layoutMode === 'equationWord'
              ? ESTIMATED_CHARS_PER_PROBLEM_EQUATION_WORD
              : layoutMode === 'equationWordMedium'
                ? ESTIMATED_CHARS_PER_PROBLEM_EQUATION_WORD_MEDIUM
                : layoutMode === 'equationWordHard'
                  ? ESTIMATED_CHARS_PER_PROBLEM_EQUATION_WORD_HARD
                  : layoutMode === 'measurement'
                    ? ESTIMATED_CHARS_PER_PROBLEM_MEASUREMENT
                    : ESTIMATED_CHARS_PER_PROBLEM;
    const estimatedCellWidthMm =
      fontSizeMm * AVG_CHAR_WIDTH_FACTOR * estimatedChars + COLUMN_GUTTER_MM;
    return Math.max(1, Math.floor(availableWidthMm / estimatedCellWidthMm));
  }
  return Math.max(1, Math.floor(columns));
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
