import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import CertificateCard from '@/features/certificates/components/CertificateCard';
import { certificate } from '../../../helpers/certificates';

describe('CertificateCard', () => {
  it('shows name, date, scores, tasks and the disclaimer', () => {
    render(<CertificateCard certificate={certificate} />);
    const card = screen.getByRole('article', { name: 'Certificate' });
    for (const text of [
      'Abeba Tesfaye',
      'completed 5 practice tasks',
      '20 Nov 2026',
      '78.50%',
      'loading states, forms',
      'React',
      'Settings page · Level 2',
      'not a professional qualification',
      'Valid',
    ]) {
      expect(card).toHaveTextContent(text);
    }
    expect(screen.getByText('Code quality').nextElementSibling).toHaveTextContent('70%');
    // Practice work, never "certified developer" (A-103).
    expect(card).not.toHaveTextContent(/certified|professional developer/i);
  });

  it('says when it was revoked', () => {
    render(
      <CertificateCard
        certificate={{ ...certificate, status: 'revoked', revokedAt: '2026-12-01T10:00:00.000Z' }}
      />
    );
    expect(screen.getByText('Revoked on 1 Dec 2026')).toBeInTheDocument();
    expect(screen.queryByText('Valid')).not.toBeInTheDocument();
  });
});
