import { describe, expect, it } from 'vitest';
import { approveNoteSchema, reasonSchema } from '@/schemas/admin.schemas';

describe('admin schemas', () => {
  it('needs a reason of 5 to 500 characters', () => {
    expect(reasonSchema.safeParse({ reason: '    abc    ' }).success).toBe(false);
    expect(reasonSchema.safeParse({ reason: 'a'.repeat(501) }).success).toBe(false);
    expect(reasonSchema.parse({ reason: ' No money arrived ' })).toEqual({
      reason: 'No money arrived',
    });
  });

  it('allows an approval without a note', () => {
    expect(approveNoteSchema.safeParse({}).success).toBe(true);
    expect(approveNoteSchema.safeParse({ note: 'a'.repeat(501) }).success).toBe(false);
  });
});
