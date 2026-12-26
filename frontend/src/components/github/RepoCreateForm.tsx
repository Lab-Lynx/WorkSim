import * as React from 'react';
import { useEffect } from 'react';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link } from 'react-router-dom';
import { createRepoSchema, type CreateRepoInput } from '@/schemas/github.schemas';
import type { UiError } from '@/lib/api/errors';
import { TRACKS } from '@/lib/tracks';
import type { StarterTemplate } from '@/types';
import FormRootError from '@/components/common/FormRootError';
import SubmitButton from '@/components/common/SubmitButton';

export interface RepoCreateFormProps {
    onSubmit: (values: CreateRepoInput) => Promise<void>;
    isPending: boolean;
    error: UiError | null;
    blocked: { message: string; linkTo: string; linkLabel: string } | null;
    /** Tracks that already have a repository. The user cannot choose them again. */
    taken?: StarterTemplate[];
}

/**
 * A request can time out here and still work on the server. Then a track becomes taken while the
 * form is open, so the form starts again without the old choice.
 */
export default function RepoCreateForm(props: RepoCreateFormProps): React.JSX.Element {
    return <TrackForm key={props.taken?.join()} {...props} />;
}

function TrackForm({
    onSubmit,
    isPending,
    error,
    blocked,
    taken = [],
}: RepoCreateFormProps): React.JSX.Element {
    const free = TRACKS.filter((track) => !taken.includes(track.id));
    const form = useForm<z.input<typeof createRepoSchema>, unknown, CreateRepoInput>({
        resolver: zodResolver(createRepoSchema),
        defaultValues: {
            // With one track left there is nothing to choose.
            starterTemplate: free.length === 1 ? free[0]!.id : undefined,
            // GitHub needs a new name for each repository. Empty means the server picks one.
            repoName: taken.length === 0 ? 'work-simulator' : '',
        },
    });

    const {
        register,
        handleSubmit,
        setFocus,
        formState: { errors },
    } = form;

    useEffect(() => {
        if (error?.status === 409) {
            setFocus('repoName');
        }
    }, [error?.status, setFocus]);

    const submit: SubmitHandler<CreateRepoInput> = async (values) => {
        await onSubmit(values);
    };

    if (blocked) {
        return (
            <div role="status" className="rounded-md border border-border bg-muted/40 p-4 text-sm">
                <span>{blocked.message}</span>{' '}
                {blocked.linkTo.startsWith('#') ? (
                    <a href={blocked.linkTo} className="font-medium text-primary underline">
                        {blocked.linkLabel}
                    </a>
                ) : (
                    <Link to={blocked.linkTo} className="font-medium text-primary underline">
                        {blocked.linkLabel}
                    </Link>
                )}
            </div>
        );
    }

    return (
        <form onSubmit={handleSubmit(submit)} className="space-y-6" noValidate>
            <FormRootError message={error?.message || errors.root?.message} />

            <fieldset disabled={isPending} className="space-y-3">
                <legend className="text-sm font-semibold text-foreground">
                    Track <span className="text-destructive">*</span>
                </legend>
                <div className="grid gap-3 sm:grid-cols-3">
                    {free.map((option) => (
                        <label
                            key={option.id}
                            htmlFor={`template-${option.id}`}
                            className="flex cursor-pointer flex-col gap-1 rounded-xl border border-input bg-card p-4 transition-colors hover:bg-accent has-checked:border-foreground has-checked:ring-1 has-checked:ring-foreground has-focus-visible:ring-2 has-focus-visible:ring-ring"
                        >
                            <input
                                type="radio"
                                id={`template-${option.id}`}
                                value={option.id}
                                {...register('starterTemplate')}
                                className="sr-only"
                            />
                            <span className="text-xs text-muted-foreground">{option.kind}</span>
                            <span className="font-heading text-2xl leading-tight">{option.label}</span>
                            <span className="text-xs text-muted-foreground">{option.detail}</span>
                        </label>
                    ))}
                </div>
                {errors.starterTemplate?.message && (
                    <p className="text-sm text-destructive font-medium">
                        {errors.starterTemplate.message}
                    </p>
                )}
            </fieldset>

            <div className="space-y-2">
                <label htmlFor="repoName" className="block text-sm font-semibold text-foreground">
                    Repository Name <span className="text-xs text-muted-foreground">(Optional)</span>
                </label>
                <input
                    id="repoName"
                    type="text"
                    disabled={isPending}
                    placeholder={taken.length === 0 ? 'e.g. my-awesome-project' : 'Leave empty for a default name'}
                    {...register('repoName')}
                    className="w-full rounded-lg border border-input bg-card px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50"
                />
                {errors.repoName?.message && (
                    <p className="text-sm text-destructive font-medium">{errors.repoName.message}</p>
                )}
            </div>

            <SubmitButton isPending={isPending} pendingLabel="Creating repository…" className="w-full">
                Create repository
            </SubmitButton>
        </form>
    );
}
