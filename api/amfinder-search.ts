export const maxDuration = 60;
export const config = { maxDuration: 60 };

import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { findAmPresets } = require('./amfinder-preset-scraper.cjs') as {
  findAmPresets: (url: string) => Promise<{ status: boolean; result?: { presetLinks?: Array<Record<string, unknown>> } }>;
};
const { searchAmPresets } = require('./amfinder-search.cjs') as {
  searchAmPresets: (query: string, platforms: string[] | undefined, finder: typeof findAmPresets) => Promise<{
    query: string;
    queried: string[];
    sources: Array<{ title: string; url: string; description: string; platform: string; inspected: boolean }>;
    presetLinks: Array<Record<string, unknown>>;
    warnings: string[];
    counts: { sources: number; presets: number; inspected: number };
  }>;
};

export default async function handler(req: any, res: any) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, error: 'Method tidak diizinkan.' });
  }

  const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
  const platforms = Array.isArray(req.body?.platforms)
    ? req.body.platforms.filter((item: unknown): item is string => typeof item === 'string')
    : undefined;

  if (query.length < 2 || query.length > 100) {
    return res.status(400).json({ success: false, error: 'Kata kunci harus berisi 2–100 karakter.' });
  }

  try {
    const data = await searchAmPresets(query, platforms, findAmPresets);
    return res.status(200).json({ success: true, data });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Pencarian gagal diproses.';
    return res.status(502).json({ success: false, error: message });
  }
}
