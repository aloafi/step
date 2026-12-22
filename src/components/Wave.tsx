/** Progress as liquid: it rises to its level and keeps a slow swell while there is still some way to go. */
export default function Wave({ value }: { value: number }) {
  if (value <= 0) return null;
  return <span className={`wave ${value >= 1 ? "full" : ""}`} aria-hidden="true" style={{ "--r": value >= 1 ? 1 : 0.1 + value * 0.8 } as React.CSSProperties}><i /></span>;
}
