/**
 * Brand mark with a theme-aware monogram: white AW on dark UI, black AW on light UI.
 * Both images share the same trimmed transparent canvas, so only one is visible at a time.
 *
 * @param markClassName Height/utility classes for the monogram image.
 * @param wordmarkClassName Typography classes for the "ArWatcher" text.
 * @returns Inline logo ready to sit inside a link or header.
 */
export function Logo({
  markClassName = 'h-7',
  wordmarkClassName = 'text-base',
}: {
  markClassName?: string;
  wordmarkClassName?: string;
}) {
  return (
    <span className="inline-flex items-center gap-2">
      {/* eslint-disable-next-line @next/next/no-img-element -- static 19 KB asset, no Next image loader needed */}
      <img
        src="/logo-white.webp"
        alt=""
        aria-hidden="true"
        width={640}
        height={272}
        className={`logo-mark-light w-auto ${markClassName}`}
      />
      {/* eslint-disable-next-line @next/next/no-img-element -- static 19 KB asset, no Next image loader needed */}
      <img
        src="/logo-dark.webp"
        alt=""
        aria-hidden="true"
        width={640}
        height={272}
        className={`logo-mark-dark w-auto ${markClassName}`}
      />
      <span className={`font-extrabold tracking-tight ${wordmarkClassName}`}>ArWatcher</span>
    </span>
  );
}
