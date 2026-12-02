export default function Loading() {
  return (
    <div className="space-y-6" aria-label="Loading page" role="status" aria-busy="true">
      <span className="sr-only">Loading your account data…</span>
      <div className="space-y-2">
        <div className="h-3 w-28 animate-pulse rounded bg-white/[.06]" />
        <div className="h-8 w-56 animate-pulse rounded-lg bg-white/[.07]" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[1, 2, 3, 4].map((x) => (
          <div key={x} className="panel h-32 animate-pulse" />
        ))}
      </div>
      <div className="panel h-80 animate-pulse" />
    </div>
  );
}
