import { act, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useVerifyPayment } from '@/features/payments/hooks/useVerifyPayment';
import { ApiError } from '@/lib/api/errors';
import { queryKeys } from '@/lib/query-keys';
import { ok, setupHook } from '../../../helpers/hooks';

const input = { intentId: 'i1', reference: 'aB124335xYz' };
const refreshed = [
  queryKeys.currentIntent,
  queryKeys.payments,
  queryKeys.paymentInfo,
  queryKeys.subscription,
  queryKeys.me,
];

describe('useVerifyPayment', () => {
  afterEach(() => vi.restoreAllMocks());

  it('reports a payment that the server confirmed (200)', async () => {
    const { api, render, invalidatedKeys } = setupHook(() => useVerifyPayment());
    const payment = { id: 'p1', status: 'succeeded' };
    const subscription = { id: 's1', status: 'active' };
    api.mockResolvedValue(ok({ payment, subscription }));
    const { result } = render();

    const answer = await act(() => result.current.mutateAsync(input));

    expect(answer).toEqual({ state: 'succeeded', payment, subscription });
    expect(api).toHaveBeenCalledWith('POST', '/payments/intents/i1/verify', {
      body: { reference: 'aB124335xYz' },
      timeoutMs: 10_000,
    });
    expect(invalidatedKeys()).toEqual(refreshed);
  });

  it('reports a review (202) and never calls it a success', async () => {
    const { api, render, invalidatedKeys } = setupHook(() => useVerifyPayment());
    api.mockResolvedValue(ok({ payment: { id: 'p1', status: 'under_review' } }, 202));
    const { result } = render();

    const answer = await act(() => result.current.mutateAsync(input));

    expect(answer.state).toBe('under_review');
    expect(invalidatedKeys()).toEqual(refreshed);
  });

  it('keeps the request open after a 422, so the user can correct the reference', async () => {
    const { api, render, invalidatedKeys } = setupHook(() => useVerifyPayment());
    api.mockRejectedValue(new ApiError(422, 'The amount is too low', 'api'));
    const { result } = render();

    act(() => result.current.mutate(input));

    await waitFor(() => expect(result.current.error?.message).toBe('The amount is too low'));
    expect(invalidatedKeys()).toEqual([]);
    expect(api).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['a timeout', new ApiError(0, 'Request timed out', 'timeout')],
    ['an expired request', new ApiError(409, 'Expired', 'api', undefined, 'INTENT_EXPIRED')],
  ])('asks the server for the real state after %s', async (_name, error) => {
    const { api, render, invalidatedKeys } = setupHook(() => useVerifyPayment());
    api.mockRejectedValue(error);
    const { result } = render();

    act(() => result.current.mutate(input));

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(invalidatedKeys()).toEqual(refreshed);
  });
});
