import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import SocialIcon from '@/components/common/SocialIcon';

describe('SocialIcon', () => {
  it.each(['Discord', 'LinkedIn', 'X'] as const)('%s is a hidden drawing', (name) => {
    const { container } = render(<SocialIcon name={name} />);
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelector('path')).toHaveAttribute('d');
  });
});
