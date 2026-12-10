import { useLocation } from 'react-router-dom';

function Bar({ className = '' }: { className?: string }) {
  return <span className={`ss-skeleton-block ${className}`} aria-hidden="true" />;
}

function ResourceCards({ count = 6 }: { count?: number }) {
  return (
    <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Memuat resource" aria-busy="true">
      {Array.from({ length: count }, (_, index) => (
        <article key={index} className="overflow-hidden rounded-3xl border border-white/[.07] bg-white/[.025]">
          <Bar className="aspect-[16/9] w-full rounded-none" />
          <div className="flex min-h-48 flex-col p-4 sm:p-5">
            <div className="flex gap-2"><Bar className="h-5 w-16 rounded-full" /><Bar className="h-5 w-20 rounded-full" /></div>
            <Bar className="mt-4 h-5 w-4/5" />
            <Bar className="mt-3 h-3 w-full" />
            <Bar className="mt-2 h-3 w-2/3" />
            <div className="mt-auto flex justify-between border-t border-white/[.06] pt-4"><Bar className="h-3 w-24" /><Bar className="h-3 w-12" /></div>
          </div>
        </article>
      ))}
    </div>
  );
}

function HomeSkeleton() {
  return (
    <>
      <section className="relative overflow-hidden rounded-[2rem] border border-white/[.09] bg-[#0d1119] p-6 sm:p-10 lg:p-12">
        <div className="grid items-center gap-8 lg:grid-cols-[1.2fr_.8fr]">
          <div><Bar className="h-7 w-44 rounded-full" /><Bar className="mt-7 h-12 w-4/5 max-w-lg sm:h-16" /><Bar className="mt-3 h-12 w-3/5 max-w-md sm:h-16" /><Bar className="mt-6 h-4 w-full max-w-xl" /><Bar className="mt-2 h-4 w-4/5 max-w-lg" /><div className="mt-8 flex flex-wrap gap-3"><Bar className="h-12 w-40 rounded-xl" /><Bar className="h-12 w-40 rounded-xl" /></div></div>
          <div className="hidden min-h-64 items-center justify-center lg:flex"><div className="grid h-64 w-64 place-items-center rounded-full border border-white/[.08]"><div className="grid h-44 w-44 place-items-center rounded-full border border-white/[.1]"><Bar className="h-20 w-20 rounded-3xl" /></div></div></div>
        </div>
      </section>
      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">{[0,1,2,3].map((item)=><div key={item} className="rounded-2xl border border-white/[.07] bg-white/[.025] p-4"><Bar className="h-3 w-20" /><Bar className="mt-4 h-7 w-24" /></div>)}</div>
      {[0,1].map((section)=><section key={section} className="mt-12"><Bar className="h-7 w-56" /><Bar className="mt-3 h-3 w-80 max-w-full" /><ResourceCards count={3} /></section>)}
    </>
  );
}

function ListingSkeleton() {
  return (
    <>
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end"><div><Bar className="h-3 w-24" /><Bar className="mt-4 h-9 w-64 max-w-full" /><Bar className="mt-3 h-3 w-80 max-w-full" /></div><Bar className="h-11 w-36 rounded-xl" /></div>
      <div className="mt-7 rounded-2xl border border-white/[.07] bg-white/[.025] p-3 sm:p-4"><div className="flex flex-col gap-3 sm:flex-row"><Bar className="h-11 flex-1 rounded-xl" /><Bar className="h-11 w-full rounded-xl sm:w-36" /><Bar className="h-11 w-full rounded-xl sm:w-32" /></div></div>
      <div className="mt-5 flex gap-2"><Bar className="h-8 w-16 rounded-full" /><Bar className="h-8 w-20 rounded-full" /><Bar className="h-8 w-24 rounded-full" /></div>
      <ResourceCards />
    </>
  );
}

function DownloaderSkeleton() {
  return (
    <>
      <div className="max-w-2xl"><Bar className="h-3 w-24" /><Bar className="mt-4 h-10 w-72 max-w-full" /><Bar className="mt-3 h-4 w-full max-w-xl" /></div>
      <section className="mt-8 overflow-hidden rounded-3xl border border-white/[.08] bg-white/[.025]">
        <div className="border-b border-white/[.07] p-4 sm:p-5"><Bar className="h-4 w-36" /><div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">{Array.from({length:8},(_,i)=><Bar key={i} className="h-14 rounded-xl" />)}</div></div>
        <div className="p-4 sm:p-6"><Bar className="h-3 w-24" /><Bar className="mt-3 h-12 w-full rounded-xl" /><div className="mt-4 flex flex-col gap-2 sm:flex-row"><Bar className="h-12 flex-1 rounded-xl" /><Bar className="h-12 w-full rounded-xl sm:w-36" /></div></div>
      </section>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">{[0,1,2].map(i=><div key={i} className="rounded-2xl border border-white/[.07] bg-white/[.025] p-4"><Bar className="h-8 w-8 rounded-xl" /><Bar className="mt-4 h-4 w-2/3" /><Bar className="mt-2 h-3 w-full" /></div>)}</div>
    </>
  );
}

function FinderSkeleton() {
  return (
    <>
      <div className="max-w-2xl"><Bar className="h-3 w-24" /><Bar className="mt-4 h-10 w-80 max-w-full" /><Bar className="mt-3 h-4 w-full max-w-xl" /></div>
      <section className="mt-8 rounded-3xl border border-white/[.08] bg-white/[.025] p-4 sm:p-6"><Bar className="h-4 w-44" /><Bar className="mt-3 h-12 w-full rounded-xl" /><div className="mt-3 flex gap-2"><Bar className="h-11 w-32 rounded-xl" /><Bar className="h-11 w-24 rounded-xl" /></div><Bar className="mt-4 h-3 w-3/4" /></section>
      <div className="mt-8 grid gap-4 sm:grid-cols-2"><div className="h-36 rounded-2xl border border-white/[.07] bg-white/[.025] p-5"><Bar className="h-8 w-8 rounded-xl" /><Bar className="mt-4 h-4 w-2/3" /><Bar className="mt-3 h-3 w-full" /></div><div className="h-36 rounded-2xl border border-white/[.07] bg-white/[.025] p-5"><Bar className="h-8 w-8 rounded-xl" /><Bar className="mt-4 h-4 w-2/3" /><Bar className="mt-3 h-3 w-full" /></div></div>
    </>
  );
}

function RoomsSkeleton() {
  return <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]"><section className="overflow-hidden rounded-3xl border border-white/[.08] bg-white/[.025]"><div className="border-b border-white/[.07] p-5"><Bar className="h-5 w-40" /><Bar className="mt-2 h-3 w-56" /></div><div className="space-y-5 p-5">{[0,1,2,3,4].map(i=><div key={i} className="flex gap-3"><Bar className="h-9 w-9 shrink-0 rounded-full" /><div className="flex-1"><Bar className="h-3 w-28" /><Bar className="mt-2 h-3 w-4/5" /></div></div>)}</div><div className="border-t border-white/[.07] p-4"><Bar className="h-12 w-full rounded-xl" /></div></section><aside className="rounded-3xl border border-white/[.08] bg-white/[.025] p-5"><Bar className="h-4 w-28" /><Bar className="mt-5 h-20 w-full rounded-xl" /><Bar className="mt-3 h-3 w-full" /></aside></div>;
}

export function PageSkeleton() {
  const { pathname } = useLocation();
  const page = pathname.startsWith('/scripts') || pathname.startsWith('/snippets') || pathname.startsWith('/baileys')
    ? 'listing'
    : pathname.startsWith('/downloader') ? 'downloader'
    : pathname.startsWith('/amfinder') ? 'finder'
    : pathname.startsWith('/rooms') ? 'rooms'
    : pathname.startsWith('/anime') || pathname.startsWith('/aniwan') ? 'media'
    : pathname.startsWith('/marketplace') ? 'marketplace'
    : pathname.startsWith('/login') ? 'login'
    : pathname === '/' ? 'home' : 'default';

  return (
    <main className={`mx-auto w-full max-w-7xl px-4 pb-16 pt-28 sm:px-6 sm:pt-32 ${page === 'downloader' || page === 'finder' ? 'lg:px-8' : ''}`} aria-label="Memuat halaman" aria-busy="true">
      {page === 'home' ? <HomeSkeleton /> : null}
      {page === 'listing' ? <ListingSkeleton /> : null}
      {page === 'downloader' ? <DownloaderSkeleton /> : null}
      {page === 'finder' ? <FinderSkeleton /> : null}
      {page === 'rooms' ? <RoomsSkeleton /> : null}
      {page === 'media' ? <><div className="flex justify-between gap-4"><div><Bar className="h-9 w-64" /><Bar className="mt-3 h-3 w-80 max-w-full" /></div><Bar className="h-10 w-28 rounded-xl" /></div><div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{Array.from({length:10},(_,i)=><div key={i} className="overflow-hidden rounded-2xl border border-white/[.07] bg-white/[.025]"><Bar className="aspect-[2/3] w-full rounded-none" /><div className="p-3"><Bar className="h-4 w-4/5" /><Bar className="mt-2 h-3 w-2/3" /></div></div>)}</div></> : null}
      {page === 'marketplace' ? <><div><Bar className="h-9 w-64" /><Bar className="mt-3 h-3 w-80 max-w-full" /></div><div className="mt-7 grid gap-4 lg:grid-cols-[16rem_1fr]"><Bar className="h-72 rounded-2xl" /><div className="grid gap-4 sm:grid-cols-2">{[0,1,2,3].map(i=><Bar key={i} className="h-52 rounded-2xl" />)}</div></div></> : null}
      {page === 'login' ? <div className="mx-auto mt-8 max-w-md rounded-3xl border border-white/[.08] bg-white/[.025] p-6"><Bar className="mx-auto h-12 w-12 rounded-2xl" /><Bar className="mx-auto mt-5 h-7 w-40" /><Bar className="mx-auto mt-3 h-3 w-56 max-w-full" /><Bar className="mt-8 h-12 w-full rounded-xl" /><Bar className="mt-3 h-12 w-full rounded-xl" /></div> : null}
      {page === 'default' ? <><Bar className="h-10 w-64" /><Bar className="mt-3 h-4 w-96 max-w-full" /><ResourceCards count={4} /></> : null}
    </main>
  );
}

export function ResourceGridSkeleton({ count = 6 }: { count?: number }) {
  return <ResourceCards count={count} />;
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
