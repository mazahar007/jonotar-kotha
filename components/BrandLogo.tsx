/* eslint-disable @next/next/no-img-element */
/**
 * The জনতার কথা mark. One <img> per theme (the admin can set a different image
 * for the dark theme); CSS shows the right one. `/api/brand/*` serves the
 * custom image from the admin settings, or the built-in vector.
 */
export default function BrandLogo({ className = 'h-10 w-10' }: { className?: string }) {
  return (
    <>
      <img src="/api/brand/logo" alt="জনতার কথা" className={`brand-logo-light object-contain ${className}`} data-testid="brand-logo" />
      <img src="/api/brand/logo-dark" alt="" aria-hidden className={`brand-logo-dark object-contain ${className}`} />
    </>
  );
}

/** "জনতার কথা": every word in the ink colour except the last, which is the brand teal. */
export function BrandName({ name = 'জনতার কথা', className = '' }: { name?: string; className?: string }) {
  const w = name.trim().split(/\s+/);
  const last = w.length > 1 ? w.pop() : null;
  return (
    <span className={className}>
      {w.join(' ')}
      {last && <> <span className="brand-teal">{last}</span></>}
    </span>
  );
}
