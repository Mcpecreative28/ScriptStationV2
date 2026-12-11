import { useState, type FormEvent } from 'react';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileCode2,
  Film,
  Link2,
  LoaderCircle,
  RotateCcw,
  Sparkles,
  TriangleAlert,
} from 'lucide-react';
import Shell from '../components/Shell';
import AmSongDiscovery from '../components/AmSongDiscovery';

type Preset = {
  type?: string;
  title?: string;
  url: string;
  size?: string;
  ratio?: string;
  password?: string;
  detail?: string;
  pinned?: boolean;
  byAuthor?: boolean;
};

type ScanStage = {
  stage: string;
  status: 'done' | 'partial' | 'error';
  detail: string;
};

type FinderResult = {
  found: boolean;
  totalPresets: number;
  platform: string;
  author?: string;
  videoUrl?: string;
  video?: {
    id?: string;
    title?: string;
    cover?: string;
    url?: string;
    duration?: number;
    stats?: {
      views?: number;
      likes?: number;
      comments?: number;
      shares?: number;
    };
  };
  scan?: {
    comments?: number;
    replies?: number;
    commentPages?: number;
    incomplete?: boolean;
    error?: string;
    stages?: ScanStage[];
  };
  presetLinks: Preset[];
  message?: string;
  otherLinks?: Array<{
    url: string;
    origin?: string;
  }>;
};

type ApiResponse = {
  success?: boolean;
  status?: boolean;
  error?: string;
  message?: string;
  data?: FinderResult;
  result?: FinderResult;
};

function validUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function getVideoEmbedUrl(value?: string): string | null {
  if (!value) return null;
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

function platformLabel(value?: string): string {
  const labels: Record<string, string> = {
    tiktok: 'TikTok',
    youtube: 'YouTube',
    instagram: 'Instagram',
    direct: 'Tautan Langsung',
    facebook: 'Facebook',
    twitter: 'X / Twitter',
    x: 'X',
    reddit: 'Reddit',
    telegram: 'Telegram',
    pinterest: 'Pinterest',
    bluesky: 'Bluesky',
    mastodon: 'Mastodon',
    linkedin: 'LinkedIn',
    snapchat: 'Snapchat',
    kwai: 'Kwai',
    twitch: 'Twitch',
    vimeo: 'Vimeo',
    threads: 'Threads',
    capcut: 'CapCut',
    general: 'Sumber Eksternal',
  };

  return labels[(value || '').toLowerCase()] || value || 'Sumber';
}

function hostLabel(value: string): string {
  try {
    return new URL(value).hostname.replace(/^www\./, '');
  } catch {
    return 'Tautan preset';
  }
}

function presetType(value?: string): string {
  const type = (value || '').toLowerCase();
  if (type === '5mb') return 'ALIGHT LINK 5MB';
  if (type === 'xml') return 'XML DRIVE / FILE';
  return type ? type.toUpperCase() : 'PRESET';
}

function formatCompactNumber(num?: number): string {
  if (!num || Number.isNaN(num)) return '0';
  return new Intl.NumberFormat('id-ID', { notation: 'compact' }).format(num);
}

/**
 * Emblem Kustom AM Finder:
 * Lensa Kaca Pembesar Berefraksi dengan Logo Gelombang Alight Motion di Dalamnya
 */
function AmFinderLensEmblem({ active = false }: { active?: boolean }) {
  return (
    <div className="relative flex h-14 w-14 items-center justify-center">
      <div
        className={`absolute inset-0 rounded-[26px] bg-gradient-to-br from-[#39ff78]/30 via-[#0b8a39]/15 to-transparent blur-xl transition-opacity duration-700 ${
          active ? 'opacity-100 scale-110' : 'opacity-65'
        }`}
      />
      <div className="relative flex h-[54px] w-[54px] items-center justify-center rounded-[24px] border border-[#8effb2]/35 bg-[linear-gradient(135deg,rgba(46,245,109,0.20),rgba(6,38,18,0.65))] shadow-[inset_0_1px_1px_rgba(255,255,255,0.35),inset_0_-1px_1px_rgba(20,235,95,0.2),0_18px_45px_rgba(0,0,0,0.55)] backdrop-blur-2xl">
        <svg
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-9 w-9"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="amLensRim" x1="10" y1="8" x2="46" y2="46" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#d8ffe3" />
              <stop offset="50%" stopColor="#43f980" />
              <stop offset="100%" stopColor="#058c38" />
            </linearGradient>
            <linearGradient id="amWaveGrad" x1="16" y1="18" x2="40" y2="38" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="45%" stopColor="#7bffa4" />
              <stop offset="100%" stopColor="#14d459" />
            </linearGradient>
            <radialGradient id="amLensGlass" cx="27" cy="27" r="18" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#3dff81" stopOpacity="0.24" />
              <stop offset="70%" stopColor="#093819" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#04170a" stopOpacity="0.85" />
            </radialGradient>
          </defs>

          {/* Gagang Kaca Pembesar */}
          <path
            d="M41.5 41.5L55 55"
            stroke="url(#amLensRim)"
            strokeWidth="5.5"
            strokeLinecap="round"
          />
          <path
            d="M43 43L53.5 53.5"
            stroke="#062912"
            strokeWidth="2"
            strokeLinecap="round"
          />

          {/* Lingkaran Lensa Kaca Pembesar */}
          <circle
            cx="27.5"
            cy="27.5"
            r="18.5"
            fill="url(#amLensGlass)"
            stroke="url(#amLensRim)"
            strokeWidth="3"
          />

          {/* Kilau Refraksi Lensa Atas */}
          <path
            d="M16.5 18.5C19.2 15.2 23.1 13.3 27.5 13.3"
            stroke="#ffffff"
            strokeOpacity="0.55"
            strokeWidth="1.8"
            strokeLinecap="round"
          />

          {/* Emblem Gelombang / Keyframe Alight Motion di Dalam Lensa */}
          <path
            d="M17.5 31.5C19.8 25.2 22.8 19.5 26.2 19.5C29.6 19.5 28.4 34.5 31.8 34.5C34.5 34.5 36.8 28.5 38.2 24.5"
            stroke="url(#amWaveGrad)"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M21.5 35.5C24.2 31.5 26.8 27.8 29.8 27.8C32.4 27.8 33.5 35.8 36.5 33.2"
            stroke="#59ff8f"
            strokeOpacity="0.65"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="38.2" cy="24.5" r="2.2" fill="#e6ffed" />
        </svg>
      </div>
    </div>
  );
}

export default function AMFinder() {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<FinderResult | null>(null);
  const [copied, setCopied] = useState('');
  const [mode, setMode] = useState<'song' | 'link'>('song');
  const [showSourcePlayer, setShowSourcePlayer] = useState(false);

  async function copyText(value: string, id: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(id);
      window.setTimeout(() => setCopied(''), 1800);
    } catch {
      setError('Gagal menyalin otomatis. Silakan salin tautan secara manual.');
    }
  }

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const value = url.trim();

    setError('');
    setResult(null);
    setCopied('');

    if (!value) {
      setError('Masukkan tautan post, video, atau tautan preset terlebih dahulu.');
      return;
    }

    if (!validUrl(value)) {
      setError('Format URL tidak valid. Gunakan tautan lengkap yang diawali https://.');
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(
        `/api/amfinder?url=${encodeURIComponent(value)}`,
        {
          method: 'GET',
          headers: { Accept: 'application/json' },
        },
      );

      // Baca sebagai teks terlebih dahulu agar tidak pernah crash dengan "Unexpected end of JSON input"
      const rawText = await response.text();
      if (!rawText || !rawText.trim()) {
        throw new Error(
          response.status === 504
            ? 'Waktu pemindaian habis di server (Timeout). Silakan coba klik analisis sekali lagi.'
            : `Server mengembalikan respons kosong (HTTP ${response.status}).`,
        );
      }

      let json: ApiResponse;
      try {
        json = JSON.parse(rawText) as ApiResponse;
      } catch {
        throw new Error(
          response.status === 504
            ? 'Server membutuhkan waktu terlalu lama untuk memindai komentar video ini. Coba ulangi sekali lagi.'
            : `Respons server tidak dapat dibaca (HTTP ${response.status}).`,
        );
      }

      if (!response.ok || json.success === false || json.status === false) {
        throw new Error(
          json.error ||
            json.message ||
            `Permintaan gagal diproses (HTTP ${response.status}).`,
        );
      }

      const data = json.data || json.result;

      if (!data || !Array.isArray(data.presetLinks)) {
        throw new Error(
          'Format respons API tidak sesuai. Pastikan backend mengembalikan properti presetLinks.',
        );
      }

      const presets = data.presetLinks.filter(
        (preset) => preset && validUrl(preset.url),
      );

      setResult({
        ...data,
        presetLinks: presets,
        totalPresets: presets.length,
        found: presets.length > 0,
      });

      if (presets.length === 0) {
        setError(
          data.message ||
            'Belum ditemukan tautan preset publik pada sumber ini. Pastikan kreator mencantumkan tautan di deskripsi atau komentar.',
        );
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Terjadi gangguan jaringan saat menganalisis tautan.',
      );
    } finally {
      setLoading(false);
    }
  }

  function resetSearch() {
    setUrl('');
    setResult(null);
    setError('');
    setCopied('');
  }

  const scannedComments = result?.scan?.comments ?? 0;
  const scannedReplies = result?.scan?.replies ?? 0;
  const scannedPages = result?.scan?.commentPages ?? (scannedComments > 0 ? 1 : 0);
  const sourceVideoUrl = result?.video?.url || result?.videoUrl || url;
  const sourceEmbedUrl = getVideoEmbedUrl(sourceVideoUrl);

  return (
    <Shell>
      <main className="ss-feature-page ss-amfinder-page min-h-screen px-4 pb-24 pt-24 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-5xl">
          <header className="border-b border-white/10 pb-5">
            <div><p className="mb-2 text-xs font-medium text-[#c6df75]">AM Finder <span className="text-zinc-600">/ Preset discovery</span></p><h1 className="max-w-2xl text-2xl font-semibold leading-tight tracking-[-.035em] text-white sm:text-4xl">Temukan preset Alight Motion.</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-400">Cari berdasarkan lagu atau periksa tautan video. Hasil hanya menampilkan sumber publik yang berhasil diperiksa.</p></div>
          </header>
          <section className="mt-6 overflow-hidden rounded-2xl border border-white/10 bg-[#111713]">
            <div className="grid grid-cols-2 gap-1 border-b border-white/10 bg-[#0b100d] p-1.5" role="tablist" aria-label="Mode pencarian AM Finder">
              <button type="button" role="tab" aria-selected={mode === 'song'} onClick={() => setMode('song')} className={`min-h-11 rounded-xl px-3 text-xs font-semibold transition-all duration-200 ${mode === 'song' ? 'bg-[#c6df75] text-[#11150b] shadow-sm' : 'text-zinc-500 hover:bg-white/[.04] hover:text-zinc-200'}`}>Cari dari lagu</button>
              <button type="button" role="tab" aria-selected={mode === 'link'} onClick={() => setMode('link')} className={`min-h-11 rounded-xl px-3 text-xs font-semibold transition-all duration-200 ${mode === 'link' ? 'bg-[#c6df75] text-[#11150b] shadow-sm' : 'text-zinc-500 hover:bg-white/[.04] hover:text-zinc-200'}`}>Periksa via tautan</button>
            </div>
            <div className={mode === 'song' ? 'block' : 'hidden'}><AmSongDiscovery /></div>
            <div className={mode === 'link' ? 'block p-4 sm:p-5' : 'hidden'}>
          <section className="grid gap-4">
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#151b18]">
              <div className="flex items-center justify-between border-b border-white/10 px-5 py-4"><div><p className="font-mono text-[10px] uppercase tracking-[.18em] text-[#c6df75]">Source inspector</p><h2 className="mt-1 text-base font-semibold text-white">Masukkan tautan sumber</h2></div><AmFinderLensEmblem active={loading}/></div>
              <form onSubmit={handleSearch} className="p-5 sm:p-6"><label htmlFor="amfinder-url" className="mb-2 block text-xs font-medium text-zinc-300">URL post, video, atau tautan preset</label><div className="flex flex-col gap-2 sm:flex-row"><div className="relative min-w-0 flex-1"><Link2 size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500"/><input id="amfinder-url" type="url" value={url} onChange={(event)=>setUrl(event.target.value)} placeholder="Tempel tautan TikTok, YouTube, Instagram, Facebook, X, atau lainnya..." autoComplete="url" className="min-h-12 w-full rounded-xl border border-white/10 bg-[#0d1111] py-3 pl-11 pr-4 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-[#c6df75]/60 focus:ring-2 focus:ring-[#c6df75]/10"/></div><button type="submit" disabled={loading} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#c6df75] px-5 text-sm font-bold text-[#11150b] transition hover:bg-[#d7ee91] disabled:cursor-not-allowed disabled:opacity-60">{loading?<LoaderCircle size={17} className="animate-spin"/>:<Sparkles size={17}/>} {loading?'Memindai...':'Analisis sumber'} {!loading&&<ArrowUpRight size={16}/>}</button></div><div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[11px] text-zinc-500"><span className="inline-flex items-center gap-1.5"><CheckCircle2 size={13} className="text-[#c6df75]"/> Deskripsi video</span><span className="inline-flex items-center gap-1.5"><CheckCircle2 size={13} className="text-[#c6df75]"/> Komentar & balasan</span><span className="inline-flex items-center gap-1.5"><CheckCircle2 size={13} className="text-[#c6df75]"/> Shortlink publik</span></div></form>
            </div>

          </section>
          {mode === 'link' && loading&&<section aria-live="polite" className="mt-6 flex items-center gap-3 rounded-xl border border-[#c6df75]/20 bg-[#c6df75]/[.06] p-4"><LoaderCircle size={18} className="motion-safe:animate-spin text-[#c6df75]"/><div><p className="text-sm font-semibold text-white">Sedang memindai sumber</p><p className="mt-1 text-xs text-zinc-500">Menunggu respons provider dan akses komentar publik.</p></div></section>}
          {mode === 'link' && error&&!loading&&<section role="status" className="mt-6 flex items-start gap-3 rounded-xl border border-amber-400/20 bg-amber-400/[.06] p-4"><TriangleAlert size={18} className="mt-0.5 shrink-0 text-amber-300"/><div><p className="text-sm font-semibold text-amber-100">{result?'Tidak ada preset publik yang ditemukan':'Pemindaian terkendala'}</p><p className="mt-1 break-words text-xs leading-5 text-amber-100/75">{error}</p></div></section>}
          {mode === 'link' && !loading&&result&&<section className="mt-8">
            <div className="flex flex-col gap-4 border-b border-white/10 pb-5 sm:flex-row sm:items-end sm:justify-between"><div><p className="font-mono text-[10px] uppercase tracking-[.18em] text-[#c6df75]">Scan report / {platformLabel(result.platform)}</p><h2 className="mt-2 text-2xl font-semibold tracking-tight text-white">{result.found?`${result.totalPresets} preset ditemukan`:'Hasil inspeksi sumber'}</h2><p className="mt-1 text-xs text-zinc-500">{result.author? `Sumber: ${result.author}`:'Hasil pemindaian tautan publik'}</p></div><button type="button" onClick={resetSearch} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-white/10 px-4 text-xs font-semibold text-zinc-300 transition hover:bg-white/[.05]"><RotateCcw size={14}/> Pindai lagi</button></div>
            <div className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-white/10 bg-white/10 sm:grid-cols-4">{[['Preset valid',result.totalPresets],['Komentar',scannedComments],['Balasan',scannedReplies],['Halaman',scannedPages]].map(([label,value])=><div key={label} className="bg-[#151b18] p-4"><p className="font-mono text-[10px] uppercase tracking-widest text-zinc-500">{label}</p><p className="mt-2 text-2xl font-semibold tabular-nums text-white">{value}</p></div>)}</div>
            {result.scan?.stages?.length?<div className="mt-3 flex flex-wrap gap-2">{result.scan.stages.map((stage,index)=><span key={`${stage.stage}-${index}`} className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-[11px] text-zinc-400"><CheckCircle2 size={13} className="text-[#c6df75]"/>{stage.detail}</span>)}</div>:null}
            {(result.video?.title || result.videoUrl || result.video?.url)&&<div className="mt-4 overflow-hidden rounded-xl border border-white/10 bg-[#0b100d]"><div className="flex items-center justify-between gap-3 p-4"><div className="min-w-0"><p className="font-mono text-[10px] uppercase tracking-widest text-zinc-500">Video sumber</p><p className="mt-1 line-clamp-2 text-sm font-medium text-white">{result.video?.title || "Video dari sumber"}</p>{result.video?.stats&&<p className="mt-2 text-xs text-zinc-500">Views {formatCompactNumber(result.video.stats.views)} · Likes {formatCompactNumber(result.video.stats.likes)} · Komentar {formatCompactNumber(result.video.stats.comments)}</p>}</div><button type="button" onClick={()=>setShowSourcePlayer((value)=>!value)} disabled={!sourceEmbedUrl} className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg bg-[#c6df75] px-3 text-xs font-bold text-[#11150b] disabled:opacity-40"><Film size={14}/>{showSourcePlayer?'Tutup player':'Tonton di sini'}</button></div>{showSourcePlayer&&sourceEmbedUrl&&<div className="aspect-video bg-black"><iframe src={sourceEmbedUrl} title={result.video?.title || 'Video sumber'} className="h-full w-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen loading="lazy" referrerPolicy="strict-origin-when-cross-origin"/></div>}{!sourceEmbedUrl&&<p className="px-4 pb-4 text-[10px] text-zinc-500">Platform ini tidak menyediakan pemutar sematan yang bisa ditampilkan di situs lain.</p>}</div>}
            {result.presetLinks.length>0&&<div className="mt-5 grid gap-3 md:grid-cols-2">{result.presetLinks.map((preset,index)=>{const id=`${index}-${preset.url}`;return <article key={id} className="flex min-w-0 flex-col rounded-xl border border-white/10 bg-[#151b18] p-4 transition hover:border-[#c6df75]/30"><div className="flex items-start justify-between gap-3"><span className="grid h-9 w-9 place-items-center rounded-lg bg-[#c6df75]/10 text-[#c6df75]"><FileCode2 size={18}/></span><div className="flex flex-wrap justify-end gap-1.5">{preset.byAuthor&&<span className="rounded-md bg-[#c6df75]/10 px-2 py-1 text-[9px] text-[#d7ee91]">Kreator</span>}{preset.pinned&&<span className="rounded-md bg-white/[.06] px-2 py-1 text-[9px] text-zinc-400">Disematkan</span>}<span className="rounded-md border border-white/10 px-2 py-1 font-mono text-[9px] text-zinc-300">{presetType(preset.type)}</span></div></div><h3 className="mt-4 break-words text-sm font-semibold text-white">{preset.title||'Alight Motion Preset'}</h3><p className="mt-1 truncate font-mono text-[11px] text-zinc-500">{hostLabel(preset.url)}</p><div className="mt-3 flex flex-wrap gap-2 text-[10px] text-zinc-400">{preset.size&&<span className="rounded-md bg-white/[.04] px-2 py-1">{preset.size}</span>}{preset.ratio&&<span className="rounded-md bg-white/[.04] px-2 py-1">{preset.ratio}</span>}</div>{preset.password&&<div className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-amber-400/20 bg-amber-400/[.05] p-3"><div className="min-w-0"><p className="text-[9px] font-semibold uppercase tracking-widest text-amber-300/70">Password</p><p className="mt-1 break-all font-mono text-xs text-amber-100">{preset.password}</p></div><button type="button" onClick={()=>copyText(preset.password!,`pw-${id}`)} aria-label="Salin password" className="grid h-8 w-8 shrink-0 place-items-center rounded-md border border-amber-300/20 text-amber-200">{copied===`pw-${id}`?<Check size={14}/>:<Copy size={14}/>}</button></div>}<div className="mt-auto grid grid-cols-[1fr_42px] gap-2 border-t border-white/10 pt-4 mt-4"><a href={preset.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#c6df75] px-3 text-xs font-bold text-[#11150b] hover:bg-[#d7ee91]">Buka preset <ArrowUpRight size={14}/></a><button type="button" onClick={()=>copyText(preset.url,`url-${id}`)} aria-label="Salin tautan preset" className="grid min-h-10 place-items-center rounded-lg border border-white/10 text-zinc-300 hover:bg-white/[.05]">{copied===`url-${id}`?<Check size={15}/>:<Copy size={15}/>}</button></div></article>})}</div>}
            {result.otherLinks?.length?<div className="mt-6 rounded-xl border border-white/10 bg-[#151b18] p-4"><h3 className="text-xs font-semibold text-white">Tautan lain · {result.otherLinks.length}</h3><div className="mt-3 grid gap-2 sm:grid-cols-2">{result.otherLinks.map((item,index)=><a key={`${item.url}-${index}`} href={item.url} target="_blank" rel="noopener noreferrer" className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-white/10 px-3 py-2.5 text-xs text-zinc-400 hover:text-white"><span className="truncate font-mono">{item.origin||hostLabel(item.url)}</span><ExternalLink size={13}/></a>)}</div></div>:null}
          </section>}
          {mode === 'link' && !loading&&!result&&!error&&<p className="mt-4 text-xs leading-5 text-zinc-600">Pemeriksaan langsung mendukung tautan publik. Akses komentar dapat berbeda di setiap platform.</p>}
            </div>
          </section>
        </div>
      </main>
    </Shell>
  );
}