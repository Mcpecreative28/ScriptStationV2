import { Link } from 'react-router-dom';
import { ArrowLeft, Home, Search } from 'lucide-react';
import Shell from '../components/Shell';

export default function Placeholder({ title }: { title: string }) {
  return (
    <Shell>
      <main className="mx-auto flex min-h-[70svh] w-full max-w-5xl items-center px-4 pb-16 pt-32 sm:px-6">
        <section className="glass w-full overflow-hidden rounded-3xl p-6 sm:p-10">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-200/70">
            404 · Halaman tidak ditemukan
          </p>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-5xl">
            {title}
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-7 text-zinc-400">
            Alamat yang kamu buka tidak tersedia atau sudah dipindahkan.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              to="/"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200"
            >
              <Home size={16} />
              Kembali ke Home
            </Link>
            <Link
              to="/search"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm font-semibold text-zinc-200 transition hover:bg-white/[0.08]"
            >
              <Search size={16} />
              Cari resource
            </Link>
          </div>
        </section>
      </main>
    </Shell>
  );
}
