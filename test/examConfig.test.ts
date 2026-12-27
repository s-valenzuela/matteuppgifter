import { describe, expect, it } from 'vitest';
import { EXAM_CONFIGS, type ExamGrade } from '../src/core/examConfig';
import { PRESETS } from '../src/ui/presets';

describe('EXAM_CONFIGS', () => {
  const grades: ExamGrade[] = ['3', '6'];

  for (const grade of grades) {
    describe(`åk ${grade}`, () => {
      const examConfig = EXAM_CONFIGS[grade];

      it('har minst en sektion', () => {
        expect(examConfig.sections.length).toBeGreaterThan(0);
      });

      it('refererar bara till presets som faktiskt finns', () => {
        for (const section of examConfig.sections) {
          expect(PRESETS.some((p) => p.id === section.presetId)).toBe(true);
        }
      });

      it('har ett positivt heltal som count i varje sektion', () => {
        for (const section of examConfig.sections) {
          expect(Number.isInteger(section.count)).toBe(true);
          expect(section.count).toBeGreaterThan(0);
        }
      });

      it('har en positiv rekommenderad tid i minuter i varje sektion', () => {
        for (const section of examConfig.sections) {
          expect(Number.isInteger(section.recommendedMinutes)).toBe(true);
          expect(section.recommendedMinutes).toBeGreaterThan(0);
        }
      });

      it('blandar fler än en bladtyp', () => {
        const sheetTypes = new Set(
          examConfig.sections.map(
            (section) => PRESETS.find((p) => p.id === section.presetId)!.build().sheetType,
          ),
        );
        expect(sheetTypes.size).toBeGreaterThan(1);
      });
    });
  }
});
