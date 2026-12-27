import { describe, expect, it } from 'vitest';
import { buildExamPdf } from '../src/pdf/examRender';
import type { ExamGrade } from '../src/core/examConfig';

describe('buildExamPdf', () => {
  const grades: ExamGrade[] = ['3', '6'];

  for (const grade of grades) {
    it(`bygger en giltig PDF för åk ${grade}`, async () => {
      const bytes = await buildExamPdf(grade);
      expect(bytes.length).toBeGreaterThan(0);
      const header = new TextDecoder().decode(bytes.slice(0, 5));
      expect(header).toBe('%PDF-');
    });
  }
});
