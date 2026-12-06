/** Loading placeholder shown while request-time content streams in. */
export function PageSkeleton({ label = "Cargando…" }: { readonly label?: string }) {
  return (
    <div role="status" aria-live="polite" className="grid gap-3 py-6">
      <span className="sr-only">{label}</span>
      <div className="bg-muted h-6 w-1/3 animate-pulse rounded" />
      <div className="bg-muted h-24 w-full animate-pulse rounded" />
      <div className="bg-muted h-24 w-full animate-pulse rounded" />
    </div>
  );
}
