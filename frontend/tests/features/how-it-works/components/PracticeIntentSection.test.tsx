import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PRACTICE_INTENT } from '@/content/how-it-works';
import PracticeIntentSection from '@/features/how-it-works/components/PracticeIntentSection';

describe('PracticeIntentSection', () => {
  it('shows the heading, six focus areas, and quick start guide', () => {
    render(<PracticeIntentSection />);

    expect(
      screen.getByRole('heading', { name: PRACTICE_INTENT.title })
    ).toBeInTheDocument();
    expect(screen.getByText(PRACTICE_INTENT.platformsLabel)).toBeInTheDocument();
    expect(screen.getByText(PRACTICE_INTENT.automationsLabel)).toBeInTheDocument();

    for (const area of [...PRACTICE_INTENT.platforms, ...PRACTICE_INTENT.automations]) {
      expect(screen.getByRole('heading', { name: area.title })).toBeInTheDocument();
      expect(screen.getByText(area.description)).toBeInTheDocument();
    }

    expect(screen.getByText('Quick Start Guide')).toBeInTheDocument();
    expect(screen.getByText('200 OK · 142ms')).toBeInTheDocument();
  });
});
