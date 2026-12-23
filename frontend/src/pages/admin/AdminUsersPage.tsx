import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import PageHeading from '@/components/common/PageHeading';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import AdminUsersTable from '@/features/admin/components/AdminUsersTable';
import CursorList from '@/features/admin/components/CursorList';
import { useAdminUsers } from '@/features/admin/hooks/useAdminUsers';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

export default function AdminUsersPage(): React.JSX.Element {
  useDocumentTitle('Admin users');
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const [text, setText] = useState(q);
  const users = useAdminUsers(q);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageHeading>Users</PageHeading>
        <form
          role="search"
          className="flex w-full max-w-sm gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const search = text.trim();
            setParams(search ? { q: search } : {}, { replace: true });
          }}
        >
          <Input
            type="search"
            aria-label="Search by name or email"
            placeholder="Name or email"
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          <Button type="submit">Search</Button>
        </form>
      </div>
      <CursorList
        query={users}
        name="users"
        emptyTitle={q ? `No user matches "${q}".` : 'No users yet.'}
      >
        {(rows) => <AdminUsersTable users={rows} />}
      </CursorList>
    </>
  );
}
