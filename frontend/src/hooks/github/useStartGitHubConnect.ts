import { useState } from 'react';
import { useGitHubConnect } from '@/hooks/github/useGitHubConnect';
import { mapApiError, type UiError } from '@/lib/api/errors';

/** Asks for the GitHub sign-in address and goes there. GitHub sends the user back to /github. */
export function useStartGitHubConnect() {
  const connectMutation = useGitHubConnect();
  // Stays true after the answer, because the browser is still leaving this page.
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<UiError | null>(null);

  const connect = async (): Promise<void> => {
    setIsConnecting(true);
    setError(null);
    try {
      window.location.assign(await connectMutation.mutateAsync());
    } catch (cause: unknown) {
      setIsConnecting(false);
      setError(mapApiError(cause));
    }
  };

  return { connect, isConnecting, error };
}
