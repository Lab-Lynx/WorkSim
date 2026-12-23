import PageHeading from '@/components/common/PageHeading';
import CursorList from '@/features/admin/components/CursorList';
import { useAdminFeedback } from '@/features/admin/hooks/useAdminFeedback';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { formatDateTime } from '@/lib/format';

export default function AdminFeedbackPage(): React.JSX.Element {
  useDocumentTitle('Admin feedback');
  const feedback = useAdminFeedback();

  return (
    <>
      <PageHeading>Feedback</PageHeading>
      <CursorList query={feedback} name="feedback" emptyTitle="No feedback yet.">
        {(rows) => (
          <ul className="flex flex-col gap-3">
            {rows.map((item) => (
              <li key={item.id} className="rounded-xl border border-border bg-card p-5">
                <p className="text-sm leading-relaxed break-words whitespace-pre-wrap">
                  {item.message}
                </p>
                <p className="mt-3 text-xs text-muted-foreground">
                  {item.user?.email ?? 'Deleted user'} · {item.page ?? 'no page'} ·{' '}
                  {formatDateTime(item.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </CursorList>
    </>
  );
}
