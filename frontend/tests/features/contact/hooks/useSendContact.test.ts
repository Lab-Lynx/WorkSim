import { act } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useSendContact } from '@/features/contact/hooks/useSendContact';
import { ApiError } from '@/lib/api/errors';
import { ok, setupHook } from '../../../helpers/hooks';

const input = {
  firstName: 'Abeba',
  lastName: 'Tesfaye',
  email: 'abeba@example.com',
  topic: 'bug' as const,
  message: 'The page is empty.',
};

describe('useSendContact (EP-65)', () => {
  afterEach(() => vi.restoreAllMocks());

  it('sends the message without a login', async () => {
    const { api, render } = setupHook(useSendContact);
    api.mockResolvedValue(ok({ received: true }, 201));
    const { result } = render();
    await act(() => result.current.mutateAsync(input));
    expect(api).toHaveBeenCalledWith('POST', '/public/contact', {
      body: input,
      skipAuthRefresh: true,
    });
  });

  it('does not send again after an error', async () => {
    const { api, render } = setupHook(useSendContact);
    api.mockRejectedValue(new ApiError(500, 'x', 'api'));
    const { result } = render();
    await act(() => result.current.mutateAsync(input).catch(() => undefined));
    expect(api).toHaveBeenCalledOnce();
  });
});
