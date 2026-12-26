import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import CertificateShare from '@/features/certificates/components/CertificateShare';
import { certificate } from '../../../helpers/certificates';

describe('CertificateShare', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('copies the public link, prints, and opens LinkedIn in a new tab', () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    const print = vi.fn();
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    vi.stubGlobal('print', print);
    render(<CertificateShare certificate={certificate} />);

    fireEvent.click(screen.getByRole('button', { name: 'Copy link' }));
    expect(writeText).toHaveBeenCalledWith(certificate.url);
    fireEvent.click(screen.getByRole('button', { name: /print or save as pdf/i }));
    expect(print).toHaveBeenCalledOnce();

    const link = screen.getByRole('link', { name: /add to linkedin/i });
    expect(link).toHaveAttribute('target', '_blank');
    expect(new URL(link.getAttribute('href')!).searchParams.get('certUrl')).toBe(certificate.url);
  });
});
