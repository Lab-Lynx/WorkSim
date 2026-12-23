import { env } from '../../config/env.js';
import { HTTP_STATUS } from '../../constants/index.js';
import ApiError, { API_ERROR_CODES } from '../../utils/ApiError.js';
import * as chapa from '../chapa.js';
import type { InitializePaymentInput, InitializePaymentResult } from '../chapa.js';

/** A provider with a hosted payment page. Chapa is the only one (FR-73, A-101). */
export interface CheckoutProvider {
  initializePayment(input: InitializePaymentInput): Promise<InitializePaymentResult>;
  verifyTransaction(txRef: string): Promise<{ status: string; amount?: string; currency?: string }>;
}

export const isCheckoutEnabled = (): boolean => env.PAYMENT_CHAPA_ENABLED;

/** Throws 404 PROVIDER_DISABLED while PAYMENT_CHAPA_ENABLED is false. */
export const assertCheckoutEnabled = (): void => {
  if (!isCheckoutEnabled()) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      'This payment method is not available',
      API_ERROR_CODES.PROVIDER_DISABLED,
    );
  }
};

/** The only way services should reach Chapa. */
export const getCheckoutProvider = (): CheckoutProvider => {
  assertCheckoutEnabled();
  return chapa;
};
