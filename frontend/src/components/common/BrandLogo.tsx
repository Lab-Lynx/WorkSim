import { cn } from '@/lib/utils';

/**
 * The WorkSim brand mark. `public/logo.png` is the full lockup (the "W" plus the
 * "WorkSim" wordmark); `public/icon.png` is the "W" alone. Both are black on a
 * transparent background, so on dark surfaces we swap in the white variants
 * (`logo-white.png` / `icon-white.png`).
 *
 * The images are decorative (alt=""); the accessible name comes from the sr-only
 * label, so the brand is named in every theme even though one image is hidden by
 * CSS. When a wrapper already labels it (e.g. a Link with aria-label), that label
 * wins and this one is ignored.
 *
 * tone:
 *  - 'auto'  (default) black on the light theme, white on the dark theme.
 *  - 'light' always the black mark (for a surface that is light in both themes).
 *  - 'dark'  always the white mark (for a surface that is dark in both themes).
 *
 * In print, `.print-area` forces the black mark (see globals.css) because the
 * certificate prints on white paper whatever the screen theme is.
 */
type Tone = 'auto' | 'light' | 'dark';

function BrandImage({
  light,
  dark,
  className,
  tone,
}: {
  light: string;
  dark: string;
  className?: string;
  tone: Tone;
}) {
  const size = cn('h-8 w-auto', className);
  const name = <span className="sr-only">WorkSim</span>;
  if (tone === 'light')
    return (
      <>
        {name}
        <img src={light} alt="" className={size} />
      </>
    );
  if (tone === 'dark')
    return (
      <>
        {name}
        <img src={dark} alt="" className={size} />
      </>
    );
  return (
    <>
      {name}
      <img src={light} alt="" className={cn(size, 'dark:hidden')} />
      <img src={dark} alt="" className={cn('hidden', size, 'dark:block')} />
    </>
  );
}

export function BrandMark({ className, tone = 'auto' }: { className?: string; tone?: Tone }) {
  return <BrandImage light="/icon.png" dark="/icon-white.png" tone={tone} className={className} />;
}

export function BrandLogo({ className, tone = 'auto' }: { className?: string; tone?: Tone }) {
  return <BrandImage light="/logo.png" dark="/logo-white.png" tone={tone} className={className} />;
}
