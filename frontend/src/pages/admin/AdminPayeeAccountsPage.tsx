import EmptyState from '@/components/common/EmptyState';
import ErrorState from '@/components/common/ErrorState';
import PageHeading from '@/components/common/PageHeading';
import SectionCard from '@/components/common/SectionCard';
import AddPayeeAccountForm from '@/features/admin/components/AddPayeeAccountForm';
import PayeeAccountsTable from '@/features/admin/components/PayeeAccountsTable';
import { usePayeeAccounts } from '@/features/admin/hooks/usePayeeAccounts';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { friendlyMessage } from '@/lib/api/friendly-error';

/** EP-P1 to EP-P3. The accounts users pay into, without an environment variable and a redeploy. */
export default function AdminPayeeAccountsPage(): React.JSX.Element {
  useDocumentTitle('Admin payee accounts');
  const accounts = usePayeeAccounts();

  let list: React.ReactNode;
  if (accounts.isPending) {
    list = (
      <div
        role="status"
        aria-label="Loading accounts"
        className="h-48 animate-pulse rounded-xl bg-muted"
      />
    );
  } else if (accounts.isError) {
    list = (
      <ErrorState
        message={friendlyMessage(accounts.error, 'We could not load the accounts.')}
        onRetry={() => void accounts.refetch()}
      />
    );
  } else if (accounts.data.length === 0) {
    list = <EmptyState title="No accounts yet — add one so payments to this bank can be checked." />;
  } else {
    list = <PayeeAccountsTable accounts={accounts.data} />;
  }

  return (
    <>
      <PageHeading description="The bank and wallet accounts users send money to. A payment counts only when it reached one of the enabled accounts.">
        Payee accounts
      </PageHeading>
      <SectionCard title="Add an account">
        <AddPayeeAccountForm />
      </SectionCard>
      {list}
    </>
  );
}
