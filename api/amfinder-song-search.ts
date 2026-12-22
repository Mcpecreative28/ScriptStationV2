export const maxDuration = 60;
export const config = { maxDuration: 60 };
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { findAmPresets } = require('../server/amfinder-engine.cjs') as {
  findAmPresets: (url: string) => Promise<{ status: boolean; result?: Record<string, any>; error?: string }>;
};
const {
  searchSongPresets,
  discoverPlatformCandidates,
  PLATFORM_HOSTS,
  PLATFORM_CAPABILITIES,
  buildSongHashtags,
  buildHashtagDiscoveryQueries,
  containsPresetHashtag,
} = require('../server/amfinder-song-search.cjs') as {
  searchSongPresets: (song: string, platforms: string[], scanVideo: typeof findAmPresets) => Promise<Record<string, any>>;
  discoverPlatformCandidates: (song: string, platform: string, round?: number) => Promise<any[]>;
  PLATFORM_HOSTS: Record<string, string[]>;
  PLATFORM_CAPABILITIES: Record<string, { search: string; scan: string; level: 'deep' | 'partial' | 'metadata' }>;
  buildSongHashtags: (song: string) => { compact: string; tags: string[] };
  buildHashtagDiscoveryQueries: (platform: string) => string[];
  containsPresetHashtag: (value: string) => boolean;
};
export default async function handler(req: any, res: any) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, error: 'Method tidak diizinkan.' });
  }
  const song = typeof req.body?.song === 'string' ? req.body.song.trim() : '';
  const platforms = Array.isArray(req.body?.platforms)
    ? req.body.platforms.filter((item: unknown): item is string => typeof item === 'string')
    : undefined;
  if (song.length < 2 || song.length > 100) {
    return res.status(400).json({ success: false, error: 'Nama lagu harus berisi 2–100 karakter.' });
  }
  try {
    const action = typeof req.body?.action === 'string' ? req.body.action : 'search';

    if (action === 'discover') {
      const platform = typeof req.body?.platform === 'string' ? req.body.platform : '';
      const round = Number.isInteger(req.body?.round) ? req.body.round : 0;
      if (!Object.prototype.hasOwnProperty.call(PLATFORM_HOSTS, platform)) {
        return res.status(400).json({ success: false, error: 'Platform tidak didukung.' });
      }
      const roundCount = buildHashtagDiscoveryQueries(platform).length;
      if (round < 0 || round > roundCount) {
        return res.status(400).json({ success: false, error: 'Tahap pencarian tidak valid.' });
      }
      // Ronde > 0 mencari hashtag generik tanpa judul lagu: dilewati agar cepat dan relevan.
      const items = round === 0 ? await discoverPlatformCandidates(song, platform, 0) : [];
      return res.status(200).json({
        success: true,
        stage: 'discover',
        platform,
        round,
        roundCount,
        items,
        providerErrors: Array.isArray((items as any).providerErrors) ? (items as any).providerErrors : [],
        capability: PLATFORM_CAPABILITIES[platform],
        hashtags: buildSongHashtags(song).tags,
      });
    }

    if (action === 'scan') {
      const sourceUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
      let parsed: URL;
      try {
        parsed = new URL(sourceUrl);
      } catch {
        return res.status(400).json({ success: false, error: 'URL sumber tidak valid.' });
      }
      if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) {
        return res.status(400).json({ success: false, error: 'URL sumber tidak diizinkan.' });
      }
      const platform = Object.entries(PLATFORM_HOSTS).find(([, hosts]) =>
        hosts.some((host) => parsed.hostname === host || parsed.hostname.endsWith('.' + host))
      )?.[0];
      if (!platform) return res.status(400).json({ success: false, error: 'URL bukan sumber platform yang didukung.' });
      const response = await findAmPresets(sourceUrl);
      const result = response?.result || {};
      const evidenceHashtags = [...new Set([
        ...(Array.isArray(result.presetHashtags) ? result.presetHashtags : []),
        ...(Array.isArray(result.scan?.evidenceHashtags) ? result.scan.evidenceHashtags : []),
      ])];
      const evidenceText = [
        result.video?.title,
        result.video?.description,
        ...(Array.isArray(result.scan?.evidenceTexts) ? result.scan.evidenceTexts : []),
      ].filter(Boolean).join(' ');
      return res.status(200).json({
        success: Boolean(response?.status && response?.result),
        stage: 'scan',
        platform,
        result,
        presetEvidence: Boolean((result.presetLinks || []).length || evidenceHashtags.length || containsPresetHashtag(evidenceText)),
        evidenceHashtags,
        error: response?.error || '',
      });
    }

    const data = await searchSongPresets(song, platforms, findAmPresets);
    return res.status(200).json({ success: true, data });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Pencarian lagu gagal diproses.';
    return res.status(502).json({ success: false, error: message });
  }
}
