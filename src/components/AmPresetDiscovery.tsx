import { useState, type FormEvent } from 'react';
import { ArrowUpRight, Check, Globe2, LoaderCircle, Search, Sparkles } from 'lucide-react';

const PLATFORMS = [
  { id: 'tiktok', label: 'TikTok' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'facebook', label: 'Facebook' },
  { id: 'x', label: 'X' },
  { id: 'threads', label: 'Threads' },
  { id: 'capcut', label: 'CapCut' },
] as const;

type Platform = (typeof PLATFORMS)[number]['id'];
type Source = { title: string; url: string; description: string; platform: string; inspected?: boolean };
type Preset = { title?: string; type?: string; url: string; sourceUrl?: string; platform?: string; password?: string; ratio?: string; size?: string };
type DiscoveryData = {
  query: string;
  queried: string[];
  sources: Source[];
  presetLinks: Preset[];
  warnings: string[];
  counts: { sources: number; presets: number; inspected: number };
};

export default function AmPresetDiscovery() {
  const [query, setQuery] = useState('');
  const [platforms, setPlatforms] = useState<Platform[]>(PLATFORMS.map((item) => item.id));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState<DiscoveryData | null>(null);

  function togglePlatform(platform: Platform) {
    setPlatforms((current) => current.includes(platform)
      ? current.filter((item) => item !== platform)
      : [...current, platform]);
  }

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const term = query.trim();
    setError('');
    setData(null);
    if (term.length < 2) {
      setError('Masukkan minimal 2 karakter untuk memulai pencarian.');
      return;
    }
    if (platforms.length === 0) {
      setError('Pilih setidaknya satu platform.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/amfinder-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ query: term, platforms }),
      });
      const payload = await response.json();
      if (!response.ok || !payload?.success || !payload?.data) {
        throw new Error(payload?.error || 'Pencarian belum dapat diproses.');
      }
      setData(payload.data as DiscoveryData);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Terjadi gangguan saat mencari preset.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="mt-8 overflow-hidden rounded-2xl border border-white/10 bg-[#151b18]">
      <div className="flex flex-col gap-3 border-b border-white/10 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[.18em] text-[#c6df75]">Public discovery / 02</p>
          <h2 className="mt-1 text-lg font-semibold text-white">Cari preset dari kata kunci</h2>
          <p className="mt-1 max-w-xl text-xs leading-5 text-zinc-500">Temukan posting publik yang terindeks di berbagai platform, lalu periksa tautan preset yang dapat diakses.</p>
        </div>
        <span className="inline-flex w-fit items-center gap-2 rounded-lg border border-[#c6df75]/20 bg-[#c6df75]/[.06] px-3 py-2 text-[10px] font-medium text-[#d7ee91]"><Globe2 size={13}/> Multi-platform index</span>
      </div>

      <form onSubmit={search} className="p-5 sm:p-6">
        <label htmlFor="amfinder-query" className="mb-2 block text-xs font-medium text-zinc-300">Kata kunci, gaya edit, lagu, kreator, atau istilah preset</label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative min-w-0 flex-1">
            <Search size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500"/>
            <input id="amfinder-query" value={query} onChange={(event) => setQuery(event.target.value)} maxLength={100} placeholder="Contoh: velocity shake, jedag jedug, xml anime..." className="min-h-12 w-full rounded-xl border border-white/10 bg-[#0d1111] py-3 pl-11 pr-4 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-[#c6df75]/60 focus:ring-2 focus:ring-[#c6df75]/10"/>
          </div>
          <button type="submit" disabled={loading} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#c6df75] px-5 text-sm font-bold text-[#11150b] transition hover:bg-[#d7ee91] disabled:cursor-wait disabled:opacity-60">
            {loading ? <LoaderCircle size={17} className="animate-spin"/> : <Sparkles size={17}/>}
            {loading ? 'Mencari...' : 'Cari preset'}
            {!loading && <ArrowUpRight size={15}/>}
          </button>
        </div>

        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between gap-3">
            <p className="text-[11px] font-medium text-zinc-400">Platform yang dicari</p>
            <button type="button" onClick={() => setPlatforms(platforms.length === PLATFORMS.length ? [] : PLATFORMS.map((item) => item.id))} className="text-[11px] font-medium text-[#c6df75] hover:text-[#e2edb9]">{platforms.length === PLATFORMS.length ? 'Kosongkan' : 'Pilih semua'}</button>
          </div>
          <div className="flex flex-wrap gap-2">
            {PLATFORMS.map((platform) => {
              const selected = platforms.includes(platform.id);
              return <button key={platform.id} type="button" aria-pressed={selected} onClick={() => togglePlatform(platform.id)} className={`inline-flex min-h-9 items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition ${selected ? 'border-[#c6df75]/35 bg-[#c6df75]/[.09] text-[#e2edb9]' : 'border-white/10 bg-white/[.025] text-zinc-500 hover:border-white/20 hover:text-zinc-300'}`}>{selected && <Check size={12}/>} {platform.label}</button>;
            })}
          </div>
        </div>
      </form>

      {loading && <div aria-live="polite" className="flex items-center gap-3 border-t border-white/10 bg-[#c6df75]/[.035] px-5 py-4 text-xs text-zinc-400"><LoaderCircle size={16} className="animate-spin text-[#c6df75]"/> Menelusuri indeks publik dan memeriksa sumber yang ditemukan...</div>}
      {error && !loading && <div role="alert" className="mx-5 mb-5 rounded-xl border border-amber-400/20 bg-amber-400/[.05] px-4 py-3 text-xs leading-5 text-amber-100/80 sm:mx-6">{error}</div>}

      {data && !loading && <div className="border-t border-white/10 p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><p className="font-mono text-[10px] uppercase tracking-widest text-[#c6df75]">Discovery report</p><h3 className="mt-1 text-xl font-semibold text-white">{data.counts.presets} preset ditemukan</h3><p className="mt-1 text-xs text-zinc-500">{data.counts.sources} halaman publik · {data.counts.inspected} sumber diperiksa lebih lanjut</p></div>
          <span className="rounded-lg border border-white/10 px-3 py-2 text-[10px] text-zinc-400">{data.queried.length} platform dicari</span>
        </div>

        {data.presetLinks.length > 0 ? <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {data.presetLinks.map((preset, index) => <article key={preset.url} className="min-w-0 rounded-xl border border-[#c6df75]/20 bg-[#0f1511] p-4">
            <div className="flex items-center justify-between gap-2"><span className="rounded-md bg-[#c6df75]/10 px-2 py-1 font-mono text-[9px] text-[#d7ee91]">{(preset.type || 'preset').toUpperCase()}</span><span className="text-[10px] text-zinc-500">{preset.platform || 'Sumber publik'}</span></div>
            <h4 className="mt-3 break-words text-sm font-semibold text-white">{preset.title || `Preset Alight Motion #${index + 1}`}</h4>
            <p className="mt-1 break-all font-mono text-[10px] text-zinc-500">{preset.url}</p>
            {preset.password && <p className="mt-2 rounded-md bg-amber-400/[.06] px-2 py-1.5 font-mono text-xs text-amber-200">Password: {preset.password}</p>}
            <a href={preset.url} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex min-h-9 w-full items-center justify-center gap-2 rounded-lg bg-[#c6df75] px-3 text-xs font-bold text-[#11150b] hover:bg-[#d7ee91]">Buka preset <ArrowUpRight size={13}/></a>
            {preset.sourceUrl && <a href={preset.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-2 block truncate text-center text-[10px] text-zinc-500 hover:text-[#c6df75]">Lihat sumber asal</a>}
          </article>)}
        </div> : <div className="mt-5 rounded-xl border border-white/10 bg-[#0f1511] p-4 text-xs leading-5 text-zinc-400">Belum ada tautan preset yang bisa diverifikasi dari hasil indeks ini. Coba kata kunci atau platform lain. Hasil pencarian publik tidak selalu memuat komentar atau bio yang tidak diindeks.</div>}

        {data.sources.length > 0 && <div className="mt-6">
          <h4 className="text-xs font-semibold text-white">Halaman publik yang ditemukan</h4>
          <div className="mt-3 grid gap-2">
            {data.sources.slice(0, 12).map((source) => <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer" className="flex min-w-0 items-start justify-between gap-3 rounded-lg border border-white/10 bg-white/[.02] p-3 transition hover:border-[#c6df75]/25 hover:bg-white/[.04]">
              <span className="min-w-0"><span className="block truncate text-xs font-medium text-zinc-200">{source.title || source.url}</span><span className="mt-1 block text-[10px] text-zinc-500">{source.platform}{source.inspected ? ' · diperiksa' : ' · indeks publik'}</span><span className="mt-1 block line-clamp-2 text-[11px] leading-5 text-zinc-500">{source.description}</span></span>
              <ArrowUpRight size={14} className="mt-0.5 shrink-0 text-zinc-500"/>
            </a>)}
          </div>
        </div>}
        {data.warnings.length > 0 && <ul className="mt-4 space-y-1 border-t border-white/10 pt-3">{data.warnings.map((warning) => <li key={warning} className="text-[10px] leading-5 text-amber-200/70">• {warning}</li>)}</ul>}
      </div>}
    </section>
  );
}
