export const maxDuration = 60;
export const config = { maxDuration: 60 };
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { findAmPresets } = require('../server/amfinder-preset-scraper.cjs') as {
  findAmPresets: (url: string) => Promise<{ status: boolean; result?: Record<string, any>; error?: string }>;
};
const { searchSongPresets } = require('../server/amfinder-song-search.cjs') as {
  searchSongPresets: (song: string, platforms: string[], scanVideo: typeof findAmPresets) => Promise<Record<string, any>>;
};
const { searchExtra, mergeExtra } = require('../server/amfinder-extra-providers.cjs') as {
  searchExtra: (song: string, platforms?: string[]) => Promise<unknown[]>;
  mergeExtra: (data: Record<string, any>, extra: unknown[]) => Record<string, any>;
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
    const extraSearch = searchExtra(song, platforms);
    const main = await searchSongPresets(song, platforms, findAmPresets);
    const data = mergeExtra(main, await extraSearch);
    return res.status(200).json({ success: true, data });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Pencarian lagu gagal diproses.';
    return res.status(502).json({ success: false, error: message });
  }
}
