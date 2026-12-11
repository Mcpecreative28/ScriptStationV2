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
const PLATFORM_LABELS = {
  tiktok: "TikTok", youtube: "YouTube", instagram: "Instagram",
  facebook: "Facebook", x: "X", threads: "Threads",
  bluesky: "Bluesky", mastodon: "Mastodon",
  snapchat: "Snapchat", kwai: "Kwai", twitch: "Twitch", vimeo: "Vimeo",
};
const PLATFORM_CAPABILITIES = {
  tiktok: { search: "direct + web index", scan: "metadata + komentar publik (best effort)", level: "deep" },
  youtube: { search: "direct + web index", scan: "metadata + komentar publik", level: "deep" },
  instagram: { search: "web index", scan: "Meta oEmbed + caption; komentar best effort", level: "partial" },
  facebook: { search: "web index", scan: "Meta oEmbed + metadata publik", level: "partial" },
  x: { search: "web index", scan: "public post metadata provider; replies unavailable", level: "partial" },
  threads: { search: "web index", scan: "Meta oEmbed + metadata publik", level: "partial" },
  bluesky: { search: "AT Protocol + web index", scan: "post + thread publik", level: "deep" },
  mastodon: { search: "web index", scan: "public status + conversation thread API", level: "deep" },
  snapchat: { search: "web index", scan: "metadata halaman publik", level: "metadata" },
  kwai: { search: "web index", scan: "metadata halaman publik", level: "metadata" },
  twitch: { search: "web index", scan: "metadata halaman publik", level: "metadata" },
  vimeo: { search: "web index", scan: "Vimeo oEmbed metadata", level: "metadata" },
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

function buildDiscoveryQueries(song, platform) {
  const { clean, words } = normalizeSearchTerms(song);
  const phrase = clean.replace(/["\\]/g, " ").trim();
  const partial = words.join(" ");
  const suffixes = platform === "youtube"
    ? ["alight motion preset", "alight motion edit", "AM preset XML", "preset lyrics edit", "Alight Motion tutorial"]
    : ["alight motion preset", "preset AM", "XML preset", "edit preset", "Alight Motion template"];
  const variants = [
    ...suffixes.map((suffix) => phrase + " " + suffix),
    partial + " alight motion preset",
    phrase + " edit preset",
    phrase + " preset",
  ];
  return [...new Set(variants)].filter((value) => value.length >= 3).slice(0, 6);
}

function scoreCandidateRelevance(candidate, song, platform) {
  const text = [candidate?.title, candidate?.description, candidate?.author].filter(Boolean).join(" ").toLowerCase();
  const { words } = normalizeSearchTerms(song);
  const meaningful = words.filter((word) => word.length >= 3);
  const matched = meaningful.filter((word) => text.includes(word)).length;
  const songScore = meaningful.length ? matched / meaningful.length : 0;
  const presetTerms = ["alight motion", "alightmotion", "preset", "xml", "am edit", "amedit", "shake", "velocity", "transition", "qr"];
  const presetScore = presetTerms.reduce((sum, term) => sum + (text.includes(term) ? 1 : 0), 0);
  const sourceBonus = candidate?.discoverySource?.includes("public search") ? 0.25 : 0;
  const platformBonus = candidate?.platformId === platform ? 0.1 : 0;
  return songScore * 5 + Math.min(presetScore, 4) * 0.55 + sourceBonus + platformBonus;
}

function rankCandidates(candidates, song, platform) {
  return [...candidates].sort((a, b) =>
    scoreCandidateRelevance(b, song, platform) - scoreCandidateRelevance(a, song, platform)
  );
}

async function searchYouTubeVideos(query) {
  const clients = [
    { name: "WEB", id: "1", version: "2.20241202.00.00", client: { clientName: "WEB", clientVersion: "2.20241202.00.00", hl: "id", gl: "ID" } },
    { name: "ANDROID", id: "3", version: "19.09.37", client: { clientName: "ANDROID", clientVersion: "19.09.37", androidSdkVersion: 30, hl: "id", gl: "ID" } },
  ];
  const attempts = await Promise.allSettled(clients.map(async (client) => {
    const response = await fetch("https://www.youtube.com/youtubei/v1/search?prettyPrint=false", {
      method: "POST",
      headers: {
        ...BROWSER_HEADERS,
        "Content-Type": "application/json",
        Accept: "application/json, text/plain, */*",
        Origin: "https://www.youtube.com",
        Referer: "https://www.youtube.com/",
        "X-Youtube-Client-Name": client.id,
        "X-Youtube-Client-Version": client.version,
      },
      body: JSON.stringify({ context: { client: client.client }, query }),
      signal: AbortSignal.timeout(5500),
    });
    if (!response.ok) throw new Error(client.name + " HTTP " + response.status);
    return collectInnertubeVideos(await response.json(), query);
  }));
  const videos = attempts.flatMap((attempt) => attempt.status === "fulfilled" ? attempt.value : []);
  if (!videos.length && attempts.every((attempt) => attempt.status === "rejected")) {
    throw new Error(attempts.map((attempt) => attempt.status === "rejected" ? attempt.reason?.message : "").filter(Boolean).join("; "));
  }
  return [...new Map(videos.map((video) => [video.url, video])).values()];
}


const BROWSER_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  "Accept-Language": "id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7",
  "Cache-Control": "no-cache",
  Pragma: "no-cache",
};

function collectTikTokVideosFromObject(payload, query) {
  const found = [], seen = new Set();
  const visit = (value) => {
    if (!value || typeof value !== "object") return;
    if (Array.isArray(value)) { for (const item of value) visit(item); return; }
    const candidate = value.itemStruct || value.aweme_info || value.awemeInfo || value;
    const id = String(candidate.id || candidate.awemeId || candidate.aweme_id || "");
    const desc = candidate.desc || candidate.description || "";
    const author = candidate.author || candidate.authorInfo || {};
    const uniqueId = author.uniqueId || author.unique_id || author.unique_id_str || "";
    if (/^\d{10,25}$/.test(id) && typeof desc === "string" && uniqueId && !seen.has(id)) {
      seen.add(id);
      const cover = candidate.video?.cover || candidate.video?.originCover || candidate.video?.dynamicCover || "";
      found.push({
        title: desc.slice(0, 240) || query,
        description: desc.slice(0, 900),
        url: "https://www.tiktok.com/@" + encodeURIComponent(uniqueId) + "/video/" + id,
        platform: "TikTok",
        platformId: "tiktok",
        author: "@" + uniqueId,
        cover,
        discoverySource: "TikTok public search page",
      });
    }
    for (const child of Object.values(value)) visit(child);
  };
  visit(payload);
  return found;
}

function collectTikTokVideosFromHtml(html, query) {
  const output = [], seen = new Set();
  const scripts = String(html || "").match(/<script[^>]+id=["'](?:SIGI_STATE|__UNIVERSAL_DATA_FOR_REHYDRATION__)["'][^>]*>[\s\S]*?<\/script>/gi) || [];
  for (const script of scripts) {
    const start = script.indexOf(">");
    const end = script.lastIndexOf("</script>");
    if (start < 0 || end <= start) continue;
    try { output.push(...collectTikTokVideosFromObject(JSON.parse(script.slice(start + 1, end)), query)); } catch {}
  }
  const anchorPattern = /href=["']\/@([a-zA-Z0-9._-]+)\/video\/(\d{10,25})[^"']*["']/gi;
  for (const match of String(html || "").matchAll(anchorPattern)) {
    const id = match[2];
    if (seen.has(id) || output.some((item) => item.url.endsWith("/" + id))) continue;
    seen.add(id);
    output.push({
      title: query,
      description: "",
      url: "https://www.tiktok.com/@" + encodeURIComponent(match[1]) + "/video/" + id,
      platform: "TikTok",
      platformId: "tiktok",
      author: "@" + match[1],
      discoverySource: "TikTok public search HTML",
    });
  }
  return [...new Map(output.map((item) => [item.url, item])).values()];
}

async function searchTikTokVideos(query) {
  const url = "https://www.tiktok.com/search/video?q=" + encodeURIComponent(query);
  const response = await fetch(url, {
    headers: {
      ...BROWSER_HEADERS,
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
      Referer: "https://www.tiktok.com/",
      "Upgrade-Insecure-Requests": "1",
      "Sec-Fetch-Dest": "document",
      "Sec-Fetch-Mode": "navigate",
      "Sec-Fetch-Site": "same-origin",
    },
    redirect: "follow",
    signal: AbortSignal.timeout(6500),
  });
  if (!response.ok) throw new Error("TikTok public search HTTP " + response.status);
  const html = await response.text();
  const videos = collectTikTokVideosFromHtml(html, query);
  if (!videos.length) throw new Error("TikTok merespons, tetapi data video publik tidak ditemukan pada halaman pencarian.");
  return videos.slice(0, 20);
}

async function searchBlueskyPosts(query) {
  const hosts = ["https://public.api.bsky.app", "https://api.bsky.app"];
  const errors = [];
  for (const host of hosts) {
    try {
      const endpoint = host + "/xrpc/app.bsky.feed.searchPosts?q=" + encodeURIComponent(query) + "&limit=25";
      const response = await fetch(endpoint, {
        headers: { ...BROWSER_HEADERS, Accept: "application/json", Referer: "https://bsky.app/" },
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) throw new Error("HTTP " + response.status);
      const payload = await response.json();
      return (payload.posts || []).map((post) => {
        const uri = String(post.uri || "");
        const rkey = uri.split("/").at(-1) || "";
        const handle = post.author?.handle || "";
        const text = post.record?.text || "";
        return {
          title: text.slice(0, 240) || query,
          description: text.slice(0, 900),
          url: handle && rkey ? "https://bsky.app/profile/" + encodeURIComponent(handle) + "/post/" + rkey : "",
          platform: "Bluesky",
          platformId: "bluesky",
          author: handle ? "@" + handle : "",
          discoverySource: "Bluesky AT Protocol public search (" + new URL(host).hostname + ")",
        };
      }).filter((item) => item.url);
    } catch (error) {
      errors.push(host + ": " + (error instanceof Error ? error.message : String(error)));
    }
  }
  throw new Error("Bluesky search unavailable — " + errors.join("; "));
}

function decodeSearchHtml(value) {
  return String(value || "")
    .replace(/&amp;/gi, "&").replace(/&quot;/gi, '"').replace(/&#39;|&#x27;/gi, "'")
    .replace(/&lt;/gi, "<").replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
}
function parseSearchHtml(html, platform, engine) {
  const output = [], seen = new Set();
  const anchors = String(html || "").match(/<a\b[^>]*>[\s\S]*?<\/a>/gi) || [];
  for (const anchor of anchors) {
    const attr = (name) => {
      const match = anchor.match(new RegExp("\\b" + name + "=[\\\"']([^\\\"']+)[\\\"']", "i"));
      return match ? decodeSearchHtml(match[1]) : "";
    };
    let href = attr("href");
    if (!href) continue;
    try {
      const parsed = new URL(href, engine === "duckduckgo" ? "https://duckduckgo.com" : engine === "yahoo" ? "https://search.yahoo.com" : "https://www.google.com");
      if (parsed.searchParams.has("uddg")) href = parsed.searchParams.get("uddg") || "";
      else if (parsed.pathname === "/url") href = parsed.searchParams.get("q") || parsed.searchParams.get("url") || "";
      else if (parsed.hostname.endsWith("search.yahoo.com") && parsed.searchParams.has("u")) href = parsed.searchParams.get("u") || "";
    } catch {}
    if (!href || !isPlatformUrl(href, platform) || seen.has(href)) continue;
    const title = decodeSearchHtml(anchor.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
    if (!title || title.length < 3 || /^(cache|translate|more results)$/i.test(title)) continue;
    seen.add(href);
    output.push({ title: title.slice(0, 240), url: href, description: "", platform: PLATFORM_LABELS[platform], platformId: platform, discoverySource: engine + " public web index" });
    if (output.length >= 25) break;
  }
  return output;
}
async function fetchSearchHtml(url, platform, engine) {
  const response = await fetch(url, {
    headers: {
      ...BROWSER_HEADERS,
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      Referer: engine === "duckduckgo" ? "https://duckduckgo.com/" : engine === "yahoo" ? "https://search.yahoo.com/" : "https://www.google.com/",
    },
    redirect: "follow",
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(engine + " search HTTP " + response.status);
  const html = await response.text();
  if (/captcha|unusual traffic|robot check|access denied/i.test(html.slice(0, 12000))) throw new Error(engine + " returned a bot-check page");
  return parseSearchHtml(html, platform, engine);
}

async function searchBingCandidates(song, platform) {
  const baseQueries = buildPlatformQueries(song, platform);
  const discoveryQueries = buildDiscoveryQueries(song, platform);
  const query = discoveryQueries[0] || baseQueries[0];
  const indexedQueries = [...new Set([discoveryQueries[1], baseQueries[1]])].filter(Boolean).slice(0, 2);
  const tasks = [
    ...indexedQueries.map(async (item) => {
      const url = "https://www.bing.com/search?format=rss&q=" + encodeURIComponent(item);
      const response = await fetch(url, {
        headers: {
          ...BROWSER_HEADERS,
          "User-Agent": "Mozilla/5.0 (compatible; ScriptStationAMFinder/2.3; +https://github.com/Mcpecreative28/ScriptStationV2)",
          Accept: "application/rss+xml,application/xml,text/xml,*/*;q=0.8",
          Referer: "https://www.bing.com/",
        },
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) throw new Error("Bing RSS HTTP " + response.status);
      return parseBingRss(await response.text(), platform);
    }),
    fetchSearchHtml("https://html.duckduckgo.com/html/?q=" + encodeURIComponent(query), platform, "duckduckgo"),
    fetchSearchHtml("https://www.google.com/search?gbv=1&num=20&q=" + encodeURIComponent(query), platform, "google"),
    fetchSearchHtml("https://search.yahoo.com/search?p=" + encodeURIComponent(query), platform, "yahoo"),
    fetchSearchHtml("https://www.google.com/search?tbm=vid&num=20&q=" + encodeURIComponent(query), platform, "google video"),
  ];
  const results = await Promise.allSettled(tasks);
  const found = results.flatMap((entry) => entry.status === "fulfilled" ? entry.value : []);
  const errors = results.filter((entry) => entry.status === "rejected").map((entry) => entry.reason?.message || "Search provider failed");
  if (!found.length && errors.length === results.length) throw new Error(errors.join("; "));
  found.providerErrors = errors;
  return found;
}

const SOCIALCRAWL_PLATFORM_MAP = {
  tiktok: "tiktok", instagram: "instagram", youtube: "youtube",
  facebook: "facebook", threads: "threads", x: "twitter",
};
function normalizeSocialCrawlItems(items) {
  const output = [];
  for (const row of Array.isArray(items) ? items : []) {
    const sourcePlatform = String(row?.platform || "").toLowerCase();
    const platformId = sourcePlatform === "twitter" ? "x" : sourcePlatform;
    if (!Object.prototype.hasOwnProperty.call(SOCIALCRAWL_PLATFORM_MAP, platformId)) continue;
    const post = row?.post && typeof row.post === "object" ? row.post : row;
    const content = post?.content && typeof post.content === "object" ? post.content : {};
    const author = post?.author && typeof post.author === "object" ? post.author : {};
    const url = post?.url || post?.permalink || post?.share_url || post?.web_url || "";
    if (typeof url !== "string" || !/^https:\/\//i.test(url) || !isPlatformUrl(url, platformId)) continue;
    const title = String(content.text || content.caption || post?.title || post?.text || post?.description || "").trim();
    const thumbnail = content.thumbnail_url || content.cover_url || content.thumbnail || post?.thumbnail_url || post?.cover || "";
    output.push({
      title: title.slice(0, 240) || "Video publik",
      description: String(content.text || content.caption || post?.description || "").slice(0, 1200),
      url,
      platform: PLATFORM_LABELS[platformId],
      platformId,
      author: author.username ? "@" + author.username : author.name || "",
      cover: typeof thumbnail === "string" ? thumbnail : "",
      discoverySource: "SocialCrawl native platform search",
    });
  }
  return [...new Map(output.map((item) => [item.url, item])).values()];
}
async function socialCrawlGet(path, params) {
  const apiKey = process.env.SOCIALCRAWL_API_KEY;
  if (!apiKey) throw new Error("SOCIALCRAWL_API_KEY belum dikonfigurasi.");
  const url = new URL("https://www.socialcrawl.dev/v1/" + path);
  for (const [key, value] of Object.entries(params || {})) if (value != null && value !== "") url.searchParams.set(key, String(value));
  const response = await fetch(url, {
    headers: { "x-api-key": apiKey, Accept: "application/json" },
    signal: AbortSignal.timeout(12000),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload?.success !== true) {
    const message = payload?.error?.message || payload?.message || ("SocialCrawl HTTP " + response.status);
    throw new Error(String(message).slice(0, 220));
  }
  return payload;
}
function collectSocialCrawlCommentText(items) {
  const comments = [], replies = [];
  const visit = (item, nested = false) => {
    if (!item || typeof item !== "object") return;
    const content = item.content && typeof item.content === "object" ? item.content : {};
    const value = String(content.text || item.text || item.message || item.body || "").trim();
    if (value) (nested ? replies : comments).push(value);
    const children = item.replies || item.children || item.comments || [];
    if (Array.isArray(children)) for (const child of children) visit(child, true);
  };
  for (const item of Array.isArray(items) ? items : []) visit(item, false);
  return { comments, replies };
}
async function scanSocialCrawlFallback(source) {
  const platform = source.platformId;
  if (!process.env.SOCIALCRAWL_API_KEY || !["tiktok", "youtube"].includes(platform)) return null;
  const path = platform === "tiktok" ? "tiktok/post" : "youtube/video";
  const commentPath = platform === "tiktok" ? "tiktok/post/comments" : "youtube/video/comments";
  const [detailPayload, commentPayload] = await Promise.all([
    socialCrawlGet(path, { url: source.url }),
    socialCrawlGet(commentPath, { url: source.url, max_items: 50 }),
  ]);
  const post = detailPayload?.data?.post || detailPayload?.data?.video || detailPayload?.data || {};
  const content = post.content || {};
  const author = post.author || {};
  const commentsData = commentPayload?.data?.items || commentPayload?.data?.comments || [];
  const { comments, replies } = collectSocialCrawlCommentText(commentsData);
  const description = String(content.text || content.caption || post.description || post.title || "");
  const allText = [description, ...comments, ...replies];
  const tags = new Set();
  for (const text of allText) {
    for (const tag of text.match(/#[a-z0-9_]+/gi) || []) {
      if (PRESET_HASHTAGS.includes(tag.toLowerCase())) tags.add(tag.toLowerCase());
    }
  }
  const presetLinks = [], otherLinks = [];
  for (const url of [...new Set(allText.flatMap(extractLinks))]) {
    if (isPresetUrl(url)) presetLinks.push({
      url,
      type: /alight\.link|alightcreative|alightmotion/i.test(url) ? "5mb" : "xml",
      title: "Preset Alight Motion",
    });
    else otherLinks.push({ url, label: classifyLink(url) });
  }
  const title = String(content.text || post.title || source.title || "Video publik");
  const thumbnail = content.thumbnail_url || content.cover_url || source.cover || "";
  return {
    status: true,
    result: {
      found: presetLinks.length > 0 || tags.size > 0,
      totalPresets: presetLinks.length,
      platform,
      author: author.username ? "@" + author.username : author.name || source.author || "",
      videoUrl: post.url || source.url,
      video: {
        title: title.slice(0, 240),
        description: description.slice(0, 4000),
        cover: typeof thumbnail === "string" ? thumbnail : "",
        duration: Number(content.duration_seconds || post.duration_seconds || 0),
        stats: post.engagement || {},
      },
      presetHashtags: [...tags],
      presetLinks,
      otherLinks,
      evidenceSources: [
        ...(description ? [platform === "tiktok" ? "SocialCrawl TikTok caption" : "SocialCrawl YouTube description"] : []),
        ...(comments.length ? ["SocialCrawl public comments"] : []),
        ...(replies.length ? ["SocialCrawl public replies"] : []),
      ],
      scan: { comments: comments.length, replies: replies.length, evidenceHashtags: [...tags] },
      message: "Pemindaian fallback menggunakan SocialCrawl setelah scraper utama gagal.",
    },
  };
}
async function scanVideoWithFallback(source, scanVideo) {
  try {
    const response = await scanVideo(source.url);
    if (response?.status && response?.result) return response;
    throw new Error(response?.error || "Scraper utama tidak mengembalikan hasil.");
  } catch (primaryError) {
    try {
      const fallback = await scanSocialCrawlFallback(source);
      if (fallback?.status && fallback?.result) return fallback;
    } catch (fallbackError) {
      const primary = primaryError instanceof Error ? primaryError.message : String(primaryError);
      const secondary = fallbackError instanceof Error ? fallbackError.message : String(fallbackError);
      throw new Error(primary + " · SocialCrawl fallback: " + secondary);
    }
    throw primaryError;
  }
}

async function searchSocialCrawlCandidates(song, platforms) {
  const apiKey = process.env.SOCIALCRAWL_API_KEY;
  const selected = [...new Set((platforms || []).filter((platform) => SOCIALCRAWL_PLATFORM_MAP[platform]))];
  if (!apiKey || !selected.length) return { byPlatform: new Map(), errors: new Map(), enabled: Boolean(apiKey) };
  const remotePlatforms = selected.map((platform) => SOCIALCRAWL_PLATFORM_MAP[platform]);
  const params = new URLSearchParams({ query: String(song).trim(), platforms: remotePlatforms.join(",") });
  if (selected.includes("tiktok")) params.set("tiktok.region", "ID");
  if (selected.includes("youtube")) params.set("youtube.region", "ID");
  const response = await fetch("https://www.socialcrawl.dev/v1/search/multi?" + params.toString(), {
    headers: { "x-api-key": apiKey, Accept: "application/json" },
    signal: AbortSignal.timeout(25000),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload?.success !== true) {
    const message = payload?.error?.message || payload?.message || ("SocialCrawl HTTP " + response.status);
    throw new Error(String(message).slice(0, 240));
  }
  const byPlatform = new Map(selected.map((platform) => [platform, []]));
  const normalized = normalizeSocialCrawlItems(payload?.data?.items);
  for (const candidate of normalized) byPlatform.get(candidate.platformId)?.push(candidate);
  const errors = new Map();
  for (const platform of selected) {
    const sourceKey = SOCIALCRAWL_PLATFORM_MAP[platform];
    const status = payload?.data?.sources?.[sourceKey];
    if (status?.status === "failed") errors.set(platform, "SocialCrawl: " + (status.error || "platform search failed"));
  }
  return { byPlatform, errors, enabled: true, creditsUsed: Number(payload?.credits_used || 0), creditsRemaining: Number(payload?.credits_remaining ?? NaN) };
}

async function discoverPlatformCandidates(song, platform, socialCandidates = [], socialError = "") {
  const directEnabled = ["youtube", "tiktok", "bluesky"].includes(platform);
  const queries = buildDiscoveryQueries(song, platform).slice(0, 4);
  const directSearch = platform === "youtube" ? searchYouTubeVideos
    : platform === "tiktok" ? searchTikTokVideos
    : platform === "bluesky" ? searchBlueskyPosts
    : null;
  const useSocialCrawl = socialCandidates.length > 0;
  const directSearches = !useSocialCrawl && directEnabled && directSearch ? queries.map((query) => directSearch(query)) : [];
  const [direct, indexed] = await Promise.all([
    Promise.allSettled(directSearches),
    useSocialCrawl
      ? Promise.resolve({ status: "fulfilled", value: [] })
      : searchBingCandidates(song, platform).then((value) => ({ status: "fulfilled", value }), (reason) => ({ status: "rejected", reason })),
  ]);
  const results = [
    ...socialCandidates,
    ...direct.flatMap((item) => item.status === "fulfilled" ? item.value : []),
    ...(indexed.status === "fulfilled" ? indexed.value : []),
  ];
  const providerErrors = [...new Set([
    ...(socialError ? [socialError] : []),
    ...direct.filter((item) => item.status === "rejected").map((item) => item.reason?.message || "Direct search gagal"),
    ...(indexed.status === "rejected" ? [indexed.reason?.message || "Web index gagal"] : []),
    ...(indexed.status === "fulfilled" ? (indexed.value.providerErrors || []) : []),
  ])];
  if (!results.length && providerErrors.length === direct.length + 1) {
    throw new Error(providerErrors.join(" | ") || "Semua provider pencarian gagal.");
  }
  const unique = [...new Map(results.filter((item) => item.url).map((item) => [item.url, item])).values()];
  const ranked = rankCandidates(unique, song, platform).slice(0, 30);
  ranked.providerErrors = providerErrors;
  return ranked;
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
  let socialSearch = { byPlatform: new Map(), errors: new Map(), enabled: false };
  let socialSearchError = "";
  try {
    socialSearch = await searchSocialCrawlCandidates(song, selected);
  } catch (error) {
    socialSearchError = "SocialCrawl: " + (error instanceof Error ? error.message : String(error));
  }
  const settled = await mapConcurrent(selected, 4, async (platform) => {
    try {
      return { platform, status: "fulfilled", value: await discoverPlatformCandidates(
        song, platform,
        socialSearch.byPlatform.get(platform) || [],
        socialSearch.errors.get(platform) || socialSearchError,
      ) };
    } catch (reason) {
      return { platform, status: "rejected", reason };
    }
  });
  const sources = [], warnings = [], failed = [];
  const providerDiagnostics = new Map();
  settled.forEach((entry) => {
    if (entry.status === "fulfilled") {
      sources.push(...entry.value);
      if (entry.value.providerErrors?.length) {
        providerDiagnostics.set(entry.platform, entry.value.providerErrors);
        warnings.push(PLATFORM_LABELS[entry.platform] + ": sebagian provider gagal — " + entry.value.providerErrors.join("; "));
      }
    } else {
      failed.push(entry.platform);
      const reason = entry.reason?.message || "semua provider tidak merespons";
      providerDiagnostics.set(entry.platform, [reason]);
      warnings.push(PLATFORM_LABELS[entry.platform] + ": " + reason);
    }
  });
  const uniqueSources = [...new Map(sources.map((source) => [source.url, source])).values()]
    .sort((a, b) => scoreCandidateRelevance(b, song, b.platformId) - scoreCandidateRelevance(a, song, a.platformId))
    .slice(0, 72);
  if (failed.length === selected.length) throw new Error("Indeks pencarian tidak tersedia. Coba kembali beberapa saat lagi.");

  const eligibleSources = uniqueSources.filter((source) => Object.prototype.hasOwnProperty.call(PLATFORM_HOSTS, source.platformId));
  const scanPriority = ["tiktok", "youtube", "bluesky", "instagram", "mastodon", "x", "facebook", "threads", "kwai", "snapchat", "twitch", "vimeo"];
  const scanQuota = { tiktok: 4, youtube: 4, bluesky: 1, instagram: 1, mastodon: 1, x: 1, facebook: 1, threads: 1, kwai: 1, snapchat: 1, twitch: 1, vimeo: 1 };
  const candidatesByPlatform = new Map(scanPriority.map((platform) => [
    platform,
    eligibleSources.filter((source) => source.platformId === platform),
  ]));
  const scanCandidates = [];
  const selectedUrls = new Set();
  for (const platform of scanPriority) {
    for (const candidate of (candidatesByPlatform.get(platform) || []).slice(0, scanQuota[platform] || 1)) {
      if (!selectedUrls.has(candidate.url)) {
        selectedUrls.add(candidate.url);
        scanCandidates.push(candidate);
      }
    }
  }
  for (let rank = 0; scanCandidates.length < 16 && rank < 30; rank++) {
    for (const platform of scanPriority) {
      const candidate = candidatesByPlatform.get(platform)?.[rank];
      if (candidate && !selectedUrls.has(candidate.url)) {
        selectedUrls.add(candidate.url);
        scanCandidates.push(candidate);
      }
      if (scanCandidates.length >= 16) break;
    }
  }
  const selectedScanCandidates = scanCandidates.slice(0, 16);
  const scans = await mapConcurrent(selectedScanCandidates, 4, async (source) => {
    const response = await scanVideoWithFallback(source, scanVideo);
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
    const evidenceHashtags = [...new Set([
      ...(Array.isArray(result.presetHashtags) ? result.presetHashtags : []),
      ...((result.scan?.evidenceHashtags && Array.isArray(result.scan.evidenceHashtags)) ? result.scan.evidenceHashtags : []),
    ])];
    const evidenceText = [source.title, source.description, result.video?.title, result.video?.description].filter(Boolean).join(" ");
    const presetEvidence = (result.presetLinks || []).length > 0 || evidenceHashtags.length > 0 || containsPresetHashtag(evidenceText);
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
      evidence: evidenceHashtags.length ? evidenceHashtags : (containsPresetHashtag(evidenceText) ? ["Hashtag pada metadata"] : []),
      evidenceSources: result.evidenceSources || [],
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
    platformCapabilities: selected.map((platform) => {
      const platformSources = sources.filter((source) => source.platformId === platform);
      const hasCandidate = platformSources.length > 0;
      const usesSocialCrawl = platformSources.some((source) => source.discoverySource === "SocialCrawl native platform search");
      const wasScanned = selectedScanCandidates.some((source) => source.platformId === platform);
      const scanFailed = scanFailures.some((failure) => failure.platform === PLATFORM_LABELS[platform]);
      return {
        id: platform,
        label: PLATFORM_LABELS[platform],
        ...PLATFORM_CAPABILITIES[platform],
        search: (usesSocialCrawl ? "SocialCrawl native search" : PLATFORM_CAPABILITIES[platform].search) + (providerDiagnostics.has(platform) ? " · provider gagal: " + [...new Set(providerDiagnostics.get(platform))].join("; ").slice(0, 180) : ""),
        searchStatus: failed.includes(platform) || (!hasCandidate && providerDiagnostics.has(platform)) ? "unavailable" : hasCandidate ? "results" : "no-results",
        scanStatus: wasScanned ? scanFailed ? "failed" : "scanned" : hasCandidate ? "candidate-only" : "no-candidate",
      };
    }),
    sources: uniqueSources, videos: videoReports, scan: { candidates: selectedScanCandidates.length, attempted: scans.length, failed: scanFailures.length, failures: scanFailures.slice(0, 8) }, presetLinks: [...presetMap.values()],
    channelLinks, otherLinks: [...linkMap.values()].filter((link) => link.label !== "WhatsApp"),
    warnings: [
      ...warnings,
      ...(!process.env.SOCIALCRAWL_API_KEY ? ["Provider pencarian native belum diaktifkan. Tambahkan SOCIALCRAWL_API_KEY di Vercel agar TikTok, Instagram, YouTube, Facebook, Threads, dan X memakai mesin pencarian platform khusus."] : []),
      "Hasil hanya mencakup konten publik yang berhasil diakses. Bio, komentar, dan balasan yang dibatasi platform tidak dijamin tersedia.",
    ],
    counts: {
      sources: uniqueSources.length, candidates: selectedScanCandidates.length, scanned: scans.length - scanFailures.length, scanFailed: scanFailures.length, videos: videoReports.length, presets: presetMap.size,
      comments: videoReports.reduce((sum, video) => sum + video.comments, 0),
      replies: videoReports.reduce((sum, video) => sum + video.replies, 0),
      channels: channelLinks.length,
    },
  };
}
module.exports = { PLATFORM_HOSTS, PLATFORM_LABELS, PLATFORM_CAPABILITIES, PRESET_HASHTAGS, containsPresetHashtag, buildSongHashtags, buildPlatformQuery, buildPlatformQueries, buildDiscoveryQueries, scoreCandidateRelevance, rankCandidates, parseBingRss, parseSearchHtml, collectInnertubeVideos, searchYouTubeVideos, collectTikTokVideosFromObject, collectTikTokVideosFromHtml, searchTikTokVideos, searchBlueskyPosts, normalizeSocialCrawlItems, searchSocialCrawlCandidates, scanSocialCrawlFallback, discoverPlatformCandidates, classifyLink, searchSongPresets };
