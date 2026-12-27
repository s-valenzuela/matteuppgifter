export type Operation = 'add' | 'sub' | 'mul' | 'div';

export interface Range {
  min: number;
  max: number;
}

export interface OperationConfig {
  enabled: boolean;
  /** Talområde för operanderna (för division: divisor och kvot). */
  operandRange: Range;
  /** Valfri gräns på svaret. */
  resultRange?: Range;
  /** Subtraktion: byt plats på operanderna i stället för att ge ett negativt svar. */
  noNegative?: boolean;
  /**
   * Addition/subtraktion: undvik tiotalsövergång, dvs. uppgifter där man
   * måste växla mellan positionerna vid uppställning — additionens
   * entalssiffror ska aldrig summera till 10 eller mer, och subtraktionens
   * entalssiffra i a ska aldrig vara mindre än i b. Se crossesTens i
   * core/generate.ts.
   */
  avoidTenCrossing?: boolean;
  /** Multiplikation: begränsa den ena faktorn till dessa tabeller, t.ex. [2, 5, 10]. */
  tables?: number[];
  /** Division: lägg till en rest 0 <= r < divisor i stället för att alltid gå jämnt upp. */
  allowRemainder?: boolean;
}

export interface GeneratorConfig {
  operations: Record<Operation, OperationConfig>;
  /** Totalt antal uppgifter att generera, fördelat jämnt över valda räknesätt. */
  count: number;
  /** Undvik dubbletter (samma a och b) inom varje räknesätt så länge talområdet räcker till. */
  avoidDuplicates: boolean;
  /** Blanda ordningen på uppgifterna när fler än ett räknesätt är valt. */
  shuffle: boolean;
  /** Saknat tal: slumpar vilken del av uppgiften (a, b eller svaret) som är tom, t.ex. "3 + __ = 10". */
  missingNumber: boolean;
  seed: number;
}

/** Vilken del av uppgiften som är tom att fylla i. Standard 'answer' (den vanliga varianten). */
export type MissingSlot = 'a' | 'b' | 'answer';

export interface Problem {
  op: Operation;
  a: number;
  b: number;
  /** Svaret som ska skrivas i uppgiften (för division: kvoten). */
  answer: number;
  /** Endast satt för division när allowRemainder är true. */
  remainder?: number;
  missingSlot: MissingSlot;
}

/** Hur svarsfältet ritas när facit inte visas. */
export type AnswerStyle = 'blank' | 'line' | 'box';

/**
 * 'grid' — vågrätt: "12 + 7 = ____". 'vertical' — uppställning med talen
 * staplade och ett streck ovanför svaret, mer lämpat för större tal.
 */
export type DocumentLayout = 'grid' | 'vertical';

export interface DocumentHeader {
  title: string;
  showName: boolean;
  showDate: boolean;
  /**
   * Instruktionstext till eleven, t.ex. "Rita visarna." eller "Skriv i
   * bråkform." — skrivs ut i sidhuvudet på uppgiftssidan (inte facit), under
   * namn/datum-fälten. Tom sträng = ingen rad skrivs ut. Fylls i med ett
   * vettigt standardvärde automatiskt när bladtyp eller riktning ändras (se
   * computeDefaultInstructions i ui/state.ts), men går att skriva över för
   * hand.
   */
  instructions: string;
}

export interface DocumentConfig {
  header: DocumentHeader;
  fontSizePt: number;
  columns: number | 'auto';
  layout: DocumentLayout;
  answerStyle: AnswerStyle;
  /** Lägg till facit-sidor sist i dokumentet. */
  includeAnswerKey: boolean;
  /**
   * Löser den FÖRSTA uppgiften på uppgiftssidan redan i förväg, som ett
   * löst exempel — resten av uppgiftssidan är opåverkad (facit visar redan
   * alla uppgifter lösta, oavsett detta fält). En rad skrivs ut i
   * sidhuvudet så att det är tydligt att uppgift 1 redan är löst, se
   * drawHeader i pdf/render.ts.
   */
  exampleFirst: boolean;
  /** Visas i sidfoten så att bladet kan återskapas från samma GeneratorConfig. */
  seed: number;
  /** Skriv ut seeden i sidfoten (t.ex. "· seed 12345") — av som standard PÅ,
   * men går att stänga av för den som tycker den bara skräpar ner bladet.
   * Seeden fungerar likadant internt oavsett — det här styr bara om den
   * SKRIVS UT, precis som showName/showDate i DocumentHeader. */
  showSeed: boolean;
}

/** Vilken typ av blad som ska genereras — styr vilken av
 * generator/clock/fraction/geometry/pattern/equation/measurement/decimal/numberline/coordinate som används. */
export type SheetType =
  | 'arithmetic'
  | 'clock'
  | 'fraction'
  | 'geometry'
  | 'pattern'
  | 'equation'
  | 'measurement'
  | 'decimal'
  | 'numberline'
  | 'coordinate'
  | 'statistics'
  | 'probability'
  | 'graphs';

/**
 * Ett kryssbart minutmärke för klockuppgifter — flera kan vara påslagna
 * samtidigt (se ui/form.ts), och den slutgiltiga minutpoolen är unionen av
 * alla påslagna gruppers minuter. Grupperna är disjunkta så att ingen
 * kombination av kryssrutor ger dubbletter: hour=[0], half=[30],
 * quarter=[15,45], five=[5,10,20,25,35,40,50,55] — se core/clock.ts.
 */
export type ClockStep = 'hour' | 'half' | 'quarter' | 'five';

/** 'read' — läs av en urtavla med visare, skriv tiden i ord. 'draw' — given
 * tid i ord, rita visarna på en tom urtavla. 'digital' — läs av en urtavla
 * med visare, skriv tiden digitalt (t.ex. "06:30") i stället för i ord.
 * 'digitalDraw' — given tid digitalt (t.ex. "06:30"), rita visarna på en tom
 * urtavla — samma som 'draw' men källan är siffror i stället för ord. */
export type ClockDirection = 'read' | 'draw' | 'digital' | 'digitalDraw';

export interface ClockProblem {
  /** 1–12, som på urtavlan (inte 0–23). */
  hour: number;
  /** 0–55, alltid en multipel av 5. */
  minute: number;
  direction: ClockDirection;
}

export interface ClockGeneratorConfig {
  /** Minst en grupp bör vara ikryssad — validateClockConfig faller tillbaka
   * till ['hour'] och varnar annars, se core/validate.ts. */
  steps: ClockStep[];
  /** Uppgiftstyper som blandas på bladet — minst en, se validateClockConfig. */
  directions: ClockDirection[];
  showNumerals: boolean;
  showMinuteTicks: boolean;
  /** Totalt antal uppgifter att generera. */
  count: number;
  /** Undvik dubbletter (samma timme och minut) så länge steget rymmer tillräckligt många unika tider. */
  avoidDuplicates: boolean;
  /** Visas i sidfoten så att bladet kan återskapas — separat från generator.seed
   * eftersom klockblad och räknesättsblad är oberoende av varandra (se ui/state.ts). */
  seed: number;
}

/** 'circle' — en tårtbit-figur (cirkel delad i lika stora sektorer). 'bar' —
 * en stapel (rektangel delad i lika breda fält). Se pdf/fractionShape.ts. */
export type FractionShape = 'circle' | 'bar';

/**
 * 'identify' — figuren är redan färglagd, eleven läser av och skriver
 * bråket. 'shade' — bråket ges som text, eleven färglägger figuren själv
 * (facit visar den rätt färglagd). 'identifyPercent' — som 'identify', men
 * eleven skriver bråkets andel i procent i stället för som bråk (t.ex. en
 * halvfärgad cirkel → "50 %"). 'toPercent' — helt utan figur: bråket ges som
 * text och eleven räknar om det till procent, för äldre elever som inte
 * längre behöver den visuella crutchen. 'ofNumber' — också helt utan figur:
 * bråket ges tillsammans med ett tal och eleven räknar ut bråkdelen av talet
 * (t.ex. "2/5 av 240 = ___"), se FractionProblem.wholeNumber. 'percentOfNumber'
 * — samma idé som 'ofNumber' men med en given procentandel i stället för ett
 * bråk (t.ex. "20 % av 150 = ___"), se FractionProblem.percent/wholeNumber.
 * 'addSub' — addition eller subtraktion av två bråk (t.ex. "1/2 + 1/4 = ___",
 * eller "3/4 + 6/4 = ___" där svaret blir ett blandat tal större än 1), se
 * FractionProblem.secondNumerator/secondDenominator/operator och
 * FractionGeneratorConfig.additionLevel.
 * Flera kan väljas samtidigt, se FractionGeneratorConfig.directions; bara om
 * alla valda är 'toPercent'/'ofNumber'/'percentOfNumber'/'addSub' (ingen
 * behöver en figur) används den tätare 'fractionText'-layouten (se
 * renderFractionSheetToPdf).
 */
export type FractionDirection =
  | 'identify'
  | 'shade'
  | 'identifyPercent'
  | 'toPercent'
  | 'ofNumber'
  | 'percentOfNumber'
  | 'addSub';

export interface FractionProblem {
  /** 1 till denominator−1 (äkta bråk — aldrig 0 eller hela figuren). Utan
   * betydelse för direction 'percentOfNumber', som använder `percent` i
   * stället, eller 'addSub', vars andra bråk kan vara ett oäkta bråk, se
   * secondNumerator. */
  numerator: number;
  denominator: number;
  shape: FractionShape;
  direction: FractionDirection;
  /** Satt för direction 'ofNumber' ELLER 'percentOfNumber' — talet
   * bråkdelen/procentandelen ska räknas ut av. Alltid valt så att svaret blir
   * ett jämnt heltal, se generateFractionProblems i core/fractions.ts. */
  wholeNumber?: number;
  /** Bara satt för direction 'percentOfNumber' — den givna procentandelen
   * (t.ex. 20 för "20 % av 150"), se PERCENT_OF_NUMBER_VALUES i
   * core/fractions.ts. */
  percent?: number;
  /** Bara satt för direction 'addSub' — det andra bråkets täljare/nämnare
   * (till skillnad från numerator/denominator kan secondNumerator vara ett
   * oäkta bråk, dvs. större än secondDenominator, t.ex. 6/4) och om de två
   * bråken ska adderas eller subtraheras. Svaret (inklusive en ev. heltalsdel
   * för ett blandat tal) räknas fram vid behov, se fractionAddSubAnswer i
   * core/fractions.ts — aldrig negativt, se buildAddSubFraction. */
  secondNumerator?: number;
  secondDenominator?: number;
  operator?: 'add' | 'sub';
}

/**
 * Svårighetsgraden för 'addSub'-uppgifter, se buildAddSubFraction i
 * core/fractions.ts. 'easy' — samma nämnare, bara addition, svaret aldrig
 * större än 1. 'medium' — nämnare som hänger ihop (samma, eller den ena en
 * multipel av den andra), addition eller subtraktion, svaret får bli ett
 * blandat tal. 'hard' — helt fristående nämnare (kräver minsta gemensamma
 * nämnare), addition eller subtraktion, svaret får bli ett blandat tal.
 */
export type FractionOpLevel = 'easy' | 'medium' | 'hard';

export interface FractionGeneratorConfig {
  /** Vilka nämnare som får förekomma — minst en bör vara ikryssad, se
   * FRACTION_DENOMINATORS i core/fractions.ts och validateFractionConfig. */
  denominators: number[];
  shapes: FractionShape[];
  /** Uppgiftstyper som blandas på bladet — minst en, se validateFractionConfig. */
  directions: FractionDirection[];
  /** Visa bråkets procentvärde (avrundat till närmaste heltal, med "≈" om
   * det inte går jämnt upp) bredvid bråket, varhelst det skrivs ut som
   * siffror — se drawStackedFractionText i pdf/render.ts. */
  showPercent: boolean;
  /** Svårighetsgraden för direction 'addSub', se FractionOpLevel. Utan
   * betydelse för övriga directions. */
  additionLevel: FractionOpLevel;
  /** Totalt antal uppgifter att generera. */
  count: number;
  /** Undvik dubbletter (samma form, täljare och nämnare) så länge poolen räcker till. */
  avoidDuplicates: boolean;
  /** Visas i sidfoten — separat seed, se motsvarande kommentar på ClockGeneratorConfig. */
  seed: number;
}

/** Geometrifigurerna eleven kan få räkna på. Se pdf/geometryFigure.ts. 'angle'
 * är en fristående vinkel att mäta med gradskiva — inte kopplad till
 * sideRange, se ANGLE_MIN/MAX_DEGREES i core/geometry.ts. */
export type GeometryShape = 'rectangle' | 'triangle' | 'circle' | 'angle';

/** Vad som ska räknas ut. 'angle' (mät en fristående vinkel) och 'angleSum'
 * (räkna ut triangelns tredje vinkel) hör bara till shape 'angle' respektive
 * 'triangle' — se VALID_MEASURES_FOR_SHAPE i core/geometry.ts. */
export type GeometryMeasure = 'area' | 'perimeter' | 'angle' | 'angleSum';

/**
 * En geometriuppgift. Medvetet en union och inte ett platt objekt med
 * valfria fält: vilka mått som behövs beror på BÅDE figur och efterfrågat
 * mått, och unionen gör de omöjliga kombinationerna orepresenterbara.
 *
 * Framför allt triangeln: arean kräver bas och höjd, medan omkretsen kräver
 * alla tre sidorna (de går inte att räkna ut ur bas+höjd). Omkretstrianglar
 * byggs därför av pythagoreiska tripplar — rätvinkliga med heltalssidor — så
 * att a+b+c alltid går jämnt ut, se PYTHAGOREAN_TRIPLES i core/geometry.ts.
 * Areatrianglar har ingen sådan begränsning och slumpas fritt (med bas×höjd
 * jämnt, så att bas×höjd/2 blir ett heltal), vilket ger en mycket större pool.
 *
 * angleSum ger triangelns två KÄNDA vinklar (i grader) — den tredje är
 * svaret, 180 minus de två. angle (den fristående vinkelfiguren) ger de
 * GRADER som ritas ut, också svaret — precis som area/omkrets är figurens
 * mått alltid synliga, det uträknade svaret aldrig.
 */
export type GeometryProblem =
  | { shape: 'rectangle'; measure: GeometryMeasure; widthCm: number; heightCm: number }
  | { shape: 'circle'; measure: GeometryMeasure; radiusCm: number }
  | { shape: 'triangle'; measure: 'area'; baseCm: number; heightCm: number }
  | { shape: 'triangle'; measure: 'perimeter'; sidesCm: [number, number, number] }
  | { shape: 'triangle'; measure: 'angleSum'; angle1Degrees: number; angle2Degrees: number }
  | { shape: 'angle'; measure: 'angle'; degrees: number };

export interface GeometryGeneratorConfig {
  shapes: GeometryShape[];
  measures: GeometryMeasure[];
  /** Talområde för figurernas mått i cm (rektangelns sidor, triangelns bas
   * och höjd, cirkelns radie). */
  sideRange: Range;
  /** Skriv ut enheter: "6 cm" på figuren och "cm²"/"cm" efter svaret. */
  showUnits: boolean;
  /** Totalt antal uppgifter att generera. */
  count: number;
  /** Undvik dubbletter (samma figur, mått och efterfrågat mått) så länge poolen räcker till. */
  avoidDuplicates: boolean;
  /** Visas i sidfoten — separat seed, se motsvarande kommentar på ClockGeneratorConfig. */
  seed: number;
}

/**
 * En talföljd med jämnt mellanrum (steg), t.ex. "2, 4, 6, __, 10". Index 0
 * och 1 i terms är ALLTID synliga (aldrig med i hiddenIndices) — de två
 * ankartermerna gör att steget går att läsa av direkt, se
 * generatePatternProblems i core/patterns.ts.
 */
export interface PatternProblem {
  /** Alla termer i följden, i ordning. */
  terms: number[];
  /** 0-baserade index i terms som är dolda och ska fyllas i av eleven. */
  hiddenIndices: number[];
  /** Skillnaden mellan varje term (negativ för en nedåtgående följd). */
  step: number;
}

/**
 * En enkel ekvation med en obekant, t.ex. "x + 5 = 12" eller "12 - x = 4".
 * Det obekanta talet skrivs alltid som "x" INUTI uttrycket (aldrig ensamt på
 * högersidan, t.ex. "5 + 7 = x" — det vore bara ett omdöpt vanligt tal, inte
 * en ekvation att lösa) — se unknownSlot. `a`/`b` är de SANNA värdena;
 * `result` är op(a, b), talet på ekvationens högersida.
 */
export interface EquationProblem {
  op: Operation;
  a: number;
  b: number;
  result: number;
  /** Vilken operand som skrivs som "x". Division har alltid 'a' (dividenden)
   * — se core/equations.ts för samma solvability-resonemang som
   * chooseMissingSlot i core/generate.ts. */
  unknownSlot: 'a' | 'b';
  /** Hur just den här uppgiften visas, se EquationGeneratorConfig.directions. */
  direction: EquationDirection;
  /**
   * Samma uppgift formulerad som en kort svensk textuppgift i stället för
   * symboler, t.ex. "Anna hade några kulor. Anna fick 5 till och hade sedan
   * 12 kulor. Hur många kulor hade Anna från början?" — `question` är
   * frågan utan svaret, `answerLine` en färdig "Svar: 7 kulor"-rad med rätt
   * böjning. Beräknas ALLTID vid generering (oavsett
   * EquationGeneratorConfig.direction) så att fältet aldrig är odefinierat
   * — ignoreras helt i 'symbolic'-läge, se WORD_TEMPLATES i
   * core/equations.ts.
   */
  word: { question: string; answerLine: string };
  /** Endast satt för division när resultatet inte går jämnt upp, se
   * EquationGeneratorConfig.divisionRemainder — tvingar fram direction
   * 'word' för just den uppgiften (se generateEquationProblems), eftersom
   * en rest inte går att skriva som en entydig "x ÷ b = resultat". */
  remainder?: number;
}

/**
 * Hur en ekvationsuppgift presenteras. 'symbolic' — "x + 5 = 12", som idag.
 * 'word' — samma underliggande uppgift som en kort textuppgift på svenska,
 * se EquationProblem.word. Väljs båda används textuppgifternas radhöjd för
 * hela sidan (pdf/layout.ts har en radhöjd per sida, inte per uppgift).
 */
export type EquationDirection = 'symbolic' | 'word';

/**
 * Textuppgifternas svårighetsgrad, se core/equations.ts. 'easy' — ett steg,
 * en dold operand (nuvarande mallar, t.ex. "Anna hade några kulor...").
 * 'medium' — två steg: en startmängd som inte nämns, följd av två kända
 * förändringar och ett känt sluttal; eleven räknar baklänges i två steg.
 * 'hard' — en summa delas mellan tre namngivna personer (en bråkdel av
 * totalen + ett fast belopp + en obekant rest), svaret ska anges BÅDE i
 * kronor och som bråkdel av totalen. Gäller bara i 'word'-läge — en
 * tvåstegs- eller tre-personers-uppgift går inte att visa som en enda rad
 * symboler, se validateEquationConfig som tvingar direction till 'word' när
 * wordDifficulty inte är 'easy'.
 */
export type EquationWordDifficulty = 'easy' | 'medium' | 'hard';

export interface EquationGeneratorConfig {
  /** Vilka räknesätt som får förekomma — minst ett bör vara ikryssat, se
   * validateEquationConfig. */
  operations: Record<Operation, boolean>;
  /** Talområde för de kända talen (och för x:s värde). */
  operandRange: Range;
  /** Tillåt att x eller mellanledet blir negativt — annars byts a/b vid
   * subtraktion, som OperationConfig.noNegative. Stängs av (med en varning,
   * se validateEquationConfig) i 'word'-läge — en textuppgift om ett
   * negativt antal kulor blir obegriplig. */
  allowNegative: boolean;
  /**
   * Division: lägg till uppgifter där divisionen inte går jämnt upp (en
   * rest 0 <= r < divisor, samma idé som OperationConfig.allowRemainder),
   * formulerade som en textuppgift ("dela X jämnt i påsar med Y i varje,
   * hur många blir över?") eftersom en rest inte går att visa symboliskt
   * som "x ÷ b = resultat". Påverkar bara de uppgifter där divisionen
   * råkar få en rest > 0 — går den jämnt upp blir det en vanlig div:a-
   * uppgift som innan. Se createProblem i core/equations.ts.
   */
  divisionRemainder: boolean;
  /** Symboler och/eller textuppgift, se EquationDirection. */
  directions: EquationDirection[];
  /** Textuppgifternas svårighetsgrad, se EquationWordDifficulty. */
  wordDifficulty: EquationWordDifficulty;
  /** Totalt antal uppgifter att generera. */
  count: number;
  /** Undvik dubbletter (samma räknesätt, tal och obekant plats) så länge poolen räcker till. */
  avoidDuplicates: boolean;
  /** Visas i sidfoten — separat seed, se motsvarande kommentar på ClockGeneratorConfig. */
  seed: number;
}

/** Storhetstyperna som kan räknas om mellan enheter. Se core/measurement.ts
 * för resp. enhetstabell (mm/cm/dm/m/km, g/hg/kg, ml/cl/dl/l, s/min/h). */
export type MeasurementQuantity = 'length' | 'mass' | 'volume' | 'time';

/**
 * En enhetsbytesuppgift, t.ex. "3,5 m = ____ cm". `fromUnit`/`toUnit` är
 * alltid GRANNAR i storhetens enhetstabell (t.ex. cm↔dm, inte mm↔km) — se
 * core/measurement.ts för varför. `answerText` är redan omräknat OCH
 * formaterat (kan ha ett "~"-prefix, se formatDecimal1) eftersom
 * omräkningen inte alltid går jämnt ut (framför allt tid, där kvoten mellan
 * enheter är 60 i stället för en tiopotens).
 */
export interface MeasurementProblem {
  quantity: MeasurementQuantity;
  fromValue: number;
  fromUnit: string;
  toUnit: string;
  answerText: string;
}

export interface MeasurementGeneratorConfig {
  quantities: MeasurementQuantity[];
  /**
   * Vilka enheter (symboler, t.ex. "cm") som får förekomma, per storhet —
   * filtrerar storhetens fulla enhetstabell (se MEASUREMENT_UNITS i
   * core/measurement.ts). Bara GRANNAR i den kvarvarande, filtrerade listan
   * paras ihop i en uppgift, precis som i den ofiltrerade tabellen — en
   * storhet med färre än två kvarvarande enheter kan inte bilda något par
   * och faller därför bort (i "blandat"-läge) eller tillbaka till alla
   * enheter (annars), se validateMeasurementConfig.
   */
  units: Record<MeasurementQuantity, string[]>;
  /** Talområde för det KÄNDA talet (fromValue) innan omräkning. */
  valueRange: Range;
  /** Totalt antal uppgifter att generera. */
  count: number;
  /** Undvik dubbletter (samma storhet, enheter och tal) så länge poolen räcker till. */
  avoidDuplicates: boolean;
  /** Visas i sidfoten — separat seed, se motsvarande kommentar på ClockGeneratorConfig. */
  seed: number;
}

export interface PatternGeneratorConfig {
  /** Talområde för följdens första term. */
  startRange: Range;
  /** Möjliga steg (skillnaden mellan varje term) — minst ett bör vara ikryssat, se
   * validatePatternConfig. */
  steps: number[];
  /** Om steget slumpmässigt kan bli negativt (nedåtgående följd) utöver de
   * positiva talen i `steps`. */
  allowDescending: boolean;
  /** Antal termer per talföljd (minst 4: två synliga ankartermer + minst en
   * dold + minst en till). */
  termCount: number;
  /** Antal dolda termer (minst 1, som mest termCount - 2). */
  hiddenCount: number;
  /** Totalt antal uppgifter att generera. */
  count: number;
  /** Undvik dubbletter (samma start, steg och dolda index) så länge poolen räcker till. */
  avoidDuplicates: boolean;
  /** Visas i sidfoten — separat seed, se motsvarande kommentar på ClockGeneratorConfig. */
  seed: number;
}

/** Räknesätt som kan förekomma i Decimaltal-bladet — bara multiplikation och
 * division (att multiplicera/dividera med ett "snyggt" decimaltal, t.ex.
 * 0,25 eller 0,1) är det som faktiskt efterfrågas för åk 5-6. Addition/
 * subtraktion med decimaltal hör hemma i Räknesätt (vanliga OperationConfig)
 * i stället, om det någonsin byggs. */
export type DecimalOperation = 'mul' | 'div';

/**
 * En decimaltalsuppgift, t.ex. "8 × 0,25 = 2" (multiplikation), eller —
 * konstruerad så att svaret ALLTID blir ett rent heltal, se
 * core/decimals.ts — "1,75 ÷ 0,25 = 7" (division). `b` är alltid den
 * ikryssade decimalfaktorn; `a` är ett heltal vid multiplikation, men kan
 * själv bli ett decimaltal vid division (täljaren räknas fram som
 * svaret × faktorn) — det är fortfarande `b`, inte svaret, som är den
 * "överraskande" decimalen.
 */
export interface DecimalProblem {
  op: DecimalOperation;
  a: number;
  b: number;
  answer: number;
}

export interface DecimalGeneratorConfig {
  /** Vilka räknesätt som får förekomma — minst ett bör vara ikryssat, se
   * validateDecimalConfig. */
  operations: Record<DecimalOperation, boolean>;
  /** Vilka decimalfaktorer (värden ur DECIMAL_FACTORS i core/decimals.ts,
   * t.ex. 0.25) som får förekomma — minst en bör vara ikryssad. */
  factors: number[];
  /** Talområde för det hela talet (multiplikationens ena faktor, divisionens
   * svar/kvot) — klampas till positiva heltal (minst 1), se
   * validateDecimalConfig. */
  wholeRange: Range;
  /** Om AV (standard) tvingas multiplikationens hela tal till en multipel som
   * gör svaret till ett rent heltal (t.ex. aldrig "7 × 0,25 = 1,75"), se
   * core/decimals.ts. Divisionens svar är redan alltid ett heltal oavsett
   * denna inställning. Saknas fältet i en gammal sparad/delad länk tolkas
   * det som PÅ, så gamla länkar ger exakt samma blad som förut, se
   * state/urlState.ts och state/storage.ts. */
  allowDecimalAnswers: boolean;
  /** Totalt antal uppgifter att generera. */
  count: number;
  /** Undvik dubbletter (samma räknesätt, tal och faktor) så länge poolen räcker till. */
  avoidDuplicates: boolean;
  /** Visas i sidfoten — separat seed, se motsvarande kommentar på ClockGeneratorConfig. */
  seed: number;
}

/**
 * Vilken figur en tallinje/hundraruta-uppgift ritas med, se core/numberline.ts
 * och pdf/numberLineFigure.ts. 'line' — en tallinje från 0 till lineMax med
 * starttalet (a) markerat; eleven räknar och skriver svaret. 'chart' — en
 * hundraruta (talen 1–100) med starttalet inringat; eleven kan använda rutan
 * som stöd för att hitta svaret. Flera kan väljas samtidigt och blandas på
 * bladet, se NumberLineGeneratorConfig.figures.
 */
export type NumberLineFigure = 'line' | 'chart';

/**
 * En tiotalsövergångsuppgift med en tallinje eller hundraruta som stöd.
 * Till skillnad från OperationConfig.avoidTenCrossing (som UNDVIKER
 * tiotalsövergång) slumpas a och b här alltid om tills uppgiften KRÄVER en
 * övergång — se crossesTen i core/numberline.ts — eftersom hela poängen med
 * bladet är att träna just det.
 */
export interface NumberLineProblem {
  figure: NumberLineFigure;
  op: 'add' | 'sub';
  a: number;
  b: number;
  answer: number;
  /** Bara satt för figure 'line' — tallinjens längd (0 till lineMax, eller
   * -lineMax till lineMax när allowNegative är satt); figure 'chart' täcker
   * alltid talen 1–100, se CHART_MAX i core/numberline.ts. */
  lineMax?: number;
  /** Bara satt för figure 'line'. 0 som vanligt, eller -lineMax när
   * allowNegative är satt — se NumberLineGeneratorConfig.allowNegative. */
  lineMin?: number;
}

export interface NumberLineGeneratorConfig {
  /** Vilka figurer som blandas på bladet — minst en bör vara ikryssad, se
   * validateNumberLineConfig. */
  figures: NumberLineFigure[];
  /** Vilka räknesätt som får förekomma — minst ett bör vara ikryssat, se
   * validateNumberLineConfig. */
  operations: { add: boolean; sub: boolean };
  /** Tallinjens längd (bara figure 'line') — 20 eller 30, se
   * LINE_MAX_OPTIONS i core/numberline.ts. */
  lineMax: number;
  /** Låt subtraktionen gå under noll (tallinjen sträcker sig då -lineMax
   * till lineMax i stället för 0 till lineMax) — för äldre elever som övat
   * på negativa tal. Gäller bara figure 'line'; hundrutan kan inte visa
   * negativa tal och filtreras bort av validateNumberLineConfig om den är
   * ikryssad samtidigt, se core/validate.ts. */
  allowNegative?: boolean;
  /** Talområde för starttalet (operand a). Klampas vid generering så att det
   * alltid finns plats kvar till b inom figurens längd, se core/numberline.ts. */
  operandRange: Range;
  /** Totalt antal uppgifter att generera. */
  count: number;
  /** Undvik dubbletter (samma figur, räknesätt och tal) så länge poolen räcker till. */
  avoidDuplicates: boolean;
  /** Visas i sidfoten — separat seed, se motsvarande kommentar på ClockGeneratorConfig. */
  seed: number;
}

/**
 * Hur en koordinatuppgift presenteras, se core/coordinates.ts och
 * pdf/coordinateFigure.ts. 'read' — rutnätet visar den utsatta punkten,
 * eleven läser av och skriver koordinaterna. 'plot' — koordinaterna ges som
 * text, rutnätet är tomt och eleven sätter ut punkten själv (facit visar
 * punkten utsatt) — samma "läs av"/"rita"-uppdelning som ClockDirection
 * read/draw.
 */
export type CoordinateDirection = 'read' | 'plot';

/**
 * Vilken del av koordinatsystemet som visas. 'first' — bara positiva tal (0
 * till gridMax i båda led), för de yngre årskurserna. 'four' — alla fyra
 * kvadranterna (−gridMax till gridMax), för äldre elever som även övat på
 * negativa tal.
 */
export type CoordinateQuadrants = 'first' | 'four';

/**
 * En koordinatuppgift: en punkt (x, y) märkt med en bokstav (A, B, C, ...),
 * se POINT_LABELS i core/coordinates.ts. x/y ligger alltid inom det intervall
 * som quadrants/gridMax ger, se pointRange.
 */
export interface CoordinateProblem {
  direction: CoordinateDirection;
  x: number;
  y: number;
  label: string;
}

export interface CoordinateGeneratorConfig {
  /** Uppgiftstyper som blandas på bladet — minst en, se validateCoordinateConfig. */
  directions: CoordinateDirection[];
  quadrants: CoordinateQuadrants;
  /** Rutnätets utsträckning från 0 (eller från origo i båda riktningar för
   * 'four'), se GRID_MAX_OPTIONS i core/coordinates.ts. */
  gridMax: number;
  /** Totalt antal uppgifter att generera. */
  count: number;
  /** Undvik dubbletter (samma punkt) så länge poolen räcker till. */
  avoidDuplicates: boolean;
  /** Visas i sidfoten — separat seed, se motsvarande kommentar på ClockGeneratorConfig. */
  seed: number;
}

/**
 * Hur en statistikuppgift presenteras, se core/statistics.ts. 'mean'/'median'/
 * 'mode' — en lista med tal (utan tabell/diagram) där eleven räknar ut
 * medelvärdet/medianen/typvärdet, se StatisticsListProblem. 'table'/'diagram'
 * — samma underliggande kategori-/antalsdata, men ritad som en tabell
 * respektive ett stapeldiagram (se pdf/statisticsFigure.ts), med en fråga om
 * datan (StatisticsTableQuestion), se StatisticsTableProblem.
 */
export type StatisticsDirection = 'mean' | 'median' | 'mode' | 'table' | 'diagram';

/**
 * Vilken fråga som ställs om en tabell/ett diagram. 'total' — summan av alla
 * kategorier. 'difference' — skillnaden mellan två (namngivna) kategorier.
 * 'most'/'least' — vilken kategori som har flest/färst. 'mean' — medelvärdet
 * av kategoriernas antal.
 */
export type StatisticsTableQuestion = 'total' | 'difference' | 'most' | 'least' | 'mean';

/**
 * En lägesmåttsuppgift: `context` är en kort svensk inledning (t.ex. "Fem
 * elever sprang 60 meter. Deras tider i sekunder var:"), `values` listan med
 * tal som skrivs ut direkt efter, och `questionText` frågan som följer (t.ex.
 * "Vad är medelvärdet?"). `answer` är redan formaterad text (kan ha ett
 * "~"-prefix för medelvärde/median som inte går jämnt ut, se
 * core/numberFormat.ts).
 */
export interface StatisticsListProblem {
  direction: 'mean' | 'median' | 'mode';
  context: string;
  values: number[];
  questionText: string;
  answer: string;
}

/**
 * En tabell-/diagramuppgift: `subject` är en kort rubrik på datan (t.ex.
 * "Antal sålda glassar en vecka"), `categories`/`counts` kategorinamnen och
 * deras antal i samma ordning. `question` styr vilken fråga som ställs
 * (StatisticsTableQuestion), `questionText` den färdigformulerade frågan.
 */
export interface StatisticsTableProblem {
  direction: 'table' | 'diagram';
  subject: string;
  categories: string[];
  counts: number[];
  question: StatisticsTableQuestion;
  questionText: string;
  answer: string;
}

export type StatisticsProblem = StatisticsListProblem | StatisticsTableProblem;

export interface StatisticsGeneratorConfig {
  /** Uppgiftstyper som blandas på bladet — minst en, se validateStatisticsConfig. */
  directions: StatisticsDirection[];
  /** Talområde för kategoriernas/listans antal/värden. */
  valueRange: Range;
  /** Totalt antal uppgifter att generera. */
  count: number;
  /** Undvik dubbletter så länge poolen räcker till. */
  avoidDuplicates: boolean;
  /** Visas i sidfoten — separat seed, se motsvarande kommentar på ClockGeneratorConfig. */
  seed: number;
}

/**
 * Hur en sannolikhetsuppgift presenteras, se core/probability.ts. 'dice' —
 * en vanlig tärning (1–6); eleven räknar ut sannolikheten för en händelse
 * (en viss siffra, jämnt/udda tal, eller "större än X"). 'bag' — en påse
 * (eller burk/låda) med föremål i olika färger; eleven räknar ut
 * sannolikheten att dra en viss färg, ibland frågan om att INTE dra den.
 * 'spinner' — ett lyckohjul delat i olika stora, färgade fält (se
 * pdf/probabilityFigure.ts) — samma underliggande idé som 'bag', men med
 * fält i stället för föremål, och med en figur att läsa av.
 * 'combinatorics' — enkel kombinatorik: hur många olika kombinationer går
 * att göra av två oberoende val (t.ex. tröja och byxor).
 */
export type ProbabilityDirection = 'dice' | 'bag' | 'spinner' | 'combinatorics';

/**
 * En sannolikhetsuppgift utan figur — 'dice'/'bag'/'combinatorics'. Till
 * skillnad från StatisticsListProblem är hela frågan (inklusive ev.
 * inledande beskrivning av påsen/tärningen) redan sammanfogad i
 * `questionText` vid genereringen, eftersom ingenting behöver skrivas ut
 * separat ovanför (ingen lista med tal, ingen figur) — se
 * createBagProblem/createDiceProblem/createCombinatoricsProblem i
 * core/probability.ts.
 */
export interface ProbabilityTextProblem {
  direction: 'dice' | 'bag' | 'combinatorics';
  questionText: string;
  /** Redan formaterat svar — ett förkortat bråk ("3/8") för dice/bag, ett
   * heltal (som sträng) för combinatorics. */
  answer: string;
}

/** Ett fält i lyckohjulet. `name` är färgens pluralform (t.ex. "röda"), bara
 * använd för figurens etikett — se pdf/probabilityFigure.ts. `count` är
 * fältets "vikt": vinkeln blir 360 × count / (summan av alla vikter). */
export interface ProbabilitySpinnerSector {
  name: string;
  count: number;
}

/**
 * En sannolikhetsuppgift MED figur — lyckohjulet. `targetIndex` pekar ut
 * vilket fält i `sectors` frågan gäller (och som ska färgläggas i figuren),
 * se isProbabilitySpinnerProblem i core/probability.ts.
 */
export interface ProbabilitySpinnerProblem {
  direction: 'spinner';
  sectors: ProbabilitySpinnerSector[];
  targetIndex: number;
  questionText: string;
  answer: string;
}

export type ProbabilityProblem = ProbabilityTextProblem | ProbabilitySpinnerProblem;

export interface ProbabilityGeneratorConfig {
  /** Uppgiftstyper som blandas på bladet — minst en, se validateProbabilityConfig. */
  directions: ProbabilityDirection[];
  /** Talområde för påsens/burkens antal föremål samt kombinatorikens
   * antal val per kategori. Tärningen (dice) är alltid 1–6 och lyckohjulets
   * fältvikter är alltid små (1–4), oavsett detta fält — se core/probability.ts. */
  valueRange: Range;
  /** Totalt antal uppgifter att generera. */
  count: number;
  /** Undvik dubbletter så länge poolen räcker till. */
  avoidDuplicates: boolean;
  /** Visas i sidfoten — separat seed, se motsvarande kommentar på ClockGeneratorConfig. */
  seed: number;
}

/**
 * Vilken form grafuppgiften har, se core/graphs.ts. 'single' — en enda rät
 * linje (t.ex. pris per kg, eller sträcka vid konstant hastighet), läses av i
 * en riktning (given x, eller omvänt given y) eller med ett extra uträknat
 * steg (se GraphsDirection 'rate'). 'compare' — två linjer i samma diagram
 * (t.ex. två cyklister, eller två taxibolags prismodeller) som jämförs vid
 * ett givet x-värde. 'pause' — en enda linje med ett plant mittparti (en
 * paus i resan/fyllningen/sparandet), där frågan är hur länge det planade
 * partiet varar.
 */
export type GraphsKind = 'single' | 'compare' | 'pause';

/**
 * Hur en 'single'-grafuppgift läses av, se core/graphs.ts. 'forward' — givet
 * x, läs av y. 'inverse' — givet y, läs av x. 'rate' — läs av ETT
 * (x, y)-par OCH (0, startvärdet) och räkna ut förändringstakten per
 * x-enhet (t.ex. kr per kg) — ett extra uträkningssteg utöver den direkta
 * avläsningen, se GraphsGeneratorConfig.directions.
 */
export type GraphsDirection = 'forward' | 'inverse' | 'rate';

export interface GraphsPoint {
  x: number;
  y: number;
}

/**
 * En rät linje (eller, för 'pause', en styckvis rät linje med ett plant
 * mittparti) ritad som en följd av punkter — se drawGraphsFigure i
 * pdf/graphsFigure.ts, som bara drar raka streck mellan på varandra följande
 * punkter. `label` är bara satt för 'compare'-uppgifter (linjens namn, t.ex.
 * en cyklists namn eller ett taxibolags namn), skrivet ut bredvid linjens
 * slutpunkt.
 */
export interface GraphsLine {
  label?: string;
  points: GraphsPoint[];
}

/**
 * En grafuppgift: ett rutnät (0 till xMax, 0 till yMax) med en eller två
 * linjer, se GraphsKind. Alla punkter som eleven behöver läsa av
 * (highlightPoints) ligger ALLTID exakt på en rutnätslinje — se
 * core/graphs.ts, som bygger start/lutning som heltalsmultiplar av yStep så
 * att varje heltal x ger ett y som landar jämnt på rutnätet.
 */
export interface GraphsProblem {
  kind: GraphsKind;
  xLabel: string;
  yLabel: string;
  xMax: number;
  yMax: number;
  /** Avståndet mellan y-axelns hjälplinjer — se kommentaren ovan. x-axelns
   * hjälplinjer ligger alltid var sin heltalsenhet (0, 1, 2, ...). */
  yStep: number;
  lines: GraphsLine[];
  questionText: string;
  /** Redan formaterad svarstext, inklusive enhet (t.ex. "15 kr" eller "3
   * timmar"), eller (för 'compare') linjens `label`. */
  answer: string;
  /** Punkterna eleven behöver läsa av för att svara — ritas ut (en liten
   * cirkel) bara i facit, se drawGraphsFigure. `lineIndex` pekar in i
   * `lines`. */
  highlightPoints: Array<{ lineIndex: number; x: number; y: number }>;
}

export interface GraphsGeneratorConfig {
  /** Vilka grafformer som blandas på bladet — minst en, se validateGraphsConfig. */
  kinds: GraphsKind[];
  /** Hur 'single'-uppgifter läses av — minst en, se validateGraphsConfig.
   * Utan betydelse för 'compare'/'pause', som alltid har sin egen fråga. */
  directions: GraphsDirection[];
  /** Totalt antal uppgifter att generera. */
  count: number;
  /** Undvik dubbletter (samma fråga och svar) så länge poolen räcker till. */
  avoidDuplicates: boolean;
  /** Visas i sidfoten — separat seed, se motsvarande kommentar på ClockGeneratorConfig. */
  seed: number;
}
