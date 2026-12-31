import { z } from 'zod';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MAX_MESSAGE,
  PASSWORD_MIN_LENGTH,
  PASSWORD_MIN_MESSAGE,
} from '../constants/index.js';

// Shared by every flow that sets a password, so register, reset and change
// enforce the same minimum and cannot drift apart.
const passwordField = z
  .string({ message: PASSWORD_MIN_MESSAGE })
  .min(PASSWORD_MIN_LENGTH, PASSWORD_MIN_MESSAGE)
  .max(PASSWORD_MAX_LENGTH, PASSWORD_MAX_MESSAGE);

export const registerSchema = z.object({
  body: z.object({
    name: z
      .string({ message: 'Name must be at least 2 characters' })
      .trim()
      .min(2, 'Name must be at least 2 characters'),
    email: z
      .string({ message: 'Valid email is required' })
      .email('Invalid email address'),
    password: passwordField,
    acceptTerms: z
      .boolean({ message: 'You must accept the terms of service' })
      .refine((val) => val === true, { message: 'You must accept the terms of service' }),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z
      .string({ message: 'Valid email is required' })
      .email('Invalid email address'),
    password: z
      .string({ message: 'Password is required' })
      .min(1, 'Password is required'),
  }),
});

export const verifyEmailSchema = z.object({
  body: z.object({
    token: z
      .string({ message: 'Token is required' })
      .min(1, 'Token is required'),
  }),
});

export const emailOnlySchema = z.object({
  body: z.object({
    email: z
      .string({ message: 'Valid email is required' })
      .email('Invalid email address'),
  }),
});

export const resetPasswordSchema = z.object({
  body: z.object({
    token: z
      .string({ message: 'Token is required' })
      .min(1, 'Token is required'),
    newPassword: passwordField,
  }),
});

export const changePasswordSchema = z.object({
  body: z.object({
    currentPassword: z
      .string({ message: 'Current password is required' })
      .min(1, 'Current password is required'),
    newPassword: passwordField,
  }),
});

export type RegisterInput = z.infer<typeof registerSchema>['body'];
export type LoginInput = z.infer<typeof loginSchema>['body'];
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>['body'];
export type EmailOnlyInput = z.infer<typeof emailOnlySchema>['body'];
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>['body'];
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>['body'];
