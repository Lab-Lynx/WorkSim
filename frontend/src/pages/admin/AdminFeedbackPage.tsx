import { useSearchParams } from 'react-router-dom';
import PageHeading from '@/components/common/PageHeading';
import CursorList from '@/features/admin/components/CursorList';
import FilterSelect from '@/features/admin/components/FilterSelect';
import { useAdminContactMessages } from '@/features/admin/hooks/useAdminContactMessages';
import { useAdminFeedback } from '@/features/admin/hooks/useAdminFeedback';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { formatDateTime } from '@/lib/format';
import { CONTACT_TOPICS, isContactTopic } from '@/schemas/contact.schemas';

/** Both lists are messages people sent us, so admins read them in one place. */
const SOURCES = {
  feedback: 'In-app feedback',
  contact: 'Contact form',
} as const;
type Source = keyof typeof SOURCES;

const options = Object.entries(SOURCES).map(([value, label]) => ({ value, label }));
const isSource = (value: string | null): value is Source =>
  value !== null && Object.hasOwn(SOURCES, value);

/** A topic the server does not know yet reads as itself, never as a crash. */
const topicLabel = (topic: string): string =>
  isContactTopic(topic) ? CONTACT_TOPICS[topic] : topic;

const CARD = 'rounded-xl border border-border bg-card p-5';
const MESSAGE = 'text-sm leading-relaxed break-words whitespace-pre-wrap';
const META = 'mt-3 text-xs text-muted-foreground';

function FeedbackList(): React.JSX.Element {
  const feedback = useAdminFeedback();
  return (
    <CursorList query={feedback} name="feedback" emptyTitle="No feedback yet.">
      {(rows) => (
        <ul className="flex flex-col gap-3">
          {rows.map((item) => (
            <li key={item.id} className={CARD}>
              <p className={MESSAGE}>{item.message}</p>
              <p className={META}>
                {item.user?.email ?? 'Deleted user'} · {item.page ?? 'no page'} ·{' '}
                {formatDateTime(item.createdAt)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </CursorList>
  );
}

function ContactMessageList(): React.JSX.Element {
  const messages = useAdminContactMessages();
  return (
    <CursorList query={messages} name="contact messages" emptyTitle="No contact messages yet.">
      {(rows) => (
        <ul className="flex flex-col gap-3">
          {rows.map((item) => (
            <li key={item.id} className={CARD}>
              <p className="mb-2 text-sm font-medium break-words">
                {item.name} ·{' '}
                <a
                  href={`mailto:${item.email.replace(/[?&#%\s]/g, encodeURIComponent)}`}
                  className="font-normal break-all hover:underline"
                >
                  {item.email}
                </a>
              </p>
              <p className={MESSAGE}>{item.message}</p>
              <p className={META}>
                {topicLabel(item.topic)} · {formatDateTime(item.createdAt)} ·{' '}
                {item.emailed ? 'Emailed to support' : 'Not emailed, only here'}
              </p>
            </li>
          ))}
        </ul>
      )}
    </CursorList>
  );
}

export default function AdminFeedbackPage(): React.JSX.Element {
  useDocumentTitle('Admin feedback');
  // In the address, so the choice survives a reload and can be linked to.
  const [params, setParams] = useSearchParams();
  const requested = params.get('source');
  const source = isSource(requested) ? requested : 'feedback';

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageHeading>Feedback</PageHeading>
        <FilterSelect
          label="Source"
          value={source}
          options={options}
          onChange={(value) =>
            setParams(
              (prev) => {
                prev.set('source', value);
                return prev;
              },
              { replace: true }
            )
          }
        />
      </div>
      {source === 'contact' ? <ContactMessageList /> : <FeedbackList />}
    </>
  );
}
