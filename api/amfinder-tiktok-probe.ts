import type { VercelRequest, VercelResponse } from '@vercel/node';
const { fetchTikTokHashtagJson } = require('../server/amfinder-song-search.cjs') as {
  fetchTikTokHashtagJson: (tag: string) => Promise<Array<{ title?: string; url: string; author?: string; cover?: string }>>;
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  if (req.method !== 'GET') return res.status(405).json({ ok: false, error: 'Method not allowed.' });
  const tag = typeof req.query.tag === 'string' ? req.query.tag.toLowerCase() : '';
  if (tag !== 'presetalightmotion') return res.status(404).json({ ok: false, error: 'Probe tag not allowed.' });
  try {
    const videos = await fetchTikTokHashtagJson(tag);
    return res.status(200).json({
      ok: true,
      tag,
      count: videos.length,
      sample: videos.slice(0, 3).map((item) => ({
        title: item.title || '',
        url: item.url,
        author: item.author || '',
        cover: item.cover || '',
      })),
    });
  } catch (error) {
    return res.status(502).json({
      ok: false,
      tag,
      error: error instanceof Error ? error.message : 'TikTok endpoint probe failed.',
    });
  }
}
