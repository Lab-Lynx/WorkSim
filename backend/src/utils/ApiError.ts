export const API_ERROR_CODES = {
  EMAIL_NOT_VERIFIED: 'EMAIL_NOT_VERIFIED',
  ACCOUNT_DISABLED: 'ACCOUNT_DISABLED',
  ADMIN_ONLY: 'ADMIN_ONLY',
  INTENT_EXPIRED: 'INTENT_EXPIRED',
  INTENT_NOT_OPEN: 'INTENT_NOT_OPEN',
  REFERENCE_ALREADY_USED: 'REFERENCE_ALREADY_USED',
  NOT_ELIGIBLE: 'NOT_ELIGIBLE',
  ALREADY_CERTIFIED: 'ALREADY_CERTIFIED',
  ALREADY_DECIDED: 'ALREADY_DECIDED',
  INVALID_REFERENCE_FORMAT: 'INVALID_REFERENCE_FORMAT',
  TOO_MANY_ATTEMPTS: 'TOO_MANY_ATTEMPTS',
  PROVIDER_DISABLED: 'PROVIDER_DISABLED',
  ALREADY_EXISTS: 'ALREADY_EXISTS',
} as const;

export type ApiErrorCode = (typeof API_ERROR_CODES)[keyof typeof API_ERROR_CODES] | (string & {});

class ApiError extends Error {
  statusCode: number;
  success: boolean;
  errors: string[];
  code?: string;

  constructor(
    statusCode: number,
    message: string,
    errorsOrCode: string[] | string = [],
    code?: string,
  ) {
    super(message);
    this.statusCode = statusCode;
    this.success = false;

    if (typeof errorsOrCode === 'string') {
      this.errors = [];
      this.code = errorsOrCode;
    } else {
      this.errors = errorsOrCode;
      this.code = code;
    }

    Error.captureStackTrace(this, this.constructor);
  }
}

export { ApiError };
export default ApiError;
