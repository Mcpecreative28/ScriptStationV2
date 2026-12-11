// Keyless sources that answered from a Vercel datacenter IP (checked 2026-12-11).
const UA = { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36" };
const PRESET_LINK = /https?:\/\/[^\s<>"')\]]*(?:alight\.link|alightcreative\.com|drive\.google\.com|mediafire\.com|sfile\.mobi|mega\.nz|pixeldrain\.com|gofile\.io)[^\s<>"')\]]*/gi;

async function getJson(url) {
  const response = await fetch(url, { headers: UA, signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error("HTTP " + response.status);
  return response.json();
}

async function tiktok(song) {
  const payload = await getJson("https://api.nexray.eu.cc/search/tiktok?q=" + encodeURIComponent(song + " preset am"));
  if (!payload?.status) throw new Error(payload?.error || "NexRay gagal");
  return (payload.result || [])
    .filter((item) => item?.id && item?.author?.nickname)
    .map((item) => ({
      title: String(item.title || song).slice(0, 240),
      description: String(item.title || ""),
      url: "https://www.tiktok.com/@" + encodeURIComponent(item.author.nickname) + "/video/" + item.id,
      author: "@" + item.author.nickname,
      cover: item.cover || "",
    }));
}

async function bluesky(song) {
  for (const query of [song + " preset", song]) {
    const payload = await getJson("https://api.bsky.app/xrpc/app.bsky.feed.searchPosts?limit=15&q=" + encodeURIComponent(query));
    const posts = (payload.posts || []).filter((post) => post?.author?.handle && post?.uri);
    if (posts.length) return posts.map((post) => ({
      title: String(post.record?.text || song).slice(0, 240),
      description: String(post.record?.text || ""),
      url: "https://bsky.app/profile/" + post.author.handle + "/post/" + post.uri.split("/").pop(),
      author: "@" + post.author.handle,
      cover: "",
    }));
  }
  return [];
}

// Mastodon has no anonymous full-text search, so read public tag timelines
// and keep only posts that mention a word from the song title.
async function mastodon(song) {
  const words = song.toLowerCase().split(/\s+/).filter((word) => word.length >= 3);
  const tags = ["alightmotion", "jedagjedug", song.toLowerCase().replace(/[^a-z0-9]/g, "")].filter(Boolean);
  const lists = await Promise.all(tags.map((tag) => getJson("https://mastodon.social/api/v1/timelines/tag/" + tag + "?limit=20").catch(() => [])));
  return lists.flat()
    .map((post) => ({ post, text: String(post?.content || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() }))
    .filter(({ post, text }) => post?.url && words.some((word) => text.toLowerCase().includes(word)))
    .map(({ post, text }) => ({
      title: text.slice(0, 240),
      description: text,
      url: post.url,
      author: "@" + (post.account?.acct || ""),
      cover: post.media_attachments?.[0]?.preview_url || "",
    }));
}

const PROVIDERS = {
  tiktok: { label: "TikTok", source: "NexRay search", search: tiktok },
  bluesky: { label: "Bluesky", source: "Bluesky public API", search: bluesky },
  mastodon: { label: "Mastodon", source: "Mastodon tag timeline", search: mastodon },
};

async function searchExtra(song, platforms) {
  const ids = Object.keys(PROVIDERS).filter((id) => !platforms || platforms.includes(id));
  const settled = await Promise.allSettled(ids.map((id) => PROVIDERS[id].search(song)));
  return ids.map((id, index) => ({
    id,
    items: settled[index].status === "fulfilled" ? settled[index].value.slice(0, 15) : [],
  }));
}

function mergeExtra(data, extra) {
  data.sources ||= [];
  data.videos ||= [];
  data.presetLinks ||= [];
  const seen = new Set(data.sources.map((item) => item.url));
  const videoUrls = new Set(data.videos.map((item) => item.url));
  const presetUrls = new Set(data.presetLinks.map((item) => item.url));
  for (const { id, items } of extra) {
    if (!items.length) continue;
    const { label, source } = PROVIDERS[id];
    for (const item of items) {
      if (!seen.has(item.url)) {
        seen.add(item.url);
        data.sources.push({ ...item, platform: label, platformId: id, discoverySource: source });
      }
      const links = item.description.match(PRESET_LINK) || [];
      for (const url of links) {
        if (presetUrls.has(url)) continue;
        presetUrls.add(url);
        data.presetLinks.push({ url, title: "Preset Alight Motion", type: /alight/i.test(url) ? "5mb" : "xml", sourceUrl: item.url, platform: label });
      }
      if (!videoUrls.has(item.url) && (links.length || /preset|alight|xml|jedag/i.test(item.description))) {
        videoUrls.add(item.url);
        data.videos.push({
          title: item.title, url: item.url, platform: label, author: item.author, cover: item.cover,
          duration: 0, stats: {}, comments: 0, replies: 0, presetCount: links.length,
          evidence: ["Caption"], evidenceSources: [source], message: "",
        });
      }
    }
    for (const row of data.platformCapabilities || []) {
      if (row.id !== id || row.searchStatus === "results") continue;
      row.searchStatus = "results";
      row.search = source;
      row.scanStatus = "candidate-only";
    }
    data.warnings = (data.warnings || []).filter((warning) => !warning.startsWith(label + ":"));
  }
  if (data.counts) Object.assign(data.counts, { sources: data.sources.length, videos: data.videos.length, presets: data.presetLinks.length });
  return data;
}

module.exports = { searchExtra, mergeExtra };
