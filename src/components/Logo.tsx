/** Brand mark: a geometric "N" with a warm underline on a deep teal tile. */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="logo-mark">
      <rect width="32" height="32" rx="8" fill="var(--logo-bg)" />
      <path
        d="M10.3 21.4V10.6L21.7 21.4V10.6"
        fill="none"
        stroke="var(--logo-ink)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M10.3 25.7H15.8" fill="none" stroke="#E4B96B" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}
