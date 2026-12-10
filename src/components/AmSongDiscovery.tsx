import { useState, type FormEvent } from 'react';
import { ArrowUpRight, Check, Disc3, ExternalLink, FileCode2, LoaderCircle, MessageCircle, Music2, Search, Sparkles } from 'lucide-react';
type Platform = 'tiktok' | 'youtube' | 'instagram' | 'facebook' | 'x' | 'threads' | 'capcut';
const PLATFORMS: { id: Platform; label: string }[] = [
  { id: 'tiktok', label: 'TikTok' }, { id: 'youtube', label: 'YouTube' },
  { id: 'instagram', label: 'Instagram' }, { id: 'facebook', label: 'Facebook' },
  { id: 'x', label: 'X' }, { id: 'threads', label: 'Threads' }, { id: 'capcut', label: 'CapCut' },
];
type Discovery = {
  song: string; hashtags: string[]; queried: string[];
  sources: Array<{ title: string; url: string; description: string; platform: string }>;
  videos: Array<{ title: string; url: string; platform: string; author?: string; cover?: string; stats?: { views?: number; likes?: number; comments?: number }; comments: number; replies: number; presetCount: number; message?: string }>;
  presetLinks: Array<{ url: string; type?: string; title?: string; password?: string; size?: string; ratio?: string; sourceUrl?: string; platform?: string }>;
  channelLinks: Array<{ url: string; label: string; sourceUrl: string; platform: string }>;
  otherLinks: Array<{ url: string; label: string; sourceUrl: string; platform: string }>;
  warnings: string[];\n  scan?: { candidates: number; attempted: number; failed: number; failures: Array<{ url: string; platform: string; error: string }> };
  counts: { sources: number; candidates?: number; scanned?: number; scanFailed?: number; videos: number; presets: number; comments: number; replies: number; channels: number };
};
const compact = (value?: number) => new Intl.NumberFormat('id-ID', { notation: 'compact' }).format(value || 0);
export default function AmSongDiscovery() {
  const [song, setSong] = useState('');
  const [platforms, setPlatforms] = useState<Platform[]>(PLATFORMS.map((item) => item.id));
  const [data, setData] = useState<Discovery | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setData(null);
    if (song.trim().length < 2) { setError('Masukkan nama lagu minimal 2 karakter.'); return; }
    if (!platforms.length) { setError('Pilih minimal satu platform.'); return; }
    setLoading(true);
    try {
      const response = await fetch('/api/amfinder-song-search', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ song: song.trim(), platforms }),
      });
      const payload = await response.json();
      if (!response.ok || !payload?.success || !payload?.data) throw new Error(payload?.error || 'Pencarian lagu gagal.');
      setData(payload.data as Discovery);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Pencarian gagal.'); }
    finally { setLoading(false); }
  }
  return <section className="mt-5 overflow-hidden rounded-2xl border border-white/10 bg-[#151b18] shadow-[0_18px_48px_rgba(0,0,0,.16)]">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-5 sm:px-6">
      <div><p className="font-mono text-[10px] uppercase tracking-[.18em] text-[#c6df75]">Song discovery / 01</p><h2 className="mt-1 flex items-center gap-2 text-lg font-semibold text-white"><Music2 size={18} className="text-[#c6df75]"/> Cari preset dari nama lagu</h2><p className="mt-1 max-w-xl text-xs leading-5 text-zinc-500">Cari video berdasarkan kata atau nama lagu. Hasil hanya ditampilkan jika judul/deskripsinya memuat hashtag preset Alight Motion yang ditetapkan.</p></div>
      <span className="rounded-lg border border-white/10 px-3 py-2 text-[10px] text-zinc-400">Multi-source scan</span>
    </div>
    <form onSubmit={submit} className="p-4 sm:p-5">
      <label htmlFor="am-song-search" className="mb-2 block text-xs font-medium text-zinc-300">Nama lagu / sound</label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative min-w-0 flex-1"><Disc3 size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500"/><input id="am-song-search" value={song} onChange={(event) => setSong(event.target.value)} maxLength={100} placeholder="Contoh: those, eyes, memory reboot..." className="min-h-12 w-full rounded-xl border border-white/10 bg-[#0d1111] py-3 pl-11 pr-4 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-[#c6df75]/60 focus:ring-2 focus:ring-[#c6df75]/10"/></div>
        <button type="submit" disabled={loading} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#c6df75] px-5 text-sm font-bold text-[#11150b] transition hover:bg-[#d7ee91] disabled:opacity-60">{loading ? <LoaderCircle size={17} className="animate-spin"/> : <Search size={17}/>} {loading ? 'Mencari & memindai...' : 'Cari preset'} {!loading && <ArrowUpRight size={15}/>}</button>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><p className="text-[11px] font-medium text-zinc-400">Platform pencarian</p><button type="button" onClick={() => setPlatforms(platforms.length === PLATFORMS.length ? [] : PLATFORMS.map((item) => item.id))} className="text-[11px] text-[#c6df75]">{platforms.length === PLATFORMS.length ? 'Kosongkan' : 'Pilih semua'}</button></div>
      <div className="mt-2 flex flex-wrap gap-2">{PLATFORMS.map((platform) => { const active = platforms.includes(platform.id); return <button key={platform.id} type="button" aria-pressed={active} onClick={() => setPlatforms((current) => active ? current.filter((item) => item !== platform.id) : [...current, platform.id])} className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-3.5 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c6df75] ${active ? 'border-[#c6df75]/40 bg-[#c6df75]/[.11] text-[#e2edb9]' : 'border-white/10 bg-white/[.025] text-zinc-400 hover:border-white/20 hover:text-zinc-200'}`}>{active && <Check size={12}/>} {platform.label}</button>; })}</div>
    </form>
    {loading && <div aria-live="polite" className="flex items-center gap-3 border-t border-white/10 bg-[#c6df75]/[.05] px-5 py-4 text-xs text-zinc-400"><LoaderCircle size={16} className="animate-spin text-[#c6df75]"/> Mencari video dengan hashtag preset wajib dan mencocokkan kata kunci lagu. Proses bisa membutuhkan waktu.</div>}
    {error && !loading && <p role="alert" className="mx-5 mb-5 rounded-xl border border-amber-400/20 bg-amber-400/[.05] px-4 py-3 text-xs text-amber-100/80">{error}</p>}
    {data && !loading && <div className="border-t border-white/10 p-4 sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="font-mono text-[10px] uppercase tracking-widest text-[#c6df75]">Song report</p><h3 className="mt-1 text-xl font-semibold text-white">{data.counts.presets} preset ditemukan</h3><p className="mt-1 text-xs text-zinc-500">{data.counts.videos} video dipindai · {data.counts.comments} komentar · {data.counts.replies} balasan</p></div><span className="text-[10px] text-zinc-500">{data.counts.sources} sumber ditemukan</span></div>
      <div className="mt-4 rounded-lg border border-white/10 bg-white/[.025] px-3 py-2 text-[11px] text-zinc-400">Filter preset aktif: <strong className="text-[#d7ee91]">{data.hashtags.length} hashtag</strong> · verifikasi dilakukan setelah video dipindai.</div>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">{[
        ['Kandidat', data.counts.candidates ?? data.counts.sources],
        ['Dipindai', data.counts.scanned ?? data.counts.videos],
        ['Gagal scan', data.counts.scanFailed ?? 0],
        ['Video cocok', data.counts.videos],
      ].map(([label, value]) => <div key={label} className="rounded-lg border border-white/10 bg-[#0f1511] px-3 py-2"><p className="text-[10px] text-zinc-500">{label}</p><p className="mt-1 text-sm font-semibold text-white">{value}</p></div>)}</div>
      {data.scan?.failures?.length ? <details className="mt-3 rounded-lg border border-amber-300/15 bg-amber-300/[.04] p-3"><summary className="cursor-pointer text-[11px] text-amber-100">Lihat {data.scan.failures.length} alasan scan gagal</summary><div className="mt-2 space-y-2">{data.scan.failures.map((failure, index) => <p key={failure.url + index} className="break-words text-[10px] text-zinc-400">{failure.platform}: {failure.error}</p>)}</div></details> : null}
      {data.videos.length > 0 && <div className="mt-6"><h4 className="text-xs font-semibold text-white">Video yang berhasil dipindai</h4><div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{data.videos.map((video) => <article key={video.url} className="flex min-w-0 gap-3 rounded-xl border border-white/10 bg-[#0f1511] p-3">{video.cover && <img src={video.cover} alt="" loading="lazy" className="h-20 w-24 shrink-0 rounded-lg bg-white/5 object-cover"/>}<div className="min-w-0"><p className="text-[10px] text-[#c6df75]">{video.platform}{video.author ? ' · ' + video.author : ''}</p><p className="mt-1 line-clamp-2 text-xs font-medium text-white">{video.title}</p><p className="mt-2 text-[10px] text-zinc-500">{compact(video.stats?.views)} views · {video.comments} komentar · {video.replies} balasan · {video.presetCount} preset</p><a href={video.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-[10px] text-[#c6df75]">Buka video <ExternalLink size={11}/></a></div></article>)}</div></div>}
      {data.presetLinks.length > 0 && <div className="mt-6"><h4 className="text-xs font-semibold text-white">Preset & file XML</h4><div className="mt-3 grid gap-2 sm:grid-cols-2">{data.presetLinks.map((preset) => <article key={preset.url} className="min-w-0 rounded-xl border border-[#c6df75]/20 bg-[#0f1511] p-4"><div className="flex items-center gap-2 text-[10px] text-[#d7ee91]"><FileCode2 size={13}/>{preset.type === '5mb' ? 'ALIGHT LINK' : 'XML / FILE'}</div><p className="mt-2 break-words text-xs font-semibold text-white">{preset.title || 'Alight Motion preset'}</p><p className="mt-1 break-all font-mono text-[10px] text-zinc-500">{preset.url}</p>{preset.password && <p className="mt-2 text-[10px] text-amber-200">Password: {preset.password}</p>}<a href={preset.url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-9 w-full items-center justify-center gap-2 rounded-lg bg-[#c6df75] text-xs font-bold text-[#11150b]">Buka preset <ArrowUpRight size={13}/></a><p className="mt-2 truncate text-[10px] text-zinc-500">Dari {preset.platform || 'sumber publik'}</p></article>)}</div></div>}
      {data.channelLinks.length > 0 && <div className="mt-6"><h4 className="flex items-center gap-2 text-xs font-semibold text-white"><MessageCircle size={14} className="text-[#c6df75]"/> Saluran / grup WhatsApp</h4><div className="mt-3 grid gap-2 sm:grid-cols-2">{data.channelLinks.map((link) => <a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer" className="flex min-w-0 items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#0f1511] px-3 py-3 text-xs text-zinc-300 hover:border-[#c6df75]/30"><span className="min-w-0"><span className="block font-medium">WhatsApp · {link.platform}</span><span className="mt-1 block truncate font-mono text-[10px] text-zinc-500">{link.url}</span></span><ExternalLink size={13}/></a>)}</div></div>}
      {data.otherLinks.length > 0 && <div className="mt-6"><h4 className="text-xs font-semibold text-white">Link pendukung & bio</h4><div className="mt-3 flex flex-wrap gap-2">{data.otherLinks.map((link) => <a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-[10px] text-zinc-400"><span>{link.label}</span><span className="max-w-48 truncate font-mono">{link.url}</span><ExternalLink size={11}/></a>)}</div></div>}
      {data.warnings.map((warning) => <p key={warning} className="mt-4 text-[10px] leading-5 text-amber-200/70">{warning}</p>)}
    </div>}
  </section>;
}
