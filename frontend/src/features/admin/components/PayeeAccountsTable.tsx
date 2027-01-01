import SubmitButton from '@/components/common/SubmitButton';
import { Badge } from '@/components/ui/badge';
import { friendlyMessage } from '@/lib/api/friendly-error';
import type { AdminPayeeAccount } from '@/types';
import { useUpdatePayeeAccount } from '@/features/admin/hooks/usePayeeAccounts';
import AdminTable from './AdminTable';
import EditPayeeAccountDialog from './EditPayeeAccountDialog';
import { providerLabel } from './labels';

function PayeeAccountRow({ account }: { account: AdminPayeeAccount }): React.JSX.Element {
  // Its own mutation, so a failed switch never shows up as an error inside the edit dialog.
  const toggle = useUpdatePayeeAccount(account.id);

  return (
    <tr className="hover:bg-muted/50">
      <td className="font-medium whitespace-nowrap">{providerLabel(account.provider)}</td>
      <td>{account.holderName}</td>
      <td className="font-mono">{account.value}</td>
      <td>{account.label ?? '—'}</td>
      <td>
        {account.enabled ? <Badge>Enabled</Badge> : <Badge variant="outline">Disabled</Badge>}
      </td>
      <td>
        <div className="flex flex-wrap gap-2">
          <EditPayeeAccountDialog account={account} />
          <SubmitButton
            type="button"
            variant="outline"
            isPending={toggle.isPending}
            pendingLabel="Saving…"
            onClick={() => toggle.mutate({ enabled: !account.enabled })}
          >
            {account.enabled ? 'Disable' : 'Enable'}
          </SubmitButton>
        </div>
        {toggle.error && (
          <p role="alert" className="mt-2 text-xs text-destructive">
            {friendlyMessage(toggle.error, 'We could not change this account.')}
          </p>
        )}
      </td>
    </tr>
  );
}

/** Every receiving account, named by its bank. The server sends them one bank at a time. */
export default function PayeeAccountsTable({
  accounts,
}: {
  accounts: AdminPayeeAccount[];
}): React.JSX.Element {
  return (
    <AdminTable
      caption="Receiving accounts"
      columns={['Bank', 'Holder', 'Number', 'Label', 'Status', 'Actions']}
    >
      {accounts.map((account) => (
        <PayeeAccountRow key={account.id} account={account} />
      ))}
    </AdminTable>
  );
}
