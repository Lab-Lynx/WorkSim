import { useNow } from '@/hooks/useNow';

/** "Updated just now" / "Updated 3m ago". `updatedAt` is in milliseconds. */
export default function UpdatedAgo({ updatedAt }: { updatedAt: number }): React.JSX.Element {
  const seconds = Math.max(0, Math.round((useNow(15000) - updatedAt) / 1000));
  const text =
    seconds < 45
      ? 'just now'
      : seconds < 3600
        ? `${Math.round(seconds / 60)}m ago`
        : `${Math.round(seconds / 3600)}h ago`;
  return <p className="text-xs text-muted-foreground">Updated {text}</p>;
}
