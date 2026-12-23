import { Link } from 'react-router-dom';
import {
  Award,
  Target,
  TrendingUp,
} from 'lucide-react';
import { useExperienceProfile } from '@/hooks/profile/useExperienceProfile';
import { useAuthStore } from '@/store/auth.store';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import PracticeRecordNotice from '@/components/profile/PracticeRecordNotice';
import ExperienceItem from '@/components/profile/ExperienceItem';
import { CategoryChart } from '@/components/profile/CategoryChart';
import { ScoreTrendChart } from '@/features/dashboard/components/ScoreTrendChart';
import ErrorState from '@/components/common/ErrorState';
import { friendlyMessage } from '@/lib/api/friendly-error';
import EmptyState from '@/components/common/EmptyState';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import CertificateProgressCard from '@/features/profile/components/CertificateProgressCard';
import PageHeading from '@/components/common/PageHeading';

const card = 'rounded-2xl';

function initials(name?: string) {
  if (!name) return 'WS';
  return name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export default function ExperienceProfilePage(): React.JSX.Element {
  useDocumentTitle('Experience profile');
  const profile = useExperienceProfile();
  const user = useAuthStore((s) => s.user);
  const items = profile.data ?? [];
  const name = user?.name ?? 'Practitioner';

  const scored = items.filter((item) => item.evaluation.scores?.total != null);
  const averageScore =
    scored.length > 0
      ? Math.round(
          scored.reduce((sum, item) => sum + (item.evaluation.scores?.total ?? 0), 0) /
            scored.length,
        )
      : null;

  const scoreHistory = [...scored].reverse().map((item) => ({
    ticket: item.ticketId.slice(0, 8),
    score: item.evaluation.scores?.total ?? 0,
  }));

  const categoryBreakdown = Object.entries(
    items.reduce<Record<string, number>>((acc, item) => {
      acc[item.category] = (acc[item.category] ?? 0) + 1;
      return acc;
    }, {}),
  ).map(([category, count]) => ({ category, count }));

  const statCards = [
    { label: 'Tickets completed', value: items.length, suffix: undefined, icon: Target },
    {
      label: 'Average score',
      value: averageScore ?? '—',
      suffix: averageScore !== null ? '/100' : undefined,
      icon: TrendingUp,
    },
  ];

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <Avatar fallback={initials(name)} size="lg" />
          <PageHeading description="Your experience profile. Only you can see this page.">
            {name}
          </PageHeading>
        </div>
        <Badge variant="secondary" className="w-fit gap-1.5 self-start sm:self-auto">
          <Award className="size-3.5" />
          Practitioner tier
        </Badge>
      </div>

      <PracticeRecordNotice />

      <CertificateProgressCard />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-5">
          <div className="grid grid-cols-2 gap-5">
            {statCards.map((stat) => (
              <Card key={stat.label} className={card}>
                <CardContent className="flex flex-col gap-2">
                  <stat.icon className="size-4 text-brand" aria-hidden="true" />
                  <span className="font-heading text-3xl">
                    {stat.value}
                    {stat.suffix && (
                      <span className="text-base text-muted-foreground">{stat.suffix}</span>
                    )}
                  </span>
                  <span className="text-xs text-muted-foreground">{stat.label}</span>
                </CardContent>
              </Card>
            ))}
          </div>
          <Card className={card}>
            <CardHeader>
              <CardTitle>Score trend</CardTitle>
            </CardHeader>
            <CardContent>
              {scoreHistory.length > 0 ? (
                <ScoreTrendChart data={scoreHistory} />
              ) : (
                <p className="py-12 text-center text-sm text-muted-foreground">
                  Scores appear after your first evaluated ticket.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
        <Card className={`min-w-0 ${card}`}>
          <CardHeader>
            <CardTitle>Tickets by category</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col">
            {categoryBreakdown.length > 0 ? (
              <CategoryChart data={categoryBreakdown} />
            ) : (
              <p className="my-auto py-12 text-center text-sm text-muted-foreground">
                Complete a ticket to see your category mix.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {profile.isLoading ? (
        <div role="status" aria-label="Loading experience profile" className="space-y-4">
          <div className="h-5 w-48 animate-pulse bg-muted" />
          <div className="h-24 animate-pulse bg-muted" />
        </div>
      ) : profile.isError ? (
        <ErrorState
          message={friendlyMessage(profile.error, 'We could not load your experience profile.')}
          onRetry={() => void profile.refetch()}
        />
      ) : !items.length ? (
        <EmptyState
          title="No completed tickets yet."
          description="Finish your first ticket and it will appear here."
        >
          <Button asChild>
            <Link to="/dashboard">Go to dashboard</Link>
          </Button>
        </EmptyState>
      ) : (
        <Card className={card}>
          <CardHeader>
            <CardTitle className="font-heading text-2xl font-normal">Work history</CardTitle>
            <p className="text-sm text-muted-foreground">
              {items.length} completed {items.length === 1 ? 'ticket' : 'tickets'}
            </p>
          </CardHeader>
          <CardContent className="flex flex-col" aria-label="Completed tickets">
            {items.map((item) => (
              <ExperienceItem key={item.ticketId} item={item} />
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
