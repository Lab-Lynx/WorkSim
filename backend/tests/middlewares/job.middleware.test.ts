import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Request, Response, NextFunction } from 'express';
import ApiError from '../../src/utils/ApiError.js';
import { HTTP_STATUS } from '../../src/constants/index.js';
import { requireJobSecret } from '../../src/middlewares/job.middleware.js';

let mockJobSecret: string | undefined = 'valid-job-secret-token-1234';

vi.mock('../../src/config/env.js', () => ({
  env: {
    get JOB_SECRET() {
      return mockJobSecret;
    },
  },
}));

describe('job.middleware — requireJobSecret (Doc 14 §14.6, TC-65)', () => {
  let req: Partial<Request>;
  let res: Partial<Response>;
  let next: NextFunction;

  beforeEach(() => {
    mockJobSecret = 'valid-job-secret-token-1234';
    req = {
      headers: {},
    };
    res = {};
    next = vi.fn();
  });

  it('rejects with 401 when x-job-secret header is missing', () => {
    req.headers = {};

    requireJobSecret(req as Request, res as Response, next);

    expect(next).toHaveBeenCalledTimes(1);
    const error = vi.mocked(next).mock.calls[0][0] as ApiError;
    expect(error).toBeInstanceOf(ApiError);
    expect(error.statusCode).toBe(HTTP_STATUS.UNAUTHORIZED);
  });

  it('rejects with 401 when x-job-secret header is incorrect', () => {
    req.headers = {
      'x-job-secret': 'wrong-secret',
    };

    requireJobSecret(req as Request, res as Response, next);

    expect(next).toHaveBeenCalledTimes(1);
    const error = vi.mocked(next).mock.calls[0][0] as ApiError;
    expect(error).toBeInstanceOf(ApiError);
    expect(error.statusCode).toBe(HTTP_STATUS.UNAUTHORIZED);
  });

  it('rejects with 401 when x-job-secret header is empty string', () => {
    req.headers = {
      'x-job-secret': '',
    };

    requireJobSecret(req as Request, res as Response, next);

    expect(next).toHaveBeenCalledTimes(1);
    const error = vi.mocked(next).mock.calls[0][0] as ApiError;
    expect(error).toBeInstanceOf(ApiError);
    expect(error.statusCode).toBe(HTTP_STATUS.UNAUTHORIZED);
  });

  it('rejects with 401 when JOB_SECRET env is unset or empty', () => {
    mockJobSecret = undefined;
    req.headers = {
      'x-job-secret': 'valid-job-secret-token-1234',
    };

    requireJobSecret(req as Request, res as Response, next);

    expect(next).toHaveBeenCalledTimes(1);
    const error = vi.mocked(next).mock.calls[0][0] as ApiError;
    expect(error).toBeInstanceOf(ApiError);
    expect(error.statusCode).toBe(HTTP_STATUS.UNAUTHORIZED);
  });

  it('passes when x-job-secret matches JOB_SECRET (no session auth required)', () => {
    req.headers = {
      'x-job-secret': 'valid-job-secret-token-1234',
    };

    requireJobSecret(req as Request, res as Response, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(vi.mocked(next).mock.calls[0][0]).toBeUndefined();
  });
});
