import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import AiUsageCard from '@/features/admin/components/AiUsageCard';

const row = { calls: 1200, failures: 2, inputTokens: 182000, outputTokens: 900 };

describe('AiUsageCard', () => {
  it('shows each provider in its own row, the newest day first', () => {
    render(
      <AiUsageCard
        metric={{
          byProviderDay: [
            { date: '2026-11-19', provider: 'gemini', ...row },
            { date: '2026-11-20', provider: 'groq', ...row },
          ],
        }}
      />
    );
    const rows = screen.getAllByRole('row').map((item) => item.textContent);
    expect(rows.slice(1)).toEqual([
      '2026-11-20groq1,2002182,000900',
      '2026-11-19gemini1,2002182,000900',
    ]);
  });

  it('says when there were no calls', () => {
    render(<AiUsageCard metric={{ byProviderDay: [] }} />);
    expect(screen.getByText('No AI calls in these days.')).toBeInTheDocument();
  });
});
