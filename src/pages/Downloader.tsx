
import { useState, type FormEvent } from 'react';
import {
  AudioLines,
  Camera,
  CheckCircle2,
  Clock3,
  Download,
  Eye,
  FileVideo,
  Heart,
  Link2,
  Music2,
  Search,
  Sparkles,
  UserRound,
  Video,
  X,
} from 'lucide-react';
import Shell from '../components/Shell';
import { usePersistentState } from '../lib/use-persistent-state';

type ServiceId =
  | 'aio'
  | 'facebook'
  | 'instagram'
  | 'instagram-v1'
  | 'instagram-v2'
  | 'snackvideo'
  | 'spotify'
  | 'spotify-v1'
  | 'spotifyplay'
  | 'threads'
  | 'tiktok'
  | 'twitter'
  | 'ytmp3'
  | 'ytmp3-v1'
  | 'ytmp4'
  | 'ytmp4-v1';

type Service = {
  id: ServiceId;
  name: string;
  group: 'Semua' | 'Video' | 'Audio';
  description: string;
  placeholder: string;
  query?: boolean;
  resolutions?: string[];
};

type MediaKind = 'video' | 'image' | 'audio' | 'file';

type Media = {
  url: string;
  label: string;
  kind: MediaKind;
  quality?: string;
};

type Metadata = {
  title?: string;
  description?: string;
  author?: string;
  thumbnail?: string;
  duration?: string;
  views?: string;
  likes?: string;
  size?: string;
};

const SERVICES: Service[] = [
  { id: 'aio', name: 'All-in-One', group: 'Semua', description: 'Deteksi platform otomatis', placeholder: 'Tempel tautan media...' },
  { id: 'tiktok', name: 'TikTok', group: 'Video', description: 'Video TikTok', placeholder: 'https://www.tiktok.com/...' },
  { id: 'facebook', name: 'Facebook', group: 'Video', description: 'Video Facebook', placeholder: 'https://www.facebook.com/...' },
  { id: 'instagram', name: 'Instagram', group: 'Video', description: 'Server utama', placeholder: 'https://www.instagram.com/...' },
  { id: 'instagram-v1', name: 'Instagram V1', group: 'Video', description: 'Server alternatif 1', placeholder: 'https://www.instagram.com/...' },
  { id: 'instagram-v2', name: 'Instagram V2', group: 'Video', description: 'Server alternatif 2', placeholder: 'https://www.instagram.com/...' },
  { id: 'snackvideo', name: 'SnackVideo', group: 'Video', description: 'Video SnackVideo', placeholder: 'https://www.snackvideo.com/...' },
  { id: 'threads', name: 'Threads', group: 'Video', description: 'Provider Theresa', placeholder: 'https://www.threads.com/...' },
  { id: 'twitter', name: 'X / Twitter', group: 'Video', description: 'Video dari X', placeholder: 'https://x.com/...' },
  { id: 'ytmp4', name: 'YouTube MP4', group: 'Video', description: 'Video berbagai resolusi', placeholder: 'https://www.youtube.com/watch?v=...', resolutions: ['360', '480', '720', '1080', '1440', '2160'] },
  { id: 'ytmp4-v1', name: 'YouTube MP4 V1', group: 'Video', description: 'Server alternatif', placeholder: 'https://youtu.be/...', resolutions: ['144', '240', '360', '480', '720', '1080'] },
  { id: 'spotify', name: 'Spotify', group: 'Audio', description: 'Audio dari tautan Spotify', placeholder: 'https://open.spotify.com/track/...' },
  { id: 'spotify-v1', name: 'Spotify V1', group: 'Audio', description: 'Server alternatif Spotify', placeholder: 'https://open.spotify.com/track/...' },
  { id: 'spotifyplay', name: 'Cari Lagu', group: 'Audio', description: 'Cari judul atau artis', placeholder: 'Masukkan judul lagu atau nama artis...', query: true },
  { id: 'ytmp3', name: 'YouTube MP3', group: 'Audio', description: 'Audio dari YouTube', placeholder: 'https://www.youtube.com/watch?v=...' },
  { id: 'ytmp3-v1', name: 'YouTube MP3 V1', group: 'Audio', description: 'Server audio alternatif', placeholder: 'https://youtu.be/...' },
];

const ENDPOINTS: Record<ServiceId, string> = {
  aio: 'aio',
  facebook: 'facebook',
  instagram: 'instagram',
  'instagram-v1': 'v1/instagram',
  'instagram-v2': 'v2/instagram',
  snackvideo: 'snackvideo',
  spotify: 'spotify',
  'spotify-v1': 'v1/spotify',
  spotifyplay: 'spotifyplay',
  threads: 'threads',
  tiktok: 'tiktok',
  twitter: 'twitter',
  ytmp3: 'ytmp3',
  'ytmp3-v1': 'v1/ytmp3',
  ytmp4: 'ytmp4',
  'ytmp4-v1': 'v1/ytmp4',
};

const VIDEO_SERVICES: ServiceId[] = [
  'aio', 'facebook', 'instagram', 'instagram-v1', 'instagram-v2',
  'snackvideo', 'threads', 'tiktok', 'twitter', 'ytmp4', 'ytmp4-v1',
];

const AUDIO_SERVICES: ServiceId[] = [
  'spotify', 'spotify-v1', 'spotifyplay', 'ytmp3', 'ytmp3-v1',
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function stringValue(value: unknown): string | undefined {
  if (typeof value === 'string' && value.trim()) return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return undefined;
}

function safeHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

function unwrapData(value: unknown): unknown {
  if (!isRecord(value)) return value;
  if ('data' in value && value.success === true) return value.data;
  return value;
}

function extractMetadata(data: unknown): Metadata {
  const result: Metadata = {};
  const aliases: Record<keyof Metadata, RegExp> = {
    title: /^(title|name|track|song|video_title|music_title)$/i,
    description: /^(description|caption|text|desc)$/i,
    author: /^(author|artist|creator|username|channel|uploader|owner)$/i,
    thumbnail: /^(thumbnail|thumbnail_url|cover|cover_url|image|image_url|thumb)$/i,
    duration: /^(duration|length|time)$/i,
    views: /^(views|view_count|play_count|plays)$/i,
    likes: /^(likes|like_count|favorite_count)$/i,
    size: /^(filesize|file_size|size|content_length)$/i,
  };

  function walk(value: unknown, depth = 0) {
    if (depth > 8 || !isRecord(value)) return;

    for (const [key, item] of Object.entries(value)) {
      for (const field of Object.keys(aliases) as (keyof Metadata)[]) {
        if (result[field] !== undefined || !aliases[field].test(key)) continue;
        const candidate = stringValue(item);
        if (!candidate) continue;

        if (field !== 'thumbnail' || safeHttpUrl(candidate)) {
          result[field] = candidate;
        }
      }

      if (isRecord(item)) walk(item, depth + 1);
      else if (Array.isArray(item)) {
        item.slice(0, 50).forEach((entry) => walk(entry, depth + 1));
      }
    }
  }

  walk(data);
  return result;
}

function classifyMedia(url: string, field: string, service: ServiceId): MediaKind {
  const key = field.toLowerCase();
  let pathname = '';

  try {
    pathname = new URL(url).pathname.toLowerCase();
  } catch {
    return 'file';
  }

  const ext = pathname.match(/\.(mp4|m4v|webm|mov|jpg|jpeg|png|gif|webp|avif|mp3|m4a|aac|ogg|wav|flac)$/i)?.[1]?.toLowerCase();

  if (/(thumbnail|thumb|cover|avatar|profile|poster)/i.test(key)) {
    return 'image';
  }

  if (ext && ['jpg', 'jpeg', 'png', 'gif', 'webp', 'avif'].includes(ext)) return 'image';
  if (ext && ['mp3', 'm4a', 'aac', 'ogg', 'wav', 'flac'].includes(ext)) return 'audio';
  if (ext && ['mp4', 'm4v', 'webm', 'mov'].includes(ext)) return 'video';

  if (/(image|photo|picture|photo_url|image_url)/i.test(key)) return 'image';
  if (/(audio|music|song|mp3)/i.test(key) || AUDIO_SERVICES.includes(service)) return 'audio';
  if (/(video|play|stream|mp4)/i.test(key) || VIDEO_SERVICES.includes(service)) return 'video';

  return 'file';
}

function extractMedia(data: unknown, service: ServiceId): Media[] {
  const output: Media[] = [];
  const seen = new Set<string>();

  function walk(value: unknown, parentKey = '', depth = 0) {
    if (depth > 10 || value == null) return;

    if (Array.isArray(value)) {
      value.slice(0, 80).forEach((item) => walk(item, parentKey, depth + 1));
      return;
    }

    if (!isRecord(value)) return;

    for (const [key, child] of Object.entries(value)) {
      if (typeof child === 'string' && safeHttpUrl(child)) {
        const field = `${parentKey}_${key}`;
        const lower = field.toLowerCase();

        if (/(thumbnail|thumb|cover|avatar|profile|poster|preview_image)/i.test(lower)) {
          continue;
        }

        const looksLikeMedia =
          /(url|link|download|video|audio|media|stream|play|file|src|image|photo|result)/i.test(lower);

        if (!looksLikeMedia || seen.has(child)) continue;

        seen.add(child);
        const kind = classifyMedia(child, field, service);
        const quality = field.match(/(144|240|360|480|720|1080|1440|2160)p?/i)?.[0];

        output.push({
          url: child,
          kind,
          label: kind === 'image' ? 'Foto' : kind === 'audio' ? 'Audio' : kind === 'video' ? 'Video' : 'File',
          quality,
        });
      } else if (isRecord(child) || Array.isArray(child)) {
        walk(child, `${parentKey}_${key}`, depth + 1);
      }
    }
  }

  walk(data);
  return output.slice(0, 12);
}

function formatNumber(value?: string) {
  if (!value) return undefined;
  const number = Number(value.replace(/[, ]/g, ''));
  if (!Number.isFinite(number)) return value;

  return new Intl.NumberFormat('id-ID', {
    notation: number >= 10000 ? 'compact' : 'standard',
    maximumFractionDigits: 1,
  }).format(number);
}

function formatDuration(value?: string) {
  if (!value) return undefined;
  if (value.includes(':')) return value;

  const seconds = Number(value);
  if (!Number.isFinite(seconds) || seconds < 0) return value;

  const minutes = Math.floor(seconds / 60);
  const remaining = String(Math.floor(seconds % 60)).padStart(2, '0');
  const hours = Math.floor(minutes / 60);

  return hours
    ? `${hours}:${String(minutes % 60).padStart(2, '0')}:${remaining}`
    : `${minutes}:${remaining}`;
}

function getLoadingTheme(service: ServiceId) {
  if (service === 'threads') {
    return {
      label: 'Theresa · Threads',
      hint: 'Mengurai media Threads',
      style: 'threads',
    };
  }

  if (service === 'tiktok') {
    return {
      label: 'TikTok',
      hint: 'Mengambil video dari TikTok',
      style: 'tiktok',
    };
  }

  if (AUDIO_SERVICES.includes(service)) {
    return {
      label: 'Audio Studio',
      hint: 'Menyiapkan audio dan informasi lagu',
      style: 'audio',
    };
  }

  if (service === 'aio') {
    return {
      label: 'All-in-One',
      hint: 'Mendeteksi platform dan mencari media',
      style: 'aio',
    };
  }

  if (service.startsWith('instagram')) {
    return {
      label: 'Instagram',
      hint: 'Memeriksa foto, video, dan carousel',
      style: 'instagram',
    };
  }

  if (service.startsWith('ytmp')) {
    return {
      label: 'YouTube',
      hint: 'Menyiapkan pilihan media',
      style: 'youtube',
    };
  }

  return {
    label: SERVICES.find((item) => item.id === service)?.name ?? 'Downloader',
    hint: 'Menghubungi provider dan memeriksa media',
    style: 'default',
  };
}

function LoadingPanel({ service }: { service: ServiceId }) {
  const theme = getLoadingTheme(service);

  return (
    <div
      className={`loader-panel loader-${theme.style} grid min-h-72 place-items-center overflow-hidden rounded-2xl border border-white/10 p-6 text-center`}
      aria-live="polite"
    >
      <div className="w-full max-w-xs">
        <div className="loader-orbit mx-auto mb-6 grid h-20 w-20 place-items-center rounded-3xl border border-white/15 bg-white/[0.05]">
          {theme.style === 'threads' ? (
            <span className="threads-mark">@</span>
          ) : theme.style === 'audio' ? (
            <AudioLines size={34} />
          ) : theme.style === 'instagram' ? (
            <Camera size={34} />
          ) : theme.style === 'youtube' ? (
            <Video size={34} />
          ) : theme.style === 'tiktok' ? (
            <Music2 size={34} />
          ) : theme.style === 'aio' ? (
            <Sparkles size={34} />
          ) : (
            <FileVideo size={34} />
          )}
        </div>

        <p className="text-lg font-bold">{theme.label}</p>
        <p className="mt-2 text-sm text-zinc-400">{theme.hint}</p>

        <div className="loader-bars mx-auto mt-6 flex max-w-52 items-center justify-center gap-1.5">
          {Array.from({ length: 9 }, (_, index) => (
            <span key={index} style={{ animationDelay: `${index * 90}ms` }} />
          ))}
        </div>

        <p className="mt-4 text-xs text-zinc-500">
          Tunggu sebentar, provider sedang bekerja...
        </p>
      </div>
    </div>
  );
}

export default function Downloader() {
  const [serviceId, setServiceId] = usePersistentState<ServiceId>('ss:v2:downloader:service', 'aio');
  const [input, setInput] = usePersistentState('ss:v2:downloader:input', '');
  const [resolution, setResolution] = usePersistentState('ss:v2:downloader:resolution', '720');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{
    media: Media[];
    metadata: Metadata;
    raw: unknown;
  } | null>(null);
  const [showDetails, setShowDetails] = useState(false);

  const selected = SERVICES.find((service) => service.id === serviceId) ?? SERVICES[0];

  function selectService(id: ServiceId) {
    const nextService = SERVICES.find((service) => service.id === id);
    if (nextService?.resolutions && !nextService.resolutions.includes(resolution)) {
      setResolution(nextService.resolutions.includes('720') ? '720' : nextService.resolutions[0]);
    }
    setServiceId(id);
    setError('');
    setResult(null);
    setShowDetails(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setResult(null);
    setShowDetails(false);

    const value = input.trim();

    if (!value) {
      setError(selected.query ? 'Masukkan judul lagu atau nama artis.' : 'Tempel tautan media terlebih dahulu.');
      return;
    }

    if (!selected.query) {
      try {
        const parsed = new URL(value);
        if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error();
      } catch {
        setError('Tautan tidak valid. Gunakan URL lengkap yang diawali https://.');
        return;
      }
    }

    setLoading(true);

    try {
      const params = new URLSearchParams();
      params.set('platform', serviceId === 'instagram-v1' || serviceId === 'instagram-v2'
        ? 'instagram'
        : serviceId === 'spotify-v1'
          ? 'spotify'
          : serviceId === 'ytmp3-v1'
            ? 'ytmp3'
            : serviceId === 'ytmp4-v1'
              ? 'ytmp4'
              : serviceId);
      params.set('server', ENDPOINTS[serviceId]);

      if (selected.query) params.set('q', value);
      else params.set('url', value);

      if (selected.resolutions) params.set('resolusi', resolution);

      const response = await fetch(`/api/downloader?${params.toString()}`, {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
        signal: AbortSignal.timeout(55000),
      });
      const raw = await response.text();

      if (!raw.trim()) {
        throw new Error(`Provider mengembalikan respons kosong (HTTP ${response.status}).`);
      }

      let payload: unknown;
      try {
        payload = JSON.parse(raw);
      } catch {
        throw new Error(`Respons provider tidak valid (HTTP ${response.status}). Coba lagi beberapa saat.`);
      }

      if (!response.ok || (isRecord(payload) && payload.success === false)) {
        const message = isRecord(payload)
          ? stringValue(payload.message) || stringValue(payload.error)
          : undefined;
        throw new Error(message || 'Server gagal memproses media ini.');
      }

      const data = unwrapData(payload);
      const media = extractMedia(data, serviceId);
      const metadata = extractMetadata(data);

      setResult({ media, metadata, raw: payload });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Terjadi kesalahan. Coba lagi.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Shell>
      <main className="ss-feature-page downloader-page relative min-h-[70vh] overflow-hidden px-4 pb-14 pt-28 text-white sm:px-6 sm:pt-32 lg:px-8">
        <style>{`
          .downloader-page { contain: layout style; }
          .downloader-page .loader-panel { background: rgba(255,255,255,.025); }
          .downloader-page .loader-orbit { animation: loaderFloat 2.4s ease-in-out infinite; }
          .downloader-page .loader-bars span { width: 5px; height: 12px; border-radius: 99px; background: currentColor; animation: loaderBar .9s ease-in-out infinite alternate; }
          .downloader-page .loader-threads { color: #f0abfc; background: radial-gradient(ellipse at center, rgba(217,70,239,.10), transparent 65%); }
          .downloader-page .loader-tiktok { color: #67e8f9; background: radial-gradient(ellipse at center, rgba(6,182,212,.10), transparent 65%); }
          .downloader-page .loader-audio { color: #a5f3fc; background: radial-gradient(ellipse at center, rgba(34,211,238,.10), transparent 65%); }
          .downloader-page .loader-instagram { color: #f9a8d4; background: radial-gradient(ellipse at center, rgba(236,72,153,.10), transparent 65%); }
          .downloader-page .loader-youtube { color: #fca5a5; background: radial-gradient(ellipse at center, rgba(239,68,68,.10), transparent 65%); }
          .downloader-page .loader-aio { color: #c4b5fd; background: radial-gradient(ellipse at center, rgba(139,92,246,.10), transparent 65%); }
          .downloader-page .threads-mark { font-size: 42px; font-weight: 800; }
          @keyframes loaderFloat { 0%,100% { transform: translateY(0) rotate(-3deg); } 50% { transform: translateY(-7px) rotate(3deg); } }
          @keyframes loaderBar { from { transform: scaleY(.5); opacity: .45; } to { transform: scaleY(1.7); opacity: 1; } }
          @media (prefers-reduced-motion: reduce) {
            .downloader-page .loader-orbit, .downloader-page .loader-bars span { animation: none !important; }
          }
        `}</style>

        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -left-24 top-12 h-64 w-64 rounded-full bg-violet-600/10 blur-3xl" />
          <div className="absolute -right-24 top-64 h-64 w-64 rounded-full bg-cyan-500/10 blur-3xl" />
        </div>

        <div className="relative mx-auto max-w-7xl">
          <header className="mb-8 flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
            <div className="max-w-3xl">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-violet-300/20 bg-violet-400/[0.08] px-3.5 py-2 text-xs font-semibold text-violet-100">
                <Sparkles size={15} />
                SCRIPTSTATION V2 / MEDIA HUB
              </div>

              <h1 className="text-4xl font-black tracking-tight sm:text-5xl lg:text-6xl">
                Download,{' '}
                <span className="bg-gradient-to-r from-violet-300 via-fuchsia-300 to-cyan-200 bg-clip-text text-transparent">
                  Anything.
                </span>
              </h1>

              <p className="mt-4 max-w-2xl text-sm leading-7 text-zinc-400 sm:text-base">
                Satu tempat untuk menemukan, melihat, mendengarkan, dan mengunduh media dari platform pilihanmu.
              </p>
              <div className="mt-5 grid gap-2 sm:grid-cols-3">
                <div className="rounded-xl border border-white/10 bg-white/[0.035] p-3"><p className="text-xs font-semibold text-zinc-200">Deteksi platform</p><p className="mt-1 text-[11px] text-zinc-500">Tempel tautan, pilih provider bila diperlukan.</p></div>
                <div className="rounded-xl border border-white/10 bg-white/[0.035] p-3"><p className="text-xs font-semibold text-zinc-200">Metadata media</p><p className="mt-1 text-[11px] text-zinc-500">Judul, kreator, durasi, dan pratinjau jika tersedia.</p></div>
                <div className="rounded-xl border border-white/10 bg-white/[0.035] p-3"><p className="text-xs font-semibold text-zinc-200">Kualitas tersedia</p><p className="mt-1 text-[11px] text-zinc-500">Opsi mengikuti kemampuan provider.</p></div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:min-w-64">
              <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-4">
                <p className="text-xs text-zinc-500">Layanan</p>
                <p className="mt-1 text-2xl font-bold">{SERVICES.length}</p>
                <p className="text-[11px] text-zinc-500">pilihan provider</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-4">
                <p className="text-xs text-zinc-500">Preview</p>
                <p className="mt-1 text-2xl font-bold">Live</p>
                <p className="text-[11px] text-zinc-500">jika format didukung</p>
              </div>
            </div>
          </header>

          <section className="mb-6 overflow-hidden rounded-2xl border border-white/[0.09] bg-[#0c1018]">
            <div className="flex flex-col gap-2 border-b border-white/[0.07] px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[.18em] text-zinc-600">Provider</p>
                <p className="mt-1 text-sm font-medium text-zinc-200">Pilih sumber media</p>
              </div>
              <p className="text-xs text-zinc-500">{selected.name} dipilih</p>
            </div>
            <div className="flex gap-2 overflow-x-auto p-3 scrollbar sm:flex-wrap sm:overflow-visible sm:p-4">
              {SERVICES.map((service) => {
                const active = serviceId === service.id;
                const Icon = service.group === 'Audio'
                  ? Music2
                  : service.group === 'Semua'
                    ? Sparkles
                    : service.id.startsWith('instagram')
                      ? Camera
                      : Video;
                return (
                  <button
                    key={service.id}
                    type="button"
                    onClick={() => selectService(service.id)}
                    aria-pressed={active}
                    className={`inline-flex min-h-11 shrink-0 items-center gap-2.5 rounded-xl border px-3.5 text-left transition sm:min-h-12 sm:px-4 ${
                      active
                        ? 'border-indigo-300/40 bg-indigo-300/[0.12] text-indigo-100 shadow-[inset_0_1px_rgba(255,255,255,.08)]'
                        : 'border-white/[0.07] bg-white/[0.02] text-zinc-400 hover:border-white/20 hover:bg-white/[0.05] hover:text-zinc-100'
                    }`}
                  >
                    <Icon size={16} className="shrink-0" />
                    <span className="text-xs font-medium">{service.name}</span>
                    {active && <CheckCircle2 size={14} className="text-indigo-200" />}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="grid items-start gap-5 xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
            <form onSubmit={handleSubmit} className="rounded-3xl border border-white/10 bg-zinc-950/40 p-5 sm:p-7">
              <div className="mb-6 flex items-center gap-3">
                <div className="grid h-12 w-12 place-items-center rounded-2xl border border-violet-300/15 bg-violet-400/10 text-violet-200">
                  <Download size={22} />
                </div>
                <div>
                  <h2 className="font-bold">Siapkan media</h2>
                  <p className="mt-1 text-xs text-zinc-500">{selected.name} · {selected.description}</p>
                </div>
              </div>

              <label htmlFor="media-input" className="mb-2 block text-sm font-medium text-zinc-300">
                {selected.query ? 'Judul lagu atau nama artis' : 'Tautan media'}
              </label>

              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/25 px-4 focus-within:border-violet-300/60">
                {selected.query ? <Search size={17} className="shrink-0 text-zinc-500" /> : <Link2 size={17} className="shrink-0 text-zinc-500" />}
                <input
                  id="media-input"
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  placeholder={selected.placeholder}
                  type={selected.query ? 'text' : 'url'}
                  autoComplete="off"
                  className="min-w-0 flex-1 bg-transparent py-4 text-sm outline-none placeholder:text-zinc-600"
                />
                {input && (
                  <button type="button" aria-label="Hapus input" onClick={() => setInput('')} className="rounded-lg p-1 text-zinc-500 hover:bg-white/10 hover:text-white">
                    <X size={16} />
                  </button>
                )}
              </div>

              {selected.resolutions && (
                <label className="mt-5 block">
                  <span className="mb-2 block text-sm font-medium text-zinc-300">Kualitas video</span>
                  <select
                    value={resolution}
                    onChange={(event) => setResolution(event.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#11121b] px-4 py-3.5 text-sm outline-none focus:border-violet-300/60"
                  >
                    {selected.resolutions.map((quality) => (
                      <option key={quality} value={quality}>{quality}p</option>
                    ))}
                  </select>
                </label>
              )}

              {error && (
                <div role="alert" className="mt-4 rounded-xl border border-rose-400/20 bg-rose-500/10 p-3 text-sm text-rose-200">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 via-fuchsia-500 to-indigo-500 px-5 py-3.5 text-sm font-bold transition hover:brightness-110 disabled:cursor-wait disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    Sedang memproses...
                  </>
                ) : (
                  <><Download size={17} /> Cari media dan unduh</>
                )}
              </button>

              <p className="mt-4 text-xs leading-5 text-zinc-500">
                Gunakan hanya untuk media yang kamu miliki atau yang boleh kamu unduh.
              </p>
            </form>

            <section className="min-w-0 rounded-3xl border border-white/10 bg-zinc-950/35 p-5 sm:p-7">
              <div className="mb-5 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold">Hasil media</h2>
                  <p className="mt-1 text-xs text-zinc-500">Preview, detail, dan pilihan unduhan</p>
                </div>
                {result && (
                  <span className="rounded-full border border-emerald-300/20 bg-emerald-400/[0.08] px-3 py-1.5 text-xs text-emerald-200">
                    {result.media.length} file
                  </span>
                )}
              </div>

              {!result && !loading && (
                <div className="grid min-h-72 place-items-center rounded-2xl border border-dashed border-white/10 p-6 text-center">
                  <div>
                    <FileVideo size={30} className="mx-auto mb-4 text-zinc-500" />
                    <p className="font-semibold text-zinc-200">Belum ada hasil</p>
                    <p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-zinc-500">
                      Pilih platform, masukkan tautan, lalu mulai pencarian.
                    </p>
                  </div>
                </div>
              )}

              {loading && <LoadingPanel service={serviceId} />}

              {result && (
                <div className="space-y-5">
                  <article className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.025]">
                    {result.metadata.thumbnail && safeHttpUrl(result.metadata.thumbnail) && (
                      <img
                        src={result.metadata.thumbnail}
                        alt="Thumbnail media"
                        loading="lazy"
                        className="max-h-72 w-full bg-black/30 object-contain"
                        onError={(event) => { event.currentTarget.style.display = 'none'; }}
                      />
                    )}
                    <div className="p-4 sm:p-5">
                      <p className="text-lg font-bold leading-7">
                        {result.metadata.title || 'Media berhasil diproses'}
                      </p>

                      {result.metadata.description && (
                        <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-zinc-400">
                          {result.metadata.description}
                        </p>
                      )}

                      {result.metadata.author && (
                        <p className="mt-3 flex items-center gap-2 text-sm text-zinc-400">
                          <UserRound size={15} /> {result.metadata.author}
                        </p>
                      )}

                      <div className="mt-4 flex flex-wrap gap-2">
                        {result.metadata.duration && (
                          <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-xs text-zinc-300">
                            <Clock3 size={14} /> {formatDuration(result.metadata.duration)}
                          </span>
                        )}
                        {result.metadata.views && (
                          <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-xs text-zinc-300">
                            <Eye size={14} /> {formatNumber(result.metadata.views)} views
                          </span>
                        )}
                        {result.metadata.likes && (
                          <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-xs text-zinc-300">
                            <Heart size={14} /> {formatNumber(result.metadata.likes)} likes
                          </span>
                        )}
                        {result.metadata.size && (
                          <span className="rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-xs text-zinc-300">
                            Ukuran: {result.metadata.size}
                          </span>
                        )}
                      </div>
                    </div>
                  </article>

                  {result.media.length > 0 ? (
                    <div className="space-y-4">
                      <h3 className="text-sm font-semibold text-zinc-200">File yang tersedia</h3>

                      {result.media.map((media, index) => (
                        <article key={`${media.url}-${index}`} className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.025] p-4">
                          <div className="mb-3 flex items-center gap-3">
                            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-violet-200">
                              {media.kind === 'audio' ? <AudioLines size={19} /> : media.kind === 'image' ? <Camera size={19} /> : <Video size={19} />}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="font-semibold">{media.label} {media.quality ? `· ${media.quality}` : ''}</p>
                              <p className="mt-1 break-all text-xs text-zinc-500">{media.url}</p>
                            </div>
                            <a
                              href={media.url}
                              target="_blank"
                              rel="noreferrer"
                              download
                              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 to-indigo-500 px-3 py-2.5 text-xs font-bold hover:brightness-110 sm:px-4 sm:text-sm"
                            >
                              <Download size={15} /> Unduh
                            </a>
                          </div>

                          {media.kind === 'video' && (
                            <video controls preload="none" playsInline className="max-h-96 w-full rounded-xl bg-black" src={media.url}>
                              Browser kamu tidak mendukung pemutar video.
                            </video>
                          )}

                          {media.kind === 'image' && (
                            <a href={media.url} target="_blank" rel="noreferrer" className="block">
                              <img
                                src={media.url}
                                alt={`Preview foto ${index + 1}`}
                                loading="lazy"
                                className="max-h-96 w-full rounded-xl bg-black/20 object-contain"
                                onError={(event) => { event.currentTarget.style.display = 'none'; }}
                              />
                            </a>
                          )}

                          {media.kind === 'audio' && (
                            <audio controls preload="none" className="w-full" src={media.url}>
                              Browser kamu tidak mendukung pemutar audio.
                            </audio>
                          )}

                          {media.kind === 'file' && (
                            <p className="rounded-lg bg-black/20 p-3 text-xs leading-5 text-zinc-400">
                              Format media belum dapat dipastikan dari URL. Gunakan tombol unduh atau buka file untuk memeriksa isinya.
                            </p>
                          )}
                        </article>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-amber-300/15 bg-amber-400/[0.06] p-4">
                      <p className="font-semibold text-amber-100">File media belum dikenali</p>
                      <p className="mt-2 text-sm leading-6 text-zinc-400">
                        Respons API berhasil diterima, tetapi tidak ada URL media yang bisa dikenali. Periksa detail respons untuk melihat struktur dari provider.
                      </p>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowDetails((current) => !current)}
                    className="w-full rounded-xl border border-white/10 bg-white/[0.035] px-4 py-3 text-sm font-medium text-zinc-300 hover:bg-white/[0.07]"
                  >
                    {showDetails ? 'Sembunyikan detail teknis' : 'Lihat detail teknis API'}
                  </button>

                  {showDetails && (
                    <pre className="max-h-80 overflow-auto rounded-xl border border-white/10 bg-black/40 p-4 text-xs leading-5 text-cyan-100/80">
                      {JSON.stringify(result.raw, null, 2)}
                    </pre>
                  )}
                </div>
              )}
            </section>
          </section>

          <p className="mt-6 text-center text-xs leading-5 text-zinc-600">
            Gunakan secara bertanggung jawab dan hormati hak cipta pemilik media.
          </p>
        </div>
      </main>
    </Shell>
  );
}