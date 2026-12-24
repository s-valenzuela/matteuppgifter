import type { SheetType } from '../types';
import { GRADE_LABELS, type Grade, type Preset } from './presets';
import { SHEET_TYPE_LABELS } from './state';

export interface GalleryFilter {
  grade: Grade | 'all';
  sheetType: SheetType | 'all';
  /** 'all' visar alla blad. Ett årtal visar bara blad taggade för just det
   * årets nationella prov (se Preset.nationalTest) — INTE "nationella
   * provet" som en klump, eftersom olika år tränar olika färdigheter. */
  nationalTestYear: number | 'all';
}

export interface GalleryEntry {
  preset: Preset;
  sheetType: SheetType;
}

export function toGalleryEntries(presets: readonly Preset[]): GalleryEntry[] {
  return presets.map((preset) => ({ preset, sheetType: preset.build().sheetType }));
}

export function filterEntries(
  entries: readonly GalleryEntry[],
  filter: GalleryFilter,
): GalleryEntry[] {
  return entries.filter(
    (entry) =>
      (filter.grade === 'all' || entry.preset.grades.includes(filter.grade)) &&
      (filter.sheetType === 'all' || entry.sheetType === filter.sheetType) &&
      (filter.nationalTestYear === 'all' ||
        (entry.preset.nationalTest?.some((t) => t.year === filter.nationalTestYear) ?? false)),
  );
}

export interface GalleryCallbacks {
  onSelect(preset: Preset): void;
  onCustom(): void;
}

/** Startsidan: färdiga blad att välja bland, filtrerade på årskurs och område. */
export function mountGallery(
  container: HTMLElement,
  presets: readonly Preset[],
  callbacks: GalleryCallbacks,
): void {
  const entries = toGalleryEntries(presets);
  const filter: GalleryFilter = { grade: 'all', sheetType: 'all', nationalTestYear: 'all' };
  const sheetTypesInUse = (Object.keys(SHEET_TYPE_LABELS) as SheetType[]).filter((type) =>
    entries.some((entry) => entry.sheetType === type),
  );
  const nationalTestYearsInUse = Array.from(
    new Set(entries.flatMap((entry) => entry.preset.nationalTest?.map((t) => t.year) ?? [])),
  ).sort((a, b) => a - b);

  container.innerHTML = `
    <div class="gallery-intro">
      <h1 id="gallery-heading">Välj ett färdigt övningsblad</h1>
      <p>Klicka på ett blad för att se det, ändra nivån och skriva ut. Talen blir nya varje gång.</p>
    </div>
    <div class="gallery-filters">
      <div class="chip-group" role="group" aria-labelledby="grade-filter-label">
        <span class="chip-group-label" id="grade-filter-label">Årskurs</span>
        <div class="chip-row" id="grade-filter"></div>
      </div>
      <div class="chip-group" role="group" aria-labelledby="area-filter-label">
        <span class="chip-group-label" id="area-filter-label">Område</span>
        <div class="chip-row" id="area-filter"></div>
      </div>
      <div class="chip-group" role="group" aria-labelledby="np-filter-label">
        <span class="chip-group-label" id="np-filter-label">Nationella provet</span>
        <div class="chip-row" id="np-filter"></div>
      </div>
    </div>
    <ul class="gallery-grid" id="gallery-grid" aria-labelledby="gallery-heading"></ul>
  `;

  const gradeRow = container.querySelector<HTMLDivElement>('#grade-filter')!;
  const areaRow = container.querySelector<HTMLDivElement>('#area-filter')!;
  const npRow = container.querySelector<HTMLDivElement>('#np-filter')!;
  const grid = container.querySelector<HTMLUListElement>('#gallery-grid')!;

  const gradeOptions: [Grade | 'all', string][] = [
    ['all', 'Alla'],
    ...(Object.entries(GRADE_LABELS) as [Grade, string][]),
  ];
  const areaOptions: [SheetType | 'all', string][] = [
    ['all', 'Alla'],
    ...sheetTypesInUse.map((type): [SheetType, string] => [type, shortLabel(type)]),
  ];
  const npOptions: [string, string][] = [
    ['all', 'Alla'],
    ...nationalTestYearsInUse.map((year): [string, string] => [String(year), `NP ${year}`]),
  ];

  function renderChips<T extends string>(
    row: HTMLElement,
    options: [T, string][],
    current: () => T,
    set: (value: T) => void,
  ): void {
    row.replaceChildren(
      ...options.map(([value, label]) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'chip';
        chip.textContent = label;
        chip.setAttribute('aria-pressed', String(current() === value));
        chip.addEventListener('click', () => {
          set(value);
          render();
        });
        return chip;
      }),
    );
  }

  function render(): void {
    renderChips(
      gradeRow,
      gradeOptions,
      () => filter.grade,
      (value) => (filter.grade = value),
    );
    renderChips(
      areaRow,
      areaOptions,
      () => filter.sheetType,
      (value) => (filter.sheetType = value),
    );
    renderChips(
      npRow,
      npOptions,
      () => (filter.nationalTestYear === 'all' ? 'all' : String(filter.nationalTestYear)),
      (value) => (filter.nationalTestYear = value === 'all' ? 'all' : Number(value)),
    );

    const customItem = document.createElement('li');
    const customButton = document.createElement('button');
    customButton.type = 'button';
    customButton.className = 'gallery-card gallery-card-custom';
    customButton.innerHTML = `
      <span class="gallery-card-plus" aria-hidden="true">+</span>
      <span class="gallery-card-title">Bygg ett eget blad</span>
      <span class="gallery-card-meta">Välj område, nivå och antal själv</span>
    `;
    customButton.addEventListener('click', () => callbacks.onCustom());
    customItem.append(customButton);

    const cards = filterEntries(entries, filter).map(({ preset }) => {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'gallery-card';

      const thumb = document.createElement('span');
      thumb.className = 'gallery-thumb';
      thumb.setAttribute('aria-hidden', 'true');
      const paper = document.createElement('span');
      paper.className = 'gallery-paper';
      const paperTitle = document.createElement('span');
      paperTitle.className = 'gallery-paper-title';
      paperTitle.textContent = preset.label;
      paper.append(paperTitle);
      for (const line of preset.sample) {
        const row = document.createElement('span');
        row.className = 'gallery-paper-line';
        row.textContent = line;
        paper.append(row);
      }
      thumb.append(paper);

      const title = document.createElement('span');
      title.className = 'gallery-card-title';
      title.textContent = preset.label;
      const meta = document.createElement('span');
      meta.className = 'gallery-card-meta';
      meta.textContent = `Åk ${preset.grades.map((g) => GRADE_LABELS[g]).join(', ')} · ${preset.description}`;

      button.append(thumb, title, meta);

      if (preset.nationalTest && preset.nationalTest.length > 0) {
        const npPillRow = document.createElement('span');
        npPillRow.className = 'gallery-card-np';
        for (const { year, note } of preset.nationalTest) {
          const pill = document.createElement('span');
          pill.className = 'gallery-card-np-pill';
          pill.textContent = `NP ${year}`;
          pill.title = note;
          npPillRow.append(pill);
        }
        button.append(npPillRow);
      }

      button.addEventListener('click', () => callbacks.onSelect(preset));
      item.append(button);
      return item;
    });

    grid.replaceChildren(customItem, ...cards);
  }

  render();
}

function shortLabel(type: SheetType): string {
  return type === 'arithmetic' ? 'Räkna' : SHEET_TYPE_LABELS[type];
}
