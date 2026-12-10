const PLATFORM_HOSTS = {
  tiktok: ["tiktok.com"],
  youtube: ["youtube.com", "youtu.be"],
  instagram: ["instagram.com", "instagr.am"],
  facebook: ["facebook.com", "fb.watch", "fb.com"],
  x: ["x.com", "twitter.com"],
  threads: ["threads.net", "threads.com"],
  capcut: ["capcut.com"],
};
const PLATFORM_LABELS = {
  tiktok: "TikTok", youtube: "YouTube", instagram: "Instagram",
  facebook: "Facebook", x: "X", threads: "Threads", capcut: "CapCut",
};

function decodeEntities(value) {
  return String(value || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/gi, "&").replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">").replace(/&quot;/gi, '"')
    .replace(/&#39;|&#x27;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .trim();
}
function readTag(block, tag) {
  const match = String(block || "").match(new RegExp("<" + tag + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + tag + ">", "i"));
  return match ? decodeEntities(match[1]).replace(/<[^>]+>/g, " ").trim() : "";
}
function isPlatformUrl(value, platform) {
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "https:" || parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    return (PLATFORM_HOSTS[platform] || []).some((domain) => host === domain || host.endsWith("." + domain));
  } catch { return false; }
}
function parseBingRss(xml, platform) {
  const items = String(xml || "").match(/<item(?:\s[^>]*)?>[\s\S]*?<\/item>/gi) || [];
  const output = [], seen = new Set();
  for (const item of items) {
    const title = readTag(item, "title"), url = readTag(item, "link"), description = readTag(item, "description");
    if (!url || !isPlatformUrl(url, platform) || seen.has(url)) continue;
    seen.add(url);
    output.push({ title: title || url, url, description: description.slice(0, 900), platform: PLATFORM_LABELS[platform], platformId: platform });
  }
  return output;
}

function collectInnertubeVideos(payload, query) {
  const found = [], seen = new Set();
  const visit = (value) => {
    if (!value || typeof value !== "object") return;
    if (Array.isArray(value)) { for (const item of value) visit(item); return; }
    const renderer = value.videoRenderer || value.richItemRenderer?.content?.videoRenderer || value.compactVideoRenderer;
    if (renderer?.videoId && !seen.has(renderer.videoId)) {
      seen.add(renderer.videoId);
      const title = (renderer.title?.runs || []).map((run) => run.text || "").join("") || renderer.title?.simpleText || query;
      const author = (renderer.ownerText?.runs || renderer.shortBylineText?.runs || []).map((run) => run.text || "").join("");
      const thumbnails = renderer.thumbnail?.thumbnails || [];
      found.push({ title, url: "https://www.youtube.com/watch?v=" + renderer.videoId, description: "", platform: "YouTube", platformId: "youtube", author, cover: thumbnails.at(-1)?.url || "", discoverySource: "YouTube public search" });
    }
    for (const [key, child] of Object.entries(value)) if (!["videoRenderer", "richItemRenderer", "compactVideoRenderer"].includes(key)) visit(child);
  };
  visit(payload);
  return found;
}

async function searchYouTubeVideos(query) {
  const response = await fetch("https://www.youtube.com/youtubei/v1/search?prettyPrint=false", {
    method: "POST",
    headers: { "Content-Type": "application/json", "User-Agent": "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36", Origin: "https://www.youtube.com", Referer: "https://www.youtube.com/" },
    body: JSON.stringify({ context: { client: { clientName: "WEB", clientVersion: "2.20241202.00.00", hl: "id", gl: "ID" } }, query }),
    signal: AbortSignal.timeout(6500),
  });
  if (!response.ok) throw new Error("YouTube search HTTP " + response.status);
  return collectInnertubeVideos(await response.json(), query);
}

function slugifySong(value) {
  return String(value || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 48);
}
const PRESET_HASHTAGS = [
  "#alightmotion",
  "#alightmotionedit",
  "#alightmotionedits",
  "#alightmotionpreset",
  "#alightmotionpresets",
  "#alightmotiontutorial",
  "#alightmotionpro",
  "#alightmotionindonesia",
  "#alightmotionindo",
  "#am",
  "#amedit",
  "#amedits",
  "#ampreset",
  "#ampresets",
  "#amindonesia",
  "#amindo",
  "#presetam",
  "#presetalightmotion",
  "#preset",
  "#presets",
  "#preset5mb",
  "#presetdibawah5mb",
  "#presetam5mb",
  "#am5mb",
  "#5mb",
  "#presetxml",
  "#xml",
  "#xmlalightmotion",
  "#amxml",
  "#presetqr",
  "#qralightmotion",
  "#qr",
  "#presetlink",
  "#presetfree",
  "#presetgratis",
  "#shake",
  "#presetshake",
  "#shakes",
  "#transition",
  "#transitions",
  "#amtransition",
  "#velocity",
  "#velocityedit",
  "#amvelocity",
  "#cc",
  "#coloring",
  "#amcc",
  "#presetcc",
  "#graph",
  "#amgraph",
  "#keyframe",
  "#3d",
  "#3dedit",
  "#am3d",
  "#typography",
  "#amtext",
  "#presettext",
  "#presettipografi",
  "#presetlirik",
  "#jedagjedug",
  "#presetjj",
  "#jjam",
  "#presetjedagjedug",
  "#mograph",
  "#motiongraphics",
  "#editor",
  "#editorberkelas",
  "#editorindonesia"
];
function buildSongHashtags(song) {
  const compact = String(song || "").trim().replace(/\s+/g, " ");
  return { compact, tags: [...PRESET_HASHTAGS] };
}
function containsPresetHashtag(value) {
  const text = String(value || "");
  return PRESET_HASHTAGS.some((tag) =>
    new RegExp("(^|[^a-z0-9_])" + tag + "(?![a-z0-9_])", "i").test(text)
  );
}
function normalizeSearchTerms(song) {
  const clean = String(song || "").replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 100);
  if (clean.length < 2) throw new Error("Kata kunci minimal 2 karakter.");
  const words = [...new Set(clean.toLowerCase().split(/\s+/).filter((word) => word.length >= 2))];
  return { clean, words };
}
function buildPlatformQueries(song, platform) {
  if (!PLATFORM_HOSTS[platform]) throw new Error("Platform tidak didukung.");
  const { clean, words } = normalizeSearchTerms(song);
  const domains = PLATFORM_HOSTS[platform].map((domain) => "site:" + domain).join(" OR ");
  // Discovery must stay broad. Hashtags are verified after a candidate video
  // is fetched; putting all 68 tags into RSS queries suppresses useful results.
  const safePhrase = clean.replace(/["\\]/g, " ").trim();
  const phrase = "(" + domains + ') "' + safePhrase + '"';
  const partialTerms = words.map((word) => '"' + word.replace(/["\\]/g, "") + '"').join(" OR ");
  const partial = "(" + domains + ") (" + partialTerms + ")";
  return [...new Set([phrase, partial])];
}
function buildPlatformQuery(song, platform) {
  const queries = buildPlatformQueries(song, platform);
  return queries.join(" OR ");
}
function extractLinks(text) {
  const matches = String(text || "").match(/(?:https?:\/\/|www\.)[^\s<>"'\x60()[\]{}]+/gi) || [];
  const out = [];
  for (let value of matches) {
    value = value.replace(/[.,!?;:]+$/g, "").replace(/[)\]}]+$/g, "");
    if (/^www\./i.test(value)) value = "https://" + value;
    try {
      const parsed = new URL(value);
      if (parsed.protocol === "https:" && !parsed.username && !parsed.password) out.push(parsed.toString());
    } catch {}
  }
  return [...new Set(out)];
}
function classifyLink(url) {
  let host = "";
  try { host = new URL(url).hostname.toLowerCase().replace(/^www\./, ""); } catch {}
  if (host === "whatsapp.com" || host.endsWith(".whatsapp.com") || host === "wa.me") return "WhatsApp";
  if (/^(alight\.link|alightcreative\.com|alightmotion\.com)$/.test(host)) return "Alight Motion";
  if (/^(drive\.google\.com|drive\.usercontent\.google\.com|mediafire\.com|sfile\.mobi|mega\.nz|dropbox\.com|pixeldrain\.com|gofile\.io|catbox\.moe|we\.tl|1drv\.ms|onedrive\.live\.com)$/.test(host)) return "File / XML";
  if (/^(s\.id|bit\.ly|tinyurl\.com|cutt\.ly|t\.co|rb\.gy|linktr\.ee|heylink\.me|beacons\.ai|taplink\.cc|snipfeed\.co)$/.test(host)) return "Shortlink / Bio";
  return "Tautan lain";
}
function isPresetUrl(url) {
  return /alight\.link|alightcreative\.com|alightmotion\.com|drive\.google|mediafire|sfile\.mobi|mega\.nz|dropbox|pixeldrain|gofile|catbox|we\.tl|1drv\.ms|onedrive/i.test(url);
}
async function mapConcurrent(items, limit, worker) {
  const queue = [...items], output = [];
  await Promise.all(Array.from({ length: Math.min(limit, queue.length) }, async () => {
    while (queue.length) {
      const item = queue.shift();
      if (!item) continue;
      try { output.push(await worker(item)); } catch (error) { output.push({ error: error instanceof Error ? error.message : String(error), item }); }
    }
  }));
  return output;
}
async function searchSongPresets(song, platforms, scanVideo) {
  const selected = [...new Set((Array.isArray(platforms) ? platforms : Object.keys(PLATFORM_HOSTS))
    .filter((platform) => Object.prototype.hasOwnProperty.call(PLATFORM_HOSTS, platform)))];
  if (!selected.length) throw new Error("Pilih setidaknya satu platform.");
  const { tags } = buildSongHashtags(song);
  const settled = await Promise.allSettled(selected.map(async (platform) => {
    const queries = buildPlatformQueries(song, platform);
    const results = await Promise.allSettled(queries.map(async (query) => {
      const url = "https://www.bing.com/search?format=rss&q=" + encodeURIComponent(query);
      const response = await fetch(url, {
        headers: { "User-Agent": "Mozilla/5.0 (compatible; ScriptStationAMFinder/2.1)", Accept: "application/rss+xml,application/xml,text/xml" },
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error("HTTP " + response.status);
      return parseBingRss(await response.text(), platform);
    }));
    const found = results.flatMap((entry) => entry.status === "fulfilled" ? entry.value : []);
    if (!found.length && results.every((entry) => entry.status === "rejected")) throw new Error("Semua variasi pencarian gagal.");
    return [...new Map(found.map((item) => [item.url, item])).values()];
  }));
  const sources = [], warnings = [], failed = [];
  settled.forEach((entry, index) => {
    if (entry.status === "fulfilled") sources.push(...entry.value);
    else { failed.push(selected[index]); warnings.push(PLATFORM_LABELS[selected[index]] + ": indeks publik tidak merespons."); }
  });
  const uniqueSources = [...new Map(sources.map((source) => [source.url, source])).values()].slice(0, 30);
  if (failed.length === selected.length) throw new Error("Indeks pencarian tidak tersedia. Coba kembali beberapa saat lagi.");

  const eligibleSources = uniqueSources.filter((source) => ["tiktok", "youtube", "instagram"].includes(source.platformId));
  const youtubeCandidates = eligibleSources.filter((source) => source.platformId === "youtube").slice(0, 6);
  const otherCandidates = eligibleSources.filter((source) => source.platformId !== "youtube");
  const scanCandidates = [...youtubeCandidates, ...otherCandidates].slice(0, 12);
  const scans = await mapConcurrent(scanCandidates, 2, async (source) => {
    const response = await scanVideo(source.url);
    if (!response?.status || !response?.result) throw new Error(response?.error || "Video tidak dapat dipindai.");
    return { source, result: response.result };
  });
  const presetMap = new Map(), linkMap = new Map();
  const videoReports = [];
  const scanFailures = [];
  for (const entry of scans) {
    if (entry.error) {
      scanFailures.push({ url: entry.item?.url || "", platform: entry.item?.platform || "", error: entry.error });
      continue;
    }
    const { source, result } = entry;
    const presetEvidence = (result.presetLinks || []).length > 0 ||
      containsPresetHashtag([source.title, source.description, result.video?.title, result.video?.description].filter(Boolean).join(" "));
    if (presetEvidence) videoReports.push({
      title: result.video?.title || source.title,
      url: result.videoUrl || source.url,
      platform: source.platform,
      author: result.author || "",
      cover: result.video?.cover || "",
      duration: result.video?.duration || 0,
      stats: result.video?.stats || {},
      comments: result.scan?.comments || 0,
      replies: result.scan?.replies || 0,
      presetCount: (result.presetLinks || []).length,
      message: result.message || "",
    });
    for (const preset of result.presetLinks || []) {
      if (preset?.url && !presetMap.has(preset.url)) presetMap.set(preset.url, { ...preset, sourceUrl: source.url, platform: source.platform });
    }
    for (const link of result.otherLinks || []) {
      if (link?.url && !linkMap.has(link.url)) linkMap.set(link.url, { url: link.url, label: classifyLink(link.url), sourceUrl: source.url, platform: source.platform });
    }
  }
  for (const source of uniqueSources) {
    for (const url of extractLinks(source.title + " " + source.description)) {
      if (isPresetUrl(url) && !presetMap.has(url)) presetMap.set(url, {
        url, type: /alight\.link|alightcreative|alightmotion/i.test(url) ? "5mb" : "xml",
        title: "Preset Alight Motion", sourceUrl: source.url, platform: source.platform,
      });
      const label = classifyLink(url);
      if ((label === "WhatsApp" || label === "Shortlink / Bio") && !linkMap.has(url)) linkMap.set(url, { url, label, sourceUrl: source.url, platform: source.platform });
    }
  }
  const channelLinks = [...linkMap.values()].filter((link) => link.label === "WhatsApp");
  return {
    song: String(song).trim(), hashtags: tags, queried: selected.map((platform) => PLATFORM_LABELS[platform]),
    sources: uniqueSources, videos: videoReports, scan: { candidates: scanCandidates.length, attempted: scans.length, failed: scanFailures.length, failures: scanFailures.slice(0, 8) }, presetLinks: [...presetMap.values()],
    channelLinks, otherLinks: [...linkMap.values()].filter((link) => link.label !== "WhatsApp"),
    warnings: [...warnings, "Hasil berasal dari indeks web publik dan video publik yang berhasil dipindai. Bio/komentar yang tidak diindeks atau dibatasi platform tidak dijamin muncul."],
    counts: {
      sources: uniqueSources.length, candidates: scanCandidates.length, scanned: scans.length - scanFailures.length, scanFailed: scanFailures.length, videos: videoReports.length, presets: presetMap.size,
      comments: videoReports.reduce((sum, video) => sum + video.comments, 0),
      replies: videoReports.reduce((sum, video) => sum + video.replies, 0),
      channels: channelLinks.length,
    },
  };
}
module.exports = { PLATFORM_HOSTS, PRESET_HASHTAGS, containsPresetHashtag, buildSongHashtags, buildPlatformQuery, buildPlatformQueries, parseBingRss, collectInnertubeVideos, searchYouTubeVideos, classifyLink, searchSongPresets };
