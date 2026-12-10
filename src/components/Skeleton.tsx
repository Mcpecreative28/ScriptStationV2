function Bar({ className = '' }: { className?: string }) {
  return <span className={`ss-skeleton-block ${className}`} aria-hidden="true" />;
}

export function PageSkeleton() {
  return (
    <main className="mx-auto w-full max-w-7xl px-4 pb-16 pt-32 sm:px-6" aria-label="Memuat halaman" aria-busy="true">
      <div className="max-w-2xl"><Bar className="h-3 w-28" /><Bar className="mt-5 h-10 w-2/3 max-w-md" /><Bar className="mt-3 h-4 w-full max-w-xl" /></div>
      <div className="mt-8 grid gap-3 sm:grid-cols-3">{[0,1,2].map((item)=><div key={item} className="rounded-2xl border border-white/[.07] bg-white/[.025] p-4"><Bar className="h-3 w-1/3" /><Bar className="mt-4 h-7 w-2/3" /><Bar className="mt-3 h-3 w-full" /></div>)}</div>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[0,1,2,3,4,5].map((item)=><div key={item} className="overflow-hidden rounded-2xl border border-white/[.07] bg-white/[.025]"><Bar className="aspect-[16/9] w-full rounded-none" /><div className="space-y-3 p-4"><Bar className="h-3 w-1/4" /><Bar className="h-5 w-3/4" /><Bar className="h-3 w-full" /><Bar className="h-3 w-2/3" /></div></div>)}</div>
    </main>
  );
}

export function ResourceGridSkeleton({ count = 6 }: { count?: number }) {
  return <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Memuat resource" aria-busy="true">
    {Array.from({length:count},(_,index)=><div key={index} className="overflow-hidden rounded-2xl border border-white/[.07] bg-white/[.025]"><Bar className="aspect-[16/9] w-full rounded-none" /><div className="space-y-3 p-5"><Bar className="h-3 w-1/4" /><Bar className="h-5 w-4/5" /><Bar className="h-3 w-full" /><Bar className="h-3 w-2/3" /><div className="flex gap-2 pt-2"><Bar className="h-7 w-16" /><Bar className="h-7 w-20" /></div></div></div>)}
  </div>;
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-white/[.08]" aria-label="Memuat daftar" aria-busy="true">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-4 border-b border-white/[.06] p-4 last:border-0">
          <Bar className="h-9 w-9 shrink-0 rounded-lg" />
          <div className="min-w-0 flex-1"><Bar className="h-3 w-1/3" /><Bar className="mt-2 h-3 w-2/3" /></div>
          <Bar className="h-7 w-20" />
        </div>
      ))}
    </div>
  );
}
