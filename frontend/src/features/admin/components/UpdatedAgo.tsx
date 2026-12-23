import { useNow } from '@/hooks/useNow';

/** "Updated 12 seconds ago". `updatedAt` is in milliseconds. */
export default function UpdatedAgo({ updatedAt }: { updatedAt: number }): React.JSX.Element {
  const seconds = Math.max(0, Math.round((useNow(1000) - updatedAt) / 1000));
  return (
    <p className="text-xs text-muted-foreground">
      Updated {seconds} {seconds === 1 ? 'second' : 'seconds'} ago
    </p>
  );
}
