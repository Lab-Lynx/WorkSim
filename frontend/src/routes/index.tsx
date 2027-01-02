/* eslint-disable react-refresh/only-export-components */
import { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate, Outlet, useParams } from 'react-router-dom';
import { LoaderCircle } from 'lucide-react';
import RequireAuth from './RequireAuth';
import AdminRoute from './AdminRoute';
import PublicOnly from './PublicOnly';
import PublicRoute from './PublicRoute';
import TermsGate from '@/features/terms/components/TermsGate';
import RootRedirect from './RootRedirect';
import AdminLayout from '@/features/admin/components/AdminLayout';
import AppLayout from '@/components/layout/AppLayout';
import AuthLayout from '@/components/layout/AuthLayout';
import NotFoundPage from '@/pages/NotFoundPage';
import RouteErrorPage from '@/pages/RouteErrorPage';
import { ROUTES } from '@/constants';
import { useCurrentTicket } from '@/hooks/tickets/useCurrentTicket';
import GetTicketPanel from '@/components/ticket/GetTicketPanel';

const LandingPage = lazy(() => import('@/pages/public/LandingPage'));
const HowItWorksPage = lazy(() => import('@/pages/how-it-works/HowItWorksPage'));
const CommunicationGuidePage = lazy(() => import('@/pages/guides/CommunicationGuidePage'));
const legalPages = () => import('@/pages/legal/LegalPages');
const TermsPage = lazy(async () => ({ default: (await legalPages()).TermsPage }));
const PrivacyPage = lazy(async () => ({ default: (await legalPages()).PrivacyPage }));
const RefundsPage = lazy(async () => ({ default: (await legalPages()).RefundsPage }));
const ContactPage = lazy(() => import('@/pages/public/ContactPage'));
const PricingPage = lazy(() => import('@/pages/public/PricingPage'));
const LoginPage = lazy(() => import('@/pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('@/pages/auth/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('@/pages/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('@/pages/auth/ResetPasswordPage'));
const DashboardPage = lazy(() => import('@/pages/dashboard/DashboardPage'));
const VerifyEmailPage = lazy(() => import('@/pages/auth/VerifyEmailPage'));
const BillingPage = lazy(() => import('@/pages/billing/BillingPage'));
const GitHubSetupPage = lazy(() => import('@/pages/github/GitHubSetupPage'));
const TicketPage = lazy(() => import('@/pages/tickets/TicketPage'));
const ProfilePage = lazy(() => import('@/pages/profile/ExperienceProfilePage'));
const SettingsPage = lazy(() => import('@/pages/settings/SettingsPage'));
const SubmissionsPage = lazy(() => import('@/pages/submissions/SubmissionsPage'));
const SubmissionDetailsPage = lazy(() => import('@/pages/submissions/SubmissionDetailsPage'));
const CertificatePage = lazy(() => import('@/pages/certificate/CertificatePage'));
const PublicCertificatePage = lazy(() => import('@/pages/verify/PublicCertificatePage'));
const AdminOverviewPage = lazy(() => import('@/pages/admin/AdminOverviewPage'));
const AdminPaymentsPage = lazy(() => import('@/pages/admin/AdminPaymentsPage'));
const AdminPaymentPage = lazy(() => import('@/pages/admin/AdminPaymentPage'));
const AdminPayeeAccountsPage = lazy(() => import('@/pages/admin/AdminPayeeAccountsPage'));
const AdminUsersPage = lazy(() => import('@/pages/admin/AdminUsersPage'));
const AdminUserPage = lazy(() => import('@/pages/admin/AdminUserPage'));
const AdminAuditPage = lazy(() => import('@/pages/admin/AdminAuditPage'));
const AdminFeedbackPage = lazy(() => import('@/pages/admin/AdminFeedbackPage'));

function TicketRoute() {
  const { ticketId } = useParams();
  const { data: currentTicket, isLoading } = useCurrentTicket({
    enabled: ticketId === 'current' || !ticketId,
  });

  if (ticketId === 'current' || !ticketId) {
    if (isLoading) return <PageLoader />;
    if (currentTicket) return <Navigate to={`/tickets/${currentTicket.id}`} replace />;
    return <GetTicketPanel />;
  }

  return withSuspense(<TicketPage key={ticketId} />);
}

function PageLoader() {
  return (
    <div className="space-y-6 py-2" role="status" aria-label="Loading page">
      <div className="h-8 w-1/4 animate-pulse rounded-md bg-muted" />
      <div className="grid gap-6 md:grid-cols-2">
        <div className="h-48 w-full animate-pulse rounded-xl bg-muted/60" />
        <div className="h-48 w-full animate-pulse rounded-xl bg-muted/60" />
      </div>
      <div className="h-64 w-full animate-pulse rounded-xl bg-muted/60" />
    </div>
  );
}

function AuthLoader() {
  return (
    <div className="flex h-svh w-full items-center justify-center bg-background" role="status" aria-label="Loading page">
      <LoaderCircle className="size-8 animate-spin text-muted-foreground" />
    </div>
  );
}

const withSuspense = (element: React.ReactNode) => (
  <Suspense fallback={<PageLoader />}>{element}</Suspense>
);



const router = createBrowserRouter([
  {
    errorElement: <RouteErrorPage />,
    children: [
  {
    path: ROUTES.HOME,
    element: <Suspense fallback={<div className="min-h-svh bg-background" />}><RootRedirect><LandingPage /></RootRedirect></Suspense>,
  },
  {
    path: ROUTES.CONTACT,
    element: <Suspense fallback={<div className="min-h-svh bg-background" />}><ContactPage /></Suspense>,
  },
  {
    path: ROUTES.PRICING,
    element: <Suspense fallback={<div className="min-h-svh bg-background" />}><PricingPage /></Suspense>,
  },
  {
    element: <PublicRoute />,
    children: [
      { path: ROUTES.VERIFY_CERTIFICATE, element: <PublicCertificatePage /> },
      { path: ROUTES.HOW_IT_WORKS, element: <HowItWorksPage /> },
      { path: ROUTES.COMMUNICATION_GUIDE, element: <CommunicationGuidePage /> },
      { path: ROUTES.TERMS, element: <TermsPage /> },
      { path: ROUTES.PRIVACY, element: <PrivacyPage /> },
      { path: ROUTES.REFUNDS, element: <RefundsPage /> },
      // Old links, for example in emails that we already sent.
      { path: '/terms', element: <Navigate to={ROUTES.TERMS} replace /> },
      { path: '/privacy', element: <Navigate to={ROUTES.PRIVACY} replace /> },
    ],
  },
  {
    element: <PublicOnly />,
    children: [
      {
        element: (
          <Suspense fallback={<AuthLoader />}>
            <AuthLayout />
          </Suspense>
        ),
        children: [
          { path: ROUTES.LOGIN, element: <LoginPage /> },
          { path: ROUTES.REGISTER, element: <RegisterPage /> },
          { path: ROUTES.FORGOT_PASSWORD, element: <ForgotPasswordPage /> },
        ],
      },
    ],
  },
  {
    element: (
      <Suspense fallback={<AuthLoader />}>
        <AuthLayout />
      </Suspense>
    ),
    children: [
      { path: ROUTES.RESET_PASSWORD, element: <ResetPasswordPage /> },
      { path: ROUTES.VERIFY_EMAIL, element: <VerifyEmailPage /> },
    ],
  },
  {
    element: <RequireAuth><TermsGate /></RequireAuth>,
    children: [
      {
        element: <AppLayout><Outlet /></AppLayout>,
        children: [
          { path: ROUTES.DASHBOARD, element: withSuspense(<DashboardPage />) },
          { path: ROUTES.BILLING, element: withSuspense(<BillingPage />) },
          { path: ROUTES.GITHUB, element: withSuspense(<GitHubSetupPage />) },
          { path: '/tickets', element: <TicketRoute /> },
          { path: ROUTES.TICKET, element: <TicketRoute /> },
          { path: ROUTES.PROFILE, element: withSuspense(<ProfilePage />) },
          { path: ROUTES.CERTIFICATE, element: withSuspense(<CertificatePage />) },
          { path: ROUTES.SUBMISSIONS, element: withSuspense(<SubmissionsPage />) },
          { path: ROUTES.SUBMISSION_DETAILS, element: withSuspense(<SubmissionDetailsPage />) },
          { path: ROUTES.SETTINGS, element: withSuspense(<SettingsPage />) },
          {
            element: <AdminRoute />,
            children: [
              {
                element: <AdminLayout />,
                children: [
                  { path: ROUTES.ADMIN, element: withSuspense(<AdminOverviewPage />) },
                  { path: ROUTES.ADMIN_PAYMENTS, element: withSuspense(<AdminPaymentsPage />) },
                  { path: ROUTES.ADMIN_PAYMENT, element: withSuspense(<AdminPaymentPage />) },
                  {
                    path: ROUTES.ADMIN_PAYEE_ACCOUNTS,
                    element: withSuspense(<AdminPayeeAccountsPage />),
                  },
                  { path: ROUTES.ADMIN_USERS, element: withSuspense(<AdminUsersPage />) },
                  { path: ROUTES.ADMIN_USER, element: withSuspense(<AdminUserPage />) },
                  { path: ROUTES.ADMIN_AUDIT, element: withSuspense(<AdminAuditPage />) },
                  { path: ROUTES.ADMIN_FEEDBACK, element: withSuspense(<AdminFeedbackPage />) },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
    ],
  },
]);

export default router;
