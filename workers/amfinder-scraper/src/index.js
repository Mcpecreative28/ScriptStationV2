const PLATFORM_HOSTS = {
  tiktok: ["tiktok.com"],
  youtube: ["youtube.com", "youtu.be"],
  instagram: ["instagram.com", "instagr.am"],
  facebook: ["facebook.com", "fb.watch", "fb.com"],
  x: ["x.com", "twitter.com"],
  threads: ["threads.net", "threads.com"],
  bluesky: ["bsky.app"],
  mastodon: ["mastodon.social", "mastodon.online", "mastodon.world", "mstdn.social", "fosstodon.org", "mas.to", "infosec.exchange", "techhub.social", "hachyderm.io", "social.vivaldi.net", "mastodon.art"],
  snapchat: ["snapchat.com"],
  kwai: ["kwai.com", "kwai-video.com"],
  twitch: ["twitch.tv"],
  vimeo: ["vimeo.com"],
};
const LABELS = { tiktok: "TikTok", youtube: "YouTube", instagram: "Instagram", facebook: "Facebook", x: "X", threads: "Threads", bluesky: "Bluesky", mastodon: "Mastodon", snapchat: "Snapchat", kwai: "Kwai", twitch: "Twitch", vimeo: "Vimeo" };
const HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  "Accept-Language": "id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7",
  "Cache-Control": "no-cache",
};
function isPlatformUrl(value, platform) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return false;
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    return (PLATFORM_HOSTS[platform] || []).some((domain) => host === domain || host.endsWith("." + domain));
  } catch { return false; }
}
function cleanText(value) {
  return String(value || "").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
}
function normalizeSong(song) {
  return String(song || "").replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 100);
}
function queriesFor(song, platform) {
  const suffixes = platform === "youtube"
    ? ["alight motion preset", "alight motion edit", "AM preset XML", "preset lyrics edit"]
    : ["alight motion preset", "preset AM", "XML preset", "edit preset"];
  return [...new Set(suffixes.map((suffix) => song + " " + suffix))].slice(0, 4);
}
function collectYouTube(payload, query) {
  const found = [], seen = new Set();
  const visit = (value) => {
    if (!value || typeof value !== "object") return;
    if (Array.isArray(value)) { for (const child of value) visit(child); return; }
    const renderer = value.videoRenderer || value.richItemRenderer?.content?.videoRenderer || value.compactVideoRenderer || value.gridVideoRenderer;
    const lockup = value.lockupViewModel;
    const id = renderer?.videoId || (lockup?.contentType === "LOCKUP_CONTENT_TYPE_VIDEO" ? lockup.contentId : "");
    if (id && !seen.has(id)) {
      seen.add(id);
      const title = renderer?.title?.runs?.map((x) => x.text || "").join("") || renderer?.title?.simpleText || lockup?.metadata?.lockupMetadataViewModel?.title?.content || query;
      const author = renderer?.ownerText?.runs?.map((x) => x.text || "").join("") || renderer?.shortBylineText?.runs?.map((x) => x.text || "").join("") || "";
      const thumbs = renderer?.thumbnail?.thumbnails || lockup?.contentImage?.thumbnailViewModel?.image?.sources || [];
      found.push({ title: String(title), description: "", url: "https://www.youtube.com/watch?v=" + id, platform: LABELS.youtube, platformId: "youtube", author, cover: thumbs.at(-1)?.url || thumbs.at(-1)?.src || "", discoverySource: "Cloudflare Worker · YouTube InnerTube" });
    }
    for (const [key, child] of Object.entries(value)) if (!["videoRenderer", "richItemRenderer", "compactVideoRenderer", "gridVideoRenderer"].includes(key)) visit(child);
  };
  visit(payload);
  return found;
}
async function searchYouTube(query) {
  const clients = [
    { id: "1", version: "2.20241202.00.00", client: { clientName: "WEB", clientVersion: "2.20241202.00.00", hl: "id", gl: "ID" } },
    { id: "3", version: "19.09.37", client: { clientName: "ANDROID", clientVersion: "19.09.37", androidSdkVersion: 30, hl: "id", gl: "ID" } },
  ];
  const attempts = await Promise.allSettled(clients.map(async (entry) => {
    const response = await fetch("https://www.youtube.com/youtubei/v1/search?prettyPrint=false", {
      method: "POST",
      headers: { ...HEADERS, "Content-Type": "application/json", Origin: "https://www.youtube.com", Referer: "https://www.youtube.com/", "X-Youtube-Client-Name": entry.id, "X-Youtube-Client-Version": entry.version },
      body: JSON.stringify({ context: { client: entry.client }, query }),
      signal: AbortSignal.timeout(7000),
    });
    if (!response.ok) throw new Error("YouTube InnerTube HTTP " + response.status);
    return collectYouTube(await response.json(), query);
  }));
  const results = attempts.flatMap((x) => x.status === "fulfilled" ? x.value : []);
  if (!results.length && attempts.every((x) => x.status === "rejected")) throw new Error(attempts.map((x) => x.reason?.message).join("; "));
  return results;
}
function collectTikTokObject(payload, query) {
  const found = [], seen = new Set();
  const visit = (value) => {
    if (!value || typeof value !== "object") return;
    if (Array.isArray(value)) { for (const child of value) visit(child); return; }
    const row = value.itemStruct || value.aweme_info || value.awemeInfo || value;
    const id = String(row.id || row.awemeId || row.aweme_id || "");
    const desc = String(row.desc || row.description || "");
    const author = row.author || row.authorInfo || {};
    const username = author.uniqueId || author.unique_id || author.unique_id_str || "";
    if (/^\d{10,25}$/.test(id) && username && !seen.has(id)) {
      seen.add(id);
      found.push({ title: desc.slice(0, 240) || query, description: desc.slice(0, 900), url: "https://www.tiktok.com/@" + encodeURIComponent(username) + "/video/" + id, platform: LABELS.tiktok, platformId: "tiktok", author: "@" + username, cover: row.video?.cover || row.video?.originCover || "", discoverySource: "Cloudflare Worker · TikTok public search" });
    }
    for (const child of Object.values(value)) visit(child);
  };
  visit(payload);
  return found;
}
function collectTikTokHtml(html, query) {
  const output = [];
  const scripts = String(html || "").match(/<script[^>]+id=["'](?:SIGI_STATE|__UNIVERSAL_DATA_FOR_REHYDRATION__)["'][^>]*>[\s\S]*?<\/script>/gi) || [];
  for (const script of scripts) {
    const start = script.indexOf(">"), end = script.lastIndexOf("</script>");
    if (start < 0 || end <= start) continue;
    try { output.push(...collectTikTokObject(JSON.parse(script.slice(start + 1, end)), query)); } catch {}
  }
  return output;
}
function collectTikWM(payload, query) {
  const rows = payload?.data?.videos || payload?.data?.items || [];
  return rows.map((row) => {
    const author = row.author || {};
    const username = author.unique_id || author.uniqueId || "";
    const id = String(row.video_id || row.aweme_id || row.id || "");
    const url = row.share_url || row.url || (username && id ? "https://www.tiktok.com/@" + encodeURIComponent(username) + "/video/" + id : "");
    if (!isPlatformUrl(url, "tiktok")) return null;
    const title = String(row.title || row.desc || query);
    return { title: title.slice(0, 240), description: title.slice(0, 900), url, platform: LABELS.tiktok, platformId: "tiktok", author: username ? "@" + username : "", cover: row.cover || row.origin_cover || "", discoverySource: "Cloudflare Worker · TikWM public search" };
  }).filter(Boolean);
}
async function searchTikTok(query) {
  const attempts = await Promise.allSettled([
    (async () => {
      const response = await fetch("https://www.tiktok.com/search/video?q=" + encodeURIComponent(query), { headers: { ...HEADERS, Accept: "text/html,application/xhtml+xml,*/*;q=0.8", Referer: "https://www.tiktok.com/" }, redirect: "follow", signal: AbortSignal.timeout(7000) });
      if (!response.ok) throw new Error("TikTok public search HTTP " + response.status);
      return collectTikTokHtml(await response.text(), query);
    })(),
    (async () => {
      const response = await fetch("https://www.tikwm.com/api/feed/search?keywords=" + encodeURIComponent(query) + "&count=20", { headers: { ...HEADERS, Accept: "application/json", Referer: "https://www.tikwm.com/" }, signal: AbortSignal.timeout(7000) });
      if (!response.ok) throw new Error("TikWM HTTP " + response.status);
      const payload = await response.json();
      if (payload.code !== 0 && payload.code !== "0") throw new Error(payload.msg || "TikWM returned no results");
      return collectTikWM(payload, query);
    })(),
  ]);
  const results = attempts.flatMap((x) => x.status === "fulfilled" ? x.value : []);
  if (!results.length && attempts.every((x) => x.status === "rejected")) throw new Error(attempts.map((x) => x.reason?.message).join("; "));
  return results;
}
async function handleSearch(body) {
  const song = normalizeSong(body.song);
  if (song.length < 2) throw new Error("song must contain at least 2 characters");
  const platforms = [...new Set((Array.isArray(body.platforms) ? body.platforms : ["tiktok", "youtube"]).filter((x) => x === "tiktok" || x === "youtube"))];
  const items = [], byPlatform = {}, diagnostics = {};
  for (const platform of platforms) {
    byPlatform[platform] = [];
    const queries = queriesFor(song, platform);
    const settled = await Promise.allSettled(queries.map((query) => platform === "youtube" ? searchYouTube(query) : searchTikTok(query)));
    for (const result of settled) {
      if (result.status === "fulfilled") byPlatform[platform].push(...result.value);
      else (diagnostics[platform] ||= []).push(result.reason?.message || "search failed");
    }
    byPlatform[platform] = [...new Map(byPlatform[platform].map((row) => [row.url, row])).values()];
    items.push(...byPlatform[platform]);
  }
  return { success: true, song, items, byPlatform, diagnostics, engine: "free-public-scraper", creditsUsed: 0 };
}
function json(data, status = 200, origin = "*") {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "GET,POST,OPTIONS", "Access-Control-Allow-Headers": "Content-Type,Authorization" } });
}
export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "*";
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "GET,POST,OPTIONS", "Access-Control-Allow-Headers": "Content-Type,Authorization" } });
    const url = new URL(request.url);
    if (url.pathname === "/health" && request.method === "GET") return json({ ok: true, service: "scriptstation-amfinder-scraper", engine: "free-public-scraper" }, 200, origin);
    if (url.pathname !== "/v1/search" || request.method !== "POST") return json({ success: false, error: "Not found" }, 404, origin);
    if (!env.AMFINDER_SCRAPER_TOKEN) return json({ success: false, error: "Configure AMFINDER_SCRAPER_TOKEN before enabling this worker." }, 503, origin);
    const token = request.headers.get("Authorization") || "";
    if (token !== "Bearer " + env.AMFINDER_SCRAPER_TOKEN) return json({ success: false, error: "Unauthorized" }, 401, origin);
    try {
      const body = await request.json();
      const result = await handleSearch(body);
      return json(result, 200, origin);
    } catch (error) {
      return json({ success: false, error: error instanceof Error ? error.message : "Search failed" }, 400, origin);
    }
  },
};
