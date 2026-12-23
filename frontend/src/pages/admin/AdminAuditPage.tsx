import { useState } from 'react';
import PageHeading from '@/components/common/PageHeading';
import AdminTable from '@/features/admin/components/AdminTable';
import CursorList from '@/features/admin/components/CursorList';
import FilterSelect from '@/features/admin/components/FilterSelect';
import { AUDIT_LABELS } from '@/features/admin/components/labels';
import { AUDIT_ACTIONS, useAuditLog } from '@/features/admin/hooks/useAuditLog';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { formatDateTime } from '@/lib/format';

const options = [
  { value: '', label: 'Everything' },
  ...AUDIT_ACTIONS.map((action) => ({ value: action, label: AUDIT_LABELS[action] ?? action })),
];

export default function AdminAuditPage(): React.JSX.Element {
  useDocumentTitle('Admin audit log');
  const [action, setAction] = useState('');
  const log = useAuditLog(action);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageHeading description="What admins did. Nobody can change this list.">
          Audit log
        </PageHeading>
        <FilterSelect label="Action" value={action} options={options} onChange={setAction} />
      </div>
      <CursorList query={log} name="audit log" emptyTitle="Nothing here yet.">
        {(rows) => (
          <AdminTable caption="Audit log" columns={['Time', 'Admin', 'Action', 'Target', 'Note']}>
            {rows.map((entry) => (
              <tr key={entry.id}>
                <td className="whitespace-nowrap">{formatDateTime(entry.createdAt)}</td>
                <td>{entry.actor ? (entry.actor.name ?? entry.actor.id) : 'System'}</td>
                <td>{AUDIT_LABELS[entry.action] ?? entry.action}</td>
                <td>
                  {entry.targetType}{' '}
                  <span className="font-mono text-xs text-muted-foreground">{entry.targetId}</span>
                </td>
                <td className="min-w-48 break-words">{entry.note ?? '—'}</td>
              </tr>
            ))}
          </AdminTable>
        )}
      </CursorList>
    </>
  );
}
