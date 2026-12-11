import { useState, type FormEvent } from 'react';
import { ArrowUpRight, Check, CheckCircle2, CircleAlert, Clipboard, Disc3, ExternalLink, FileCode2, Film, LoaderCircle, MessageCircle, Music2, Search, SlidersHorizontal, Sparkles } from 'lucide-react';

type Platform = 'tiktok' | 'youtube' | 'instagram' | 'facebook' | 'x' | 'threads' | 'bluesky' | 'mastodon' | 'snapchat' | 'kwai' | 'twitch' | 'vimeo';
const PLATFORMS: { id: Platform; label: string; group: string }[] = [
  { id: 'tiktok', label: 'TikTok', group: 'Video' }, { id: 'youtube', label: 'YouTube', group: 'Video' },
  { id: 'instagram', label: 'Instagram', group: 'Video' }, { id: 'facebook', label: 'Facebook', group: 'Social' },
  { id: 'x', label: 'X', group: 'Social' }, { id: 'threads', label: 'Threads', group: 'Social' },
  { id: 'bluesky', label: 'Bluesky', group: 'Social' }, { id: 'mastodon', label: 'Mastodon', group: 'Social' },
  { id: 'snapchat', label: 'Snapchat', group: 'Video' }, { id: 'kwai', label: 'Kwai', group: 'Video' },
  { id: 'twitch', label: 'Twitch', group: 'Video' }, { id: 'vimeo', label: 'Vimeo', group: 'Video' },
];
const PRIMARY_PLATFORMS = new Set<Platform>(['tiktok', 'youtube', 'instagram', 'facebook', 'x', 'threads']);
const SUGGESTIONS = ['Those Eyes', 'Memory Reboot', 'Merry Christmas', 'Another Love'];
type Discovery = {
  song: string; hashtags: string[]; queried: string[];
  platformCapabilities?: Array<{ id: string; label: string; search: string; scan: string; level: 'deep' | 'partial' | 'metadata'; searchStatus: 'unavailable' | 'results' | 'no-results'; scanStatus?: 'failed' | 'scanned' | 'candidate-only' | 'no-candidate' }>;
  sources: Array<{ title: string; url: string; description: string; platform: string }>;
  videos: Array<{ title: string; url: string; platform: string; author?: string; cover?: string; stats?: { views?: number; likes?: number; comments?: number }; comments: number; replies: number; presetCount: number; message?: string; evidence?: string[] }>;
  presetLinks: Array<{ url: string; type?: string; title?: string; password?: string; size?: string; ratio?: string; sourceUrl?: string; platform?: string }>;
  channelLinks: Array<{ url: string; label: string; sourceUrl: string; platform: string }>;
  otherLinks: Array<{ url: string; label: string; sourceUrl: string; platform: string }>;
  warnings: string[];
  scan?: { candidates: number; attempted: number; failed: number; failures: Array<{ url: string; platform: string; error: string }> };
  counts: { sources: number; candidates?: number; scanned?: number; scanFailed?: number; videos: number; presets: number; comments: number; replies: number; channels: number };
};
type Tab = 'videos' | 'presets' | 'links';
function getVideoEmbedUrl(value: string): string | null {
  try {
    const url = new URL(value);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    const yt = url.searchParams.get('v') || url.pathname.match(/(?:shorts|embed)\/([\w-]{11})/)?.[1] || (host === 'youtu.be' ? url.pathname.slice(1) : '');
    if ((host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtu.be') && /^[\w-]{11}$/.test(yt)) return `https://www.youtube-nocookie.com/embed/${yt}`;
    if (host === 'vimeo.com' || host === 'player.vimeo.com') { const id = url.pathname.split('/').filter(Boolean).pop(); if (id && /^\d+$/.test(id)) return `https://player.vimeo.com/video/${id}`; }
    if (host === 'tiktok.com' || host.endsWith('.tiktok.com')) { const id = url.pathname.match(/\/video\/(\d+)/)?.[1]; if (id) return `https://www.tiktok.com/player/v1/${id}?controls=1&description=1`; }
    if (host === 'instagram.com' || host === 'instagr.am') { const match = url.pathname.match(/\/(?:reel|p|tv)\/([\w-]+)/); if (match) return `https://www.instagram.com/p/${match[1]}/embed`; }
    if (host === 'facebook.com' || host.endsWith('.facebook.com') || host === 'fb.watch') return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(value)}&show_text=false&width=560`;
  } catch {}
  return null;
}
const compact = (value?: number) => new Intl.NumberFormat('id-ID', { notation: 'compact' }).format(value || 0);

export default function AmSongDiscovery() {
  const [song, setSong] = useState('');
  const [platforms, setPlatforms] = useState<Platform[]>(PLATFORMS.map((item) => item.id));
  const [data, setData] = useState<Discovery | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('videos');
  const [copied, setCopied] = useState('');
  const [activeVideo, setActiveVideo] = useState('');

  async function copyLink(url: string) {
    try { await navigator.clipboard.writeText(url); setCopied(url); window.setTimeout(() => setCopied(''), 1600); }
    catch { setError('Browser tidak mengizinkan salin otomatis. Tekan lama tautan untuk menyalinnya.'); }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setData(null);
    if (song.trim().length < 2) { setError('Masukkan nama lagu minimal 2 karakter.'); return; }
    if (!platforms.length) { setError('Pilih minimal satu platform.'); return; }
    setLoading(true);
    try {
      const response = await fetch('/api/amfinder-song-search', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ song: song.trim(), platforms }) });
      const raw = await response.text();
      let payload: { success?: boolean; data?: Discovery; error?: string };
      try { payload = JSON.parse(raw); } catch { throw new Error(response.status === 504 ? 'Pencarian melewati batas waktu server. Coba kurangi platform.' : 'Respons server tidak dapat dibaca.'); }
      if (!response.ok || !payload?.success || !payload?.data) throw new Error(payload?.error || 'Pencarian lagu gagal.');
      setData(payload.data);
      setTab(payload.data.videos.length ? 'videos' : payload.data.presetLinks.length ? 'presets' : 'links');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Pencarian gagal.'); }
    finally { setLoading(false); }
  }

  const links = data ? [...data.channelLinks, ...data.otherLinks] : [];
  return <section className="ss-am-discovery overflow-hidden bg-transparent">
    <header className="relative overflow-hidden border-b border-white/10 px-4 py-4 sm:px-5 sm:py-5">
      <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-[#c6df75]/[.07] blur-3xl" />
      <div className="relative flex items-start justify-between gap-4">
        <div><p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[.2em] text-[#c6df75]"><span className="h-1.5 w-1.5 rounded-full bg-[#c6df75] shadow-[0_0_12px_#c6df75]"/> Discovery engine / 01</p>
          <h2 className="mt-2 flex items-center gap-2 text-xl font-semibold tracking-tight text-white sm:text-2xl"><Music2 size={21} className="text-[#c6df75]"/> Cari preset dari lagu</h2>
          <p className="mt-2 max-w-2xl text-xs leading-6 text-zinc-400 sm:text-sm">Cari memakai judul lagu, potongan lirik, atau nama sound. Setiap kandidat diperiksa lagi untuk memastikan ada bukti preset Alight Motion.</p>
        </div><div className="hidden rounded-2xl border border-[#c6df75]/20 bg-[#c6df75]/[.06] p-3 sm:block"><Disc3 size={27} className="text-[#c6df75]"/></div>
      </div>
    </header>
    <form onSubmit={submit} className="space-y-4 p-4 sm:p-5">
      <div><label htmlFor="am-song-search" className="mb-2 block text-xs font-semibold text-zinc-300">Kata kunci pencarian</label>
        <div className="flex flex-col gap-2 sm:flex-row"><div className="relative min-w-0 flex-1"><Search size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500"/><input id="am-song-search" value={song} onChange={(event) => setSong(event.target.value)} maxLength={100} placeholder="Contoh: those eyes, memory reboot..." className="min-h-12 w-full rounded-xl border border-white/10 bg-[#0b100d] py-3 pl-11 pr-4 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-[#c6df75]/60 focus:ring-2 focus:ring-[#c6df75]/10"/></div>
          <button type="submit" disabled={loading} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#c6df75] px-6 text-sm font-bold text-[#11150b] transition hover:bg-[#d7ee91] active:scale-[.99] disabled:cursor-wait disabled:opacity-60">{loading ? <LoaderCircle size={17} className="animate-spin"/> : <Sparkles size={17}/>} {loading ? 'Menelusuri...' : 'Cari preset'} {!loading && <ArrowUpRight size={15}/>}</button>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2"><span className="mr-1 text-[10px] text-zinc-500">Coba:</span>{SUGGESTIONS.map((value) => <button key={value} type="button" onClick={() => setSong(value)} className="rounded-full border border-white/10 px-3 py-1.5 text-[10px] text-zinc-400 transition hover:border-[#c6df75]/40 hover:text-[#e1efb7]">{value}</button>)}</div>
      </div>
      <div className="rounded-xl border border-white/[.07] bg-[#0c110e] p-3">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><span className="flex items-center gap-2 text-xs font-semibold text-zinc-300"><SlidersHorizontal size={14} className="text-[#c6df75]"/> Platform sumber</span><div className="flex items-center gap-3 text-[10px]"><span className="text-zinc-500">{platforms.length}/{PLATFORMS.length} aktif</span><button type="button" onClick={() => setPlatforms(platforms.length === PLATFORMS.length ? [] : PLATFORMS.map((item) => item.id))} className="font-semibold text-[#c6df75]">{platforms.length === PLATFORMS.length ? 'Hapus semua' : 'Pilih semua'}</button></div></div>
        <div className="flex flex-wrap gap-2">{PLATFORMS.filter((platform) => PRIMARY_PLATFORMS.has(platform.id)).map((platform) => { const active = platforms.includes(platform.id); return <button key={platform.id} type="button" aria-pressed={active} onClick={() => setPlatforms((current) => active ? current.filter((item) => item !== platform.id) : [...current, platform.id])} className={"inline-flex min-h-9 items-center gap-2 rounded-lg border px-3 text-xs font-medium " + (active ? "border-[#c6df75]/35 bg-[#c6df75]/[.1] text-[#e1efb7]" : "border-white/10 bg-white/[.02] text-zinc-500")}>{active ? <Check size={12}/> : null}{platform.label}</button>; })}</div>
        <details className="mt-3 rounded-lg border border-white/[.06] px-3 py-2.5">
          <summary className="cursor-pointer text-[11px] font-medium text-zinc-400">Platform lainnya (6)</summary>
          <div className="mt-3 flex flex-wrap gap-2">{PLATFORMS.filter((platform) => !PRIMARY_PLATFORMS.has(platform.id)).map((platform) => { const active = platforms.includes(platform.id); return <button key={platform.id} type="button" aria-pressed={active} onClick={() => setPlatforms((current) => active ? current.filter((item) => item !== platform.id) : [...current, platform.id])} className={"inline-flex min-h-9 items-center gap-2 rounded-lg border px-3 text-xs font-medium " + (active ? "border-[#c6df75]/35 bg-[#c6df75]/[.1] text-[#e1efb7]" : "border-white/10 bg-white/[.02] text-zinc-500")}>{active ? <Check size={12}/> : null}{platform.label}</button>; })}</div>
        </details>
        <p className="mt-3 text-[10px] leading-5 text-zinc-600">TikTok, YouTube, dan Bluesky memakai pencarian langsung. Platform lain memanfaatkan indeks web publik. Kedalaman scan mengikuti data yang benar-benar dibuka platform; tidak ada bypass login, CAPTCHA, atau konten privat.</p>
      </div>
    </form>
    {loading && <div aria-live="polite" className="border-t border-white/10 bg-[#c6df75]/[.035] px-4 py-4 sm:px-5"><div className="flex items-center gap-3"><span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#c6df75]/10"><LoaderCircle size={18} className="motion-safe:animate-spin text-[#c6df75]"/><span className="absolute inset-0 motion-safe:animate-ping rounded-xl border border-[#c6df75]/20"/></span><div><p className="text-xs font-semibold text-white">Sedang mencari di platform terpilih</p><p className="mt-1 text-[10px] text-zinc-500">Mengumpulkan video, memeriksa metadata, lalu mencari bukti preset.</p></div></div><div className="mt-4 grid grid-cols-3 gap-2" aria-hidden="true">{[0,1,2].map((item)=><div key={item} className="h-14 motion-safe:animate-pulse rounded-lg border border-white/[.06] bg-white/[.025]"/>)}</div><div className="mt-3 h-1 overflow-hidden rounded-full bg-white/[.07]"><div className="h-full w-1/3 motion-safe:animate-pulse rounded-full bg-[#c6df75]"/></div></div>}
    {error && !loading && <div role="alert" className="mx-4 mb-4 flex items-start gap-2 rounded-xl border border-amber-300/20 bg-amber-300/[.05] p-3.5 text-xs leading-5 text-amber-100/85 sm:mx-6"><CircleAlert size={15} className="mt-0.5 shrink-0"/>{error}</div>}
    {data && !loading && <div className="border-t border-white/10 p-4 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="font-mono text-[10px] uppercase tracking-[.18em] text-[#c6df75]">Discovery report</p><h3 className="mt-1 text-xl font-semibold tracking-tight text-white">{data.counts.videos} video cocok · {data.counts.presets} preset</h3><p className="mt-1 text-[11px] text-zinc-500">Kata kunci: “{data.song}” · {data.queried.join(', ')}</p></div><span className="rounded-lg border border-white/10 px-3 py-2 text-[10px] text-zinc-400">{data.counts.sources} kandidat ditemukan</span></div>
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">{[['Kandidat', data.counts.candidates ?? data.counts.sources], ['Berhasil dipindai', data.counts.scanned ?? 0], ['Gagal dipindai', data.counts.scanFailed ?? data.scan?.failed ?? 0], ['Video cocok', data.counts.videos]].map(([label, value]) => <div key={label} className="rounded-xl border border-white/[.08] bg-[#0b100d] p-3"><p className="text-[10px] text-zinc-500">{label}</p><p className="mt-1 text-xl font-semibold tabular-nums text-white">{value}</p></div>)}</div>
      <details className="mt-3 rounded-lg border border-white/[.06] px-3 py-2"><summary className="cursor-pointer text-[10px] font-medium text-zinc-500">Hashtag yang diperiksa ({data.hashtags.length})</summary><div className="mt-3 flex flex-wrap gap-1.5">{data.hashtags.map((tag) => <span key={tag} className="rounded-md bg-white/[.035] px-2 py-1 font-mono text-[9px] text-zinc-500">{tag}</span>)}</div></details>
      {data.platformCapabilities?.length ? <details className="mt-4 rounded-xl border border-white/[.08] bg-[#0b100d] p-3.5 sm:p-4">
        <summary className="cursor-pointer text-xs font-semibold text-zinc-200">Status tiap platform <span className="ml-1 font-normal text-zinc-500">{data.platformCapabilities.filter((item) => item.searchStatus === 'results').length}/{data.platformCapabilities.length} ada hasil</span></summary><p className="mt-2 text-[10px] text-zinc-600">Rincian status pencarian dan kedalaman pemindaian.</p>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{data.platformCapabilities.map((item) => <div key={item.id} className="min-w-0 rounded-lg border border-white/[.06] bg-white/[.018] p-3">
          <div className="flex items-center justify-between gap-2"><span className="truncate text-[11px] font-semibold text-zinc-200">{item.label}</span><span className={`shrink-0 rounded-full px-2 py-1 text-[8px] font-semibold uppercase tracking-wider ${item.searchStatus === 'results' ? 'bg-emerald-400/10 text-emerald-200' : item.searchStatus === 'unavailable' ? 'bg-amber-300/10 text-amber-200' : 'bg-white/[.05] text-zinc-500'}`}>{item.searchStatus === 'results' ? 'Results' : item.searchStatus === 'unavailable' ? 'Unavailable' : 'No result'}</span></div>
          <p className="mt-2 text-[9px] leading-4 text-zinc-500">{item.search}</p><p className="mt-1 text-[9px] leading-4 text-zinc-600">{item.scan}</p>
          <p className="mt-2 text-[8px] font-semibold uppercase tracking-wider text-zinc-500">Scan: {item.scanStatus === 'scanned' ? 'completed' : item.scanStatus === 'failed' ? 'failed' : item.scanStatus === 'candidate-only' ? 'not scanned / limit' : 'no candidate'}</p>
        </div>)}</div>
      </details> : null}
      {data.scan?.failures?.length ? <details className="mt-4 rounded-xl border border-amber-300/15 bg-amber-300/[.035] p-3"><summary className="cursor-pointer text-[11px] font-medium text-amber-100">Detail {data.scan.failures.length} kegagalan pemindaian</summary><div className="mt-3 space-y-2">{data.scan.failures.map((failure, index) => <div key={failure.url + index} className="border-t border-white/[.06] pt-2"><p className="text-[10px] text-zinc-300">{failure.platform}</p><p className="mt-1 break-words text-[10px] text-zinc-500">{failure.error}</p></div>)}</div></details> : null}
      <div className="mt-6 flex gap-1 border-b border-white/10">{([['videos', 'Video cocok', data.videos.length], ['presets', 'Preset / XML', data.presetLinks.length], ['links', 'Link lain', links.length]] as [Tab, string, number][]).map(([id, label, count]) => <button key={id} type="button" onClick={() => setTab(id)} className={`-mb-px border-b-2 px-3 py-3 text-[11px] font-semibold transition ${tab === id ? 'border-[#c6df75] text-[#e1efb7]' : 'border-transparent text-zinc-500 hover:text-zinc-300'}`}>{label}<span className="ml-1.5 text-[9px] opacity-60">{count}</span></button>)}</div>
      {tab === 'videos' && <div className="grid gap-3 pt-4 sm:grid-cols-2 xl:grid-cols-3">{data.videos.length ? data.videos.map((video) => <article key={video.url} className="overflow-hidden rounded-xl border border-white/[.08] bg-[#0c110e] transition hover:border-[#c6df75]/25">{video.cover ? <a href={video.url} target="_blank" rel="noopener noreferrer" className="block aspect-video overflow-hidden bg-white/[.03]"><img src={video.cover} alt="" loading="lazy" className="h-full w-full object-cover transition duration-300 hover:scale-[1.025]"/></a> : <div className="grid aspect-video place-items-center bg-white/[.025]"><Film size={28} className="text-zinc-700"/></div>}<div className="p-3.5"><div className="flex items-center justify-between gap-2"><span className="text-[10px] font-semibold text-[#c6df75]">{video.platform}</span><span className="text-[9px] text-zinc-600">{video.presetCount} tautan preset</span></div><h4 className="mt-2 line-clamp-2 text-xs font-semibold leading-5 text-white">{video.title}</h4><p className="mt-1 truncate text-[10px] text-zinc-500">{video.author || 'Kreator tidak diketahui'}</p><div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[9px] text-zinc-600"><span>{compact(video.stats?.views)} views</span><span>{video.comments} komentar</span><span>{video.replies} balasan</span></div>{video.evidence?.length ? <p className="mt-2 line-clamp-2 text-[9px] text-[#c6df75]/80">Bukti: {video.evidence.join(' · ')}</p> : null}<div className="mt-3 flex gap-2"><button type="button" disabled={!getVideoEmbedUrl(video.url)} onClick={() => setActiveVideo((current) => current === video.url ? '' : video.url)} className="inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#c6df75] px-3 text-[10px] font-bold text-[#11150b] disabled:cursor-not-allowed disabled:opacity-40"><Film size={12}/>{activeVideo === video.url ? 'Tutup player' : 'Tonton di sini'}</button><a href={video.url} target="_blank" rel="noopener noreferrer" aria-label="Buka sumber video" className="inline-flex min-h-9 items-center justify-center rounded-lg border border-white/10 px-3 text-zinc-400 hover:text-white"><ExternalLink size={12}/></a></div>{activeVideo === video.url && getVideoEmbedUrl(video.url) && <div className="mt-3 overflow-hidden rounded-lg border border-white/10 bg-black"><div className={/tiktok|instagram/i.test(video.platform) ? 'aspect-[9/16] max-h-[520px]' : 'aspect-video'}><iframe src={getVideoEmbedUrl(video.url)!} title={video.title || 'Video hasil pencarian'} className="h-full w-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen loading="lazy" referrerPolicy="strict-origin-when-cross-origin"/></div></div>}</div></article>) : <Empty text="Belum ada video yang lolos verifikasi hashtag atau tautan preset."/>}</div>}
      {tab === 'presets' && <div className="grid gap-2 pt-4 sm:grid-cols-2">{data.presetLinks.length ? data.presetLinks.map((preset) => <article key={preset.url} className="min-w-0 rounded-xl border border-[#c6df75]/20 bg-[#0c110e] p-4"><div className="flex items-center justify-between gap-2"><span className="flex items-center gap-2 text-[10px] font-semibold text-[#d7ee91]"><FileCode2 size={14}/>{preset.type === '5mb' ? 'ALIGHT LINK' : 'XML / FILE'}</span><button type="button" onClick={() => copyLink(preset.url)} className="rounded-md p-2 text-zinc-500 hover:bg-white/[.06] hover:text-white" aria-label="Salin tautan">{copied === preset.url ? <CheckCircle2 size={14}/> : <Clipboard size={14}/>}</button></div><p className="mt-2 break-words text-xs font-semibold text-white">{preset.title || 'Alight Motion preset'}</p><p className="mt-1 break-all font-mono text-[10px] text-zinc-500">{preset.url}</p>{preset.password && <p className="mt-2 text-[10px] text-amber-200">Password: {preset.password}</p>}<a href={preset.url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-9 w-full items-center justify-center gap-2 rounded-lg bg-[#c6df75] text-xs font-bold text-[#11150b]">Buka preset <ArrowUpRight size={13}/></a><p className="mt-2 text-[9px] text-zinc-600">Dari {preset.platform || 'sumber publik'}</p></article>) : <Empty text="Belum ada tautan preset/XML yang berhasil diekstrak."/>}</div>}
      {tab === 'links' && <div className="space-y-2 pt-4">{links.length ? links.map((link) => <div key={link.url} className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-white/[.08] bg-[#0c110e] p-3"><div className="min-w-0"><p className="text-[10px] font-semibold text-zinc-300">{link.label} · {link.platform}</p><p className="mt-1 truncate font-mono text-[10px] text-zinc-600">{link.url}</p></div><div className="flex shrink-0 gap-1"><button type="button" onClick={() => copyLink(link.url)} className="rounded-lg p-2 text-zinc-500 hover:bg-white/[.06] hover:text-white" aria-label="Salin tautan"><Clipboard size={13}/></button><a href={link.url} target="_blank" rel="noopener noreferrer" className="rounded-lg p-2 text-zinc-500 hover:bg-white/[.06] hover:text-white" aria-label="Buka tautan"><ExternalLink size={13}/></a></div></div>) : <Empty text="Tidak ada tautan tambahan yang terdeteksi."/>}</div>}
      {data.warnings.map((warning) => <p key={warning} className="mt-4 text-[10px] leading-5 text-amber-200/65">{warning}</p>)}
    </div>}
  </section>;
}
function Empty({ text }: { text: string }) { return <div className="col-span-full rounded-xl border border-dashed border-white/10 px-4 py-10 text-center text-xs text-zinc-500">{text}</div>; }
