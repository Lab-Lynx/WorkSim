export const ROUTES = {
  HOME: '/',
  LOGIN: '/login',
  REGISTER: '/register',
  DASHBOARD: '/dashboard',
  BILLING: '/billing',
  BILLING_RETURN: '/billing/return',
  PAYMENT_RETURN_ALIAS: '/payment/return',
  GITHUB: '/github',
  PROFILE: '/profile',
  SETTINGS: '/settings',
  SUBMISSIONS: '/submissions',
  TICKET: '/tickets/:ticketId',
  FORGOT_PASSWORD: '/forgot-password',
  RESET_PASSWORD: '/reset-password',
  VERIFY_EMAIL: '/verify-email',
  TERMS: '/terms',
  PRIVACY: '/privacy',
  CONTACT: '/contact',
  HOW_IT_WORKS: '/how-it-works',
  PRICING: '/pricing',
  CERTIFICATE: '/certificate',
  VERIFY_CERTIFICATE: '/verify/:publicId',
  ADMIN: '/admin',
  ADMIN_PAYMENTS: '/admin/payments',
  ADMIN_PAYMENT: '/admin/payments/:paymentId',
  ADMIN_USERS: '/admin/users',
  ADMIN_USER: '/admin/users/:userId',
  ADMIN_AUDIT: '/admin/audit',
  ADMIN_FEEDBACK: '/admin/feedback',
} as const;

export const QUERY_KEYS = {
  USERS: 'users',
  PRODUCTS: 'products',
} as const;

export const PLAN = {
  NAME: 'Practitioner',
  PRICE_LABEL: '450 ETB / month',
  PRICE_AMOUNT: '450 ETB',
} as const;

export const MAX_SUBMISSION_ATTEMPTS = 2;
