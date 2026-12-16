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
  tiktok: { search: "TikTok public hashtag JSON + TikWM + multi-index fallback", scan: "oEmbed/TikWM metadata + komentar publik (best effort)", level: "deep" },
  youtube: { search: "YouTube Data API v3 + InnerTube + multi-index fallback", scan: "player metadata + komentar/balasan publik", level: "deep" },
  instagram: { search: "Google/Bing/Yahoo/Brave public index; no general global search API", scan: "Meta oEmbed + caption; komentar best effort", level: "partial" },
  facebook: { search: "Google/Bing/Yahoo/Brave public index", scan: "Meta oEmbed + metadata publik", level: "partial" },
  x: { search: "Google/Bing/Yahoo/Brave public index", scan: "public post metadata provider; replies unavailable", level: "partial" },
  threads: { search: "Google/Bing/Yahoo/Brave public index", scan: "Meta oEmbed + metadata publik", level: "partial" },
  bluesky: { search: "AT Protocol public search + 68 direct hashtag lookups + web index", scan: "post + thread publik", level: "deep" },
  mastodon: { search: "Public hashtag timelines on Mastodon instances + web index", scan: "public status + conversation thread API", level: "deep" },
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
    const renderer = value.videoRenderer || value.richItemRenderer?.content?.videoRenderer || value.compactVideoRenderer || value.gridVideoRenderer || value.playlistVideoRenderer;
    const lockup = value.lockupViewModel;
    const videoId = renderer?.videoId || (lockup?.contentType === "LOCKUP_CONTENT_TYPE_VIDEO" ? lockup.contentId : "");
    if (videoId && !seen.has(videoId)) {
      seen.add(videoId);
      const titleRuns = renderer?.title?.runs || lockup?.metadata?.lockupMetadataViewModel?.title?.content?.runs || [];
      const title = titleRuns.map((run) => run.text || "").join("") || renderer?.title?.simpleText || lockup?.metadata?.lockupMetadataViewModel?.title?.content || query;
      const authorRuns = renderer?.ownerText?.runs || renderer?.shortBylineText?.runs || lockup?.metadata?.lockupMetadataViewModel?.metadata?.content?.runs || [];
      const author = authorRuns.map((run) => run.text || "").join("");
      const thumbnails = renderer?.thumbnail?.thumbnails || lockup?.contentImage?.thumbnailViewModel?.image?.sources || [];
      found.push({ title: String(title), url: "https://www.youtube.com/watch?v=" + videoId, description: "", platform: "YouTube", platformId: "youtube", author, cover: thumbnails.at(-1)?.url || thumbnails.at(-1)?.src || "", discoverySource: "YouTube public search" });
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

function buildHashtagDiscoveryQueries(platform) {
  if (!PLATFORM_HOSTS[platform]) throw new Error("Platform tidak didukung.");
  const domains = PLATFORM_HOSTS[platform].map((domain) => "site:" + domain).join(" OR ");
  const groups = [];
  const batchSize = ["tiktok", "bluesky", "mastodon"].includes(platform) ? 4 : 17;
  for (let index = 0; index < PRESET_HASHTAGS.length; index += batchSize) {
    const tags = PRESET_HASHTAGS.slice(index, index + batchSize).map((tag) => '"' + tag + '"');
    groups.push("(" + domains + ") (" + tags.join(" OR ") + ")");
  }
  return groups;
}

function normalizeNativeSearchQuery(query, platform) {
  let value = String(query || "").replace(/\bsite:[^\s)]+/gi, " ").replace(/[()"]/g, " ").trim();
  if (platform === "youtube") value = value.replace(/\s+OR\s+/gi, " | ");
  else value = value.replace(/\s+OR\s+/gi, " ");
  return value.replace(/\s+/g, " ").trim().slice(0, 450);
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

async function searchYouTubeDataApi(query) {
  const key = String(process.env.YOUTUBE_API_KEY || "").trim();
  if (!key) return [];
  const cleanQuery = String(query || "")
    .replace(/\bsite:[^\s)]+/gi, " ")
    .replace(/[()"]/g, " ")
    .replace(/\s+OR\s+/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 450);
  if (!cleanQuery) return [];
  const params = new URLSearchParams({
    key,
    part: "snippet",
    type: "video",
    maxResults: "20",
    q: cleanQuery,
    regionCode: "ID",
    relevanceLanguage: "id",
    safeSearch: "none",
  });
  const response = await fetch("https://www.googleapis.com/youtube/v3/search?" + params.toString(), {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(5500),
  });
  if (!response.ok) throw new Error("YouTube Data API HTTP " + response.status);
  const payload = await response.json();
  return (Array.isArray(payload.items) ? payload.items : []).flatMap((item) => {
    const id = item?.id?.videoId;
    if (!id) return [];
    const snippet = item.snippet || {};
    return [{
      title: String(snippet.title || query).slice(0, 240),
      description: String(snippet.description || "").slice(0, 1800),
      url: "https://www.youtube.com/watch?v=" + id,
      platform: "YouTube",
      platformId: "youtube",
      author: snippet.channelTitle || "",
      cover: snippet.thumbnails?.high?.url || snippet.thumbnails?.medium?.url || "",
      discoverySource: "YouTube Data API v3",
    }];
  });
}

async function searchYouTubeVideos(query) {
  let officialError = "";
  try {
    const official = await searchYouTubeDataApi(query);
    if (official.length) return official;
  } catch (error) {
    officialError = error instanceof Error ? error.message : String(error);
  }
  const nativeQuery = normalizeNativeSearchQuery(query, "youtube") || query;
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
      body: JSON.stringify({ context: { client: client.client }, query: nativeQuery }),
      signal: AbortSignal.timeout(5500),
    });
    if (!response.ok) throw new Error(client.name + " HTTP " + response.status);
    return collectInnertubeVideos(await response.json(), query);
  }));
  const videos = attempts.flatMap((attempt) => attempt.status === "fulfilled" ? attempt.value : []);
  if (!videos.length && attempts.every((attempt) => attempt.status === "rejected")) {
    const errors = attempts.map((attempt) => attempt.status === "rejected" ? attempt.reason?.message : "").filter(Boolean);
    throw new Error([officialError, ...errors].filter(Boolean).join("; "));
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
      const coverValue = candidate.video?.cover || candidate.video?.originCover || candidate.video?.dynamicCover || "";
      const cover = typeof coverValue === "string" ? coverValue : coverValue?.urlList?.[0] || coverValue?.url_list?.[0] || "";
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
  const anchorPattern = /href=["'](?:https?:\/\/(?:www\.)?tiktok\.com)?\/@([a-zA-Z0-9._-]+)\/video\/(\d{10,25})[^"']*["']/gi;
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

function collectTikWMVideos(payload, query) {
  const rows = payload?.data?.videos || payload?.data?.items || payload?.videos || [];
  return rows.map((row) => {
    const author = row?.author || row?.authorInfo || {};
    const username = author.unique_id || author.uniqueId || author.unique_id_str || "";
    const id = String(row?.video_id || row?.aweme_id || row?.id || "");
    const url = row?.share_url || row?.url || (username && id ? "https://www.tiktok.com/@" + encodeURIComponent(username) + "/video/" + id : "");
    if (!url || !isPlatformUrl(url, "tiktok")) return null;
    const title = String(row?.title || row?.desc || row?.description || query);
    return { title: title.slice(0, 240), description: title.slice(0, 900), url, platform: "TikTok", platformId: "tiktok", author: username ? "@" + username : "", cover: row?.cover || row?.origin_cover || row?.thumbnail || "", discoverySource: "TikWM public search" };
  }).filter(Boolean);
}
async function fetchTikTokHashtagJson(tag) {
  const common = new URLSearchParams({
    aid: "1988",
    app_language: "id",
    app_name: "tiktok_web",
    browser_language: "id-ID",
    browser_name: "Mozilla",
    browser_online: "true",
    browser_platform: "Win32",
    browser_version: "131.0.0.0",
    channel: "tiktok_web",
    cookie_enabled: "true",
    device_platform: "web_pc",
    region: "ID",
    screen_height: "900",
    screen_width: "1440",
    tz_name: "Asia/Jakarta",
    user_is_login: "false",
  });
  const detailUrl = "https://www.tiktok.com/api/challenge/detail/?" + new URLSearchParams({ ...Object.fromEntries(common), challengeName: tag }).toString();
  const headers = { ...BROWSER_HEADERS, Accept: "application/json, text/plain, */*", Referer: "https://www.tiktok.com/tag/" + encodeURIComponent(tag) };
  const detailResponse = await fetch(detailUrl, { headers, signal: AbortSignal.timeout(8000) });
  if (!detailResponse.ok) throw new Error("TikTok hashtag detail HTTP " + detailResponse.status);
  const detail = await detailResponse.json();
  const challenge = detail?.challengeInfo?.challenge || detail?.challengeInfo?.challengeInfo || {};
  const challengeId = String(challenge.id || challenge.challengeId || challenge.challenge_id || "");
  if (!challengeId) throw new Error("TikTok hashtag metadata did not include a challenge ID.");

  const params = new URLSearchParams(Object.fromEntries(common));
  params.set("challengeID", challengeId);
  params.set("count", "30");
  params.set("cursor", "0");
  params.set("from_page", "hashtag");
  const listResponse = await fetch("https://www.tiktok.com/api/challenge/item_list/?" + params.toString(), {
    headers,
    signal: AbortSignal.timeout(8000),
  });
  if (!listResponse.ok) throw new Error("TikTok hashtag item_list HTTP " + listResponse.status);
  const payload = await listResponse.json();
  if (payload?.statusCode && Number(payload.statusCode) !== 0) {
    throw new Error(payload.status_msg || "TikTok hashtag item_list returned status " + payload.statusCode);
  }
  const videos = collectTikTokVideosFromObject(payload?.itemList || [], "#" + tag)
    .map((item) => ({ ...item, discoverySource: "TikTok public hashtag JSON API" }));
  if (!videos.length && Array.isArray(payload?.itemList) && payload.itemList.length) {
    throw new Error("TikTok returned hashtag cards, but their video records could not be normalized.");
  }
  return videos;
}

async function searchTikTokHashtagPage(tag) {
  const cleanTag = String(tag || "").replace(/^#/, "").trim().toLowerCase();
  if (!/^[a-z0-9_]{2,64}$/.test(cleanTag)) return [];
  let apiError = "";
  try {
    const videos = await fetchTikTokHashtagJson(cleanTag);
    if (videos.length) return videos;
  } catch (error) {
    apiError = error instanceof Error ? error.message : String(error);
  }

  const url = "https://www.tiktok.com/tag/" + encodeURIComponent(cleanTag);
  try {
    const response = await fetch(url, {
      headers: { ...BROWSER_HEADERS, Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8", Referer: "https://www.tiktok.com/", "Upgrade-Insecure-Requests": "1", "Sec-Fetch-Dest": "document", "Sec-Fetch-Mode": "navigate", "Sec-Fetch-Site": "same-origin" },
      redirect: "follow",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error("TikTok hashtag HTML HTTP " + response.status);
    const html = await response.text();
    const videos = collectTikTokVideosFromHtml(html, "#" + cleanTag).map((item) => ({
      ...item,
      title: item.title || "#" + cleanTag,
      description: item.description || "Ditemukan dari halaman hashtag publik #" + cleanTag,
      discoverySource: "TikTok public hashtag page",
    }));
    if (videos.length) return videos;
    throw new Error("HTML halaman hashtag tidak memuat kartu video pada respons awal.");
  } catch (error) {
    const htmlError = error instanceof Error ? error.message : String(error);
    throw new Error([apiError, htmlError].filter(Boolean).join(" | ") || "TikTok public hashtag source returned no cards.");
  }
}

async function searchTikTokHashtagPages(tags) {
  const queue = [...new Set((Array.isArray(tags) ? tags : []).map((tag) => String(tag).replace(/^#/, "")).filter(Boolean))];
  const videos = [], errors = [];
  await Promise.all(Array.from({ length: 2 }, async () => {
    while (queue.length) {
      const tag = queue.shift();
      if (!tag) break;
      try { videos.push(...await searchTikTokHashtagPage(tag)); }
      catch (error) { errors.push(error instanceof Error ? error.message : String(error)); }
    }
  }));
  const unique = [...new Map(videos.map((video) => [video.url, video])).values()];
  unique.providerErrors = [...new Set(errors)];
  return unique;
}

async function searchTikTokVideos(query) {
  const attempts = await Promise.allSettled([
    (async () => {
      const url = "https://www.tiktok.com/search/video?q=" + encodeURIComponent(query);
      const response = await fetch(url, {
        headers: { ...BROWSER_HEADERS, Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8", Referer: "https://www.tiktok.com/", "Upgrade-Insecure-Requests": "1", "Sec-Fetch-Dest": "document", "Sec-Fetch-Mode": "navigate", "Sec-Fetch-Site": "same-origin" },
        redirect: "follow", signal: AbortSignal.timeout(6500),
      });
      if (!response.ok) throw new Error("TikTok public search HTTP " + response.status);
      return collectTikTokVideosFromHtml(await response.text(), query);
    })(),
    (async () => {
      const url = "https://www.tikwm.com/api/feed/search";
      const response = await fetch(url, {
        method: "POST",
        headers: { ...BROWSER_HEADERS, Accept: "application/json", Referer: "https://www.tikwm.com/", "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ keywords: query, count: "20", cursor: "0", web: "1", hd: "1" }),
        signal: AbortSignal.timeout(6500),
      });
      if (!response.ok) throw new Error("TikWM public search HTTP " + response.status);
      const payload = await response.json();
      if (payload?.code !== 0 && payload?.code !== "0") throw new Error(payload?.msg || "TikWM search returned no data");
      return collectTikWMVideos(payload, query);
    })(),
  ]);
  const videos = attempts.flatMap((attempt) => attempt.status === "fulfilled" ? attempt.value : []);
  if (!videos.length && attempts.every((attempt) => attempt.status === "rejected")) throw new Error(attempts.map((attempt) => attempt.status === "rejected" ? attempt.reason?.message : "").filter(Boolean).join("; "));
  return [...new Map(videos.map((video) => [video.url, video])).values()].slice(0, 30);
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

async function searchBlueskyHashtagBatch(tags) {
  const queue = [...new Set((Array.isArray(tags) ? tags : []).map((tag) => String(tag).replace(/^#/, "")).filter(Boolean))];
  const results = [], errors = [];
  await Promise.all(Array.from({ length: 2 }, async () => {
    while (queue.length) {
      const tag = queue.shift();
      if (!tag) break;
      try { results.push(...await searchBlueskyPosts("#" + tag)); }
      catch (error) { errors.push(error instanceof Error ? error.message : String(error)); }
    }
  }));
  const unique = [...new Map(results.map((item) => [item.url, item])).values()];
  unique.providerErrors = [...new Set(errors)];
  return unique;
}

function normalizeMastodonStatuses(payload, tag) {
  const statuses = Array.isArray(payload) ? payload : [];
  return statuses.flatMap((status) => {
    const url = String(status.url || status.uri || "");
    if (!url || !isPlatformUrl(url, "mastodon")) return [];
    const text = decodeSearchHtml(String(status.content || "").replace(/<br\s*\/?>/gi, " ")).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    const author = status.account?.acct || status.account?.username || "";
    return [{
      title: text.slice(0, 240) || "#" + tag,
      description: text.slice(0, 1200),
      url,
      platform: "Mastodon",
      platformId: "mastodon",
      author: author ? "@" + author : "",
      discoverySource: "Mastodon public hashtag timeline",
    }];
  });
}

async function searchMastodonHashtagBatch(tags) {
  const instances = ["mastodon.social", "mastodon.online"];
  const queue = [...new Set((Array.isArray(tags) ? tags : []).map((tag) => String(tag).replace(/^#/, "")).filter(Boolean))];
  const results = [], errors = [];
  await Promise.all(Array.from({ length: 2 }, async () => {
    while (queue.length) {
      const tag = queue.shift();
      if (!tag) break;
      const responses = await Promise.allSettled(instances.map(async (instance) => {
        const endpoint = "https://" + instance + "/api/v1/timelines/tag/" + encodeURIComponent(tag) + "?limit=20";
        const response = await fetch(endpoint, {
          headers: { ...BROWSER_HEADERS, Accept: "application/json" },
          signal: AbortSignal.timeout(6000),
        });
        if (!response.ok) throw new Error(instance + " #" + tag + " HTTP " + response.status);
        return normalizeMastodonStatuses(await response.json(), tag);
      }));
      for (const response of responses) {
        if (response.status === "fulfilled") results.push(...response.value);
        else errors.push(response.reason instanceof Error ? response.reason.message : String(response.reason));
      }
    }
  }));
  const unique = [...new Map(results.map((item) => [item.url, item])).values()];
  unique.providerErrors = [...new Set(errors)];
  return unique;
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
      const normalizedEngine = engine.toLowerCase();
      const base = normalizedEngine === "duckduckgo" ? "https://duckduckgo.com" : normalizedEngine === "yahoo" ? "https://search.yahoo.com" : normalizedEngine === "brave" ? "https://search.brave.com" : "https://www.google.com";
      const parsed = new URL(href, base);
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
      Referer: engine.toLowerCase() === "duckduckgo" ? "https://duckduckgo.com/" : engine.toLowerCase() === "yahoo" ? "https://search.yahoo.com/" : engine.toLowerCase() === "brave" ? "https://search.brave.com/" : "https://www.google.com/",
    },
    redirect: "follow",
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(engine + " search HTTP " + response.status);
  const html = await response.text();
  if (/captcha|unusual traffic|robot check|access denied/i.test(html.slice(0, 12000))) throw new Error(engine + " returned a bot-check page");
  return parseSearchHtml(html, platform, engine);
}

function parseJinaSearchText(text, platform, engine) {
  const output = [], seen = new Set();
  const source = String(text || "");
  const markdownLinks = [...source.matchAll(/\[([^\]]{3,240})\]\((https?:\/\/[^\s)]+)\)/g)];
  const plainUrls = [...source.matchAll(/https?:\/\/[^\s<>\])}]+/g)].map((match) => [match[0], match[0]]);
  for (const entry of [...markdownLinks.map((match) => [match[2], match[1]]), ...plainUrls]) {
    const url = String(entry[0] || "").replace(/[),.;]+$/g, "");
    const title = String(entry[1] || url).replace(/\s+/g, " ").trim();
    try { if (new URL(url).hostname === "r.jina.ai") continue; } catch { continue; }
    if (!isPlatformUrl(url, platform) || seen.has(url)) continue;
    if (!title || /^(cached|translate|more results|web results)$/i.test(title)) continue;
    seen.add(url);
    output.push({ title: title.slice(0, 240), url, description: "", platform: PLATFORM_LABELS[platform], platformId: platform, discoverySource: engine + " via Jina Reader" });
    if (output.length >= 25) break;
  }
  return output;
}
async function fetchJinaSearch(query, platform, engine) {
  const target = engine === "Google" ? "https://www.google.com/search?gbv=1&num=20&q=" + encodeURIComponent(query) : "https://www.bing.com/search?count=20&q=" + encodeURIComponent(query);
  const response = await fetch("https://r.jina.ai/" + target, {
    headers: { Accept: "text/plain", "X-Return-Format": "markdown", "User-Agent": "ScriptStation-AMFinder/3.0" },
    signal: AbortSignal.timeout(9000),
  });
  if (!response.ok) throw new Error(engine + " via Jina HTTP " + response.status);
  const body = await response.text();
  if (!body.trim() || /\b(captcha|unusual traffic|access denied|verify you are human)\b/i.test(body.slice(0, 3000))) throw new Error(engine + " via Jina returned a blocked/empty page");
  return parseJinaSearchText(body, platform, engine);
}
async function fetchBingRssSearch(query, platform) {
  const url = "https://www.bing.com/search?format=rss&q=" + encodeURIComponent(query);
  const response = await fetch(url, { headers: { ...BROWSER_HEADERS, Accept: "application/rss+xml, application/xml, text/xml, */*" }, signal: AbortSignal.timeout(5500) });
  if (!response.ok) throw new Error("Bing RSS HTTP " + response.status);
  return parseBingRss(await response.text(), platform);
}

async function fetchDuckDuckGoSearch(query, platform) {
  const url = "https://html.duckduckgo.com/html/?q=" + encodeURIComponent(query);
  return fetchSearchHtml(url, platform, "duckduckgo");
}

async function fetchYahooSearch(query, platform) {
  const url = "https://search.yahoo.com/search?p=" + encodeURIComponent(query);
  return fetchSearchHtml(url, platform, "Yahoo");
}

async function fetchBraveSearch(query, platform) {
  const url = "https://search.brave.com/search?q=" + encodeURIComponent(query) + "&source=web";
  return fetchSearchHtml(url, platform, "Brave");
}

async function searchBingCandidates(song, platform, queryOverride) {
  const discoveryQueries = buildDiscoveryQueries(song, platform);
  const query = queryOverride || discoveryQueries[0] || buildPlatformQueries(song, platform)[0];
  const alternate = queryOverride ? queryOverride + ' "Alight Motion"' : (discoveryQueries[2] || discoveryQueries[1] || query);
  const results = await Promise.allSettled([
    fetchJinaSearch(query, platform, "Google"),
    fetchJinaSearch(alternate, platform, "Bing"),
    fetchBingRssSearch(query, platform),
    fetchDuckDuckGoSearch(alternate, platform),
    fetchYahooSearch(query, platform),
    fetchBraveSearch(alternate, platform),
  ]);
  const found = results.flatMap((entry) => entry.status === "fulfilled" ? entry.value : []);
  const errors = results.filter((entry) => entry.status === "rejected").map((entry) => entry.reason?.message || "Search provider failed");
  if (!found.length && errors.length === results.length) throw new Error(errors.join("; "));
  found.providerErrors = errors;
  return found;
}

async function searchRemoteScraperCandidates(song, platform) {
  if (!["tiktok", "youtube"].includes(platform)) return { items: [], error: "" };
  const base = String(process.env.AMFINDER_SCRAPER_URL || "").trim().replace(/\/+$/, "");
  if (!base) return { items: [], error: "" };
  const token = String(process.env.AMFINDER_SCRAPER_TOKEN || "").trim();
  if (!token) return { items: [], error: "Cloudflare scraper dilewati: AMFINDER_SCRAPER_TOKEN belum diisi di Vercel." };
  try {
    const response = await fetch(base + "/v1/search", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
      body: JSON.stringify({ song, platforms: [platform] }),
      signal: AbortSignal.timeout(9000),
    });
    if (!response.ok) throw new Error("Self-hosted scraper HTTP " + response.status);
    const payload = await response.json();
    const rows = Array.isArray(payload?.items) ? payload.items : Array.isArray(payload?.byPlatform?.[platform]) ? payload.byPlatform[platform] : [];
    return { items: rows.filter((row) => row && isPlatformUrl(row.url, platform)), error: "" };
  } catch (error) {
    return { items: [], error: error instanceof Error ? error.message : String(error) };
  }
}
async function discoverPlatformCandidates(song, platform, round = 0) {
  if (!PLATFORM_HOSTS[platform]) throw new Error("Platform tidak didukung.");
  const directEnabled = ["youtube", "tiktok", "bluesky"].includes(platform);
  const queries = round === 0
    ? buildDiscoveryQueries(song, platform).slice(0, 4)
    : [buildHashtagDiscoveryQueries(platform)[round - 1] || ""].filter(Boolean);
  if (!queries.length) return [];
  const directSearch = platform === "youtube" ? searchYouTubeVideos : platform === "tiktok" ? searchTikTokVideos : platform === "bluesky" ? searchBlueskyPosts : null;
  const tagList = round > 0 ? (queries[0].match(/#[a-z0-9_]+/gi) || []) : [];
  const [direct, indexed, remote] = await Promise.all([
    round > 0 && platform === "tiktok"
      ? searchTikTokHashtagPages(tagList).then((value) => [{ status: "fulfilled", value }], (reason) => [{ status: "rejected", reason }])
      : round > 0 && platform === "bluesky"
        ? searchBlueskyHashtagBatch(tagList).then((value) => [{ status: "fulfilled", value }], (reason) => [{ status: "rejected", reason }])
        : round > 0 && platform === "mastodon"
          ? searchMastodonHashtagBatch(tagList).then((value) => [{ status: "fulfilled", value }], (reason) => [{ status: "rejected", reason }])
          : Promise.allSettled(directEnabled && directSearch ? queries.map((query) => directSearch(normalizeNativeSearchQuery(query, platform))) : []),
    searchBingCandidates(song, platform, round > 0 ? queries[0] : undefined).then((value) => ({ status: "fulfilled", value }), (reason) => ({ status: "rejected", reason })),
    round === 0 ? searchRemoteScraperCandidates(song, platform) : Promise.resolve({ items: [], error: "" }),
  ]);
  const results = [...remote.items, ...direct.flatMap((item) => item.status === "fulfilled" ? item.value : []), ...(indexed.status === "fulfilled" ? indexed.value : [])];
  const providerErrors = [...new Set([
    ...(remote.error ? [remote.error] : []),
    ...direct.filter((item) => item.status === "rejected").map((item) => item.reason?.message || "Direct search failed"),
    ...direct.filter((item) => item.status === "fulfilled").flatMap((item) => item.value?.providerErrors || []),
    ...(indexed.status === "rejected" ? [indexed.reason?.message || "Web index failed"] : []),
    ...(indexed.status === "fulfilled" ? (indexed.value.providerErrors || []) : []),
  ])];
  if (!results.length && providerErrors.length >= direct.length + 1 && !(round > 0 && ["tiktok", "bluesky", "mastodon"].includes(platform))) {
    throw new Error(providerErrors.join(" | ") || "Semua provider pencarian gagal.");
  }
  const unique = [...new Map(results.filter((item) => item.url).map((item) => [item.url, item])).values()];
  const ranked = rankCandidates(unique, song, platform).slice(0, 30);
  ranked.providerErrors = providerErrors;
  return ranked;
}

async function scanVideoWithFallback(source, scanVideo) {
  const response = await scanVideo(source.url);
  if (response?.status && response?.result) return response;
  throw new Error(response?.error || "Scraper publik tidak mengembalikan metadata yang bisa dipindai.");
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
  const settled = await mapConcurrent(selected, 4, async (platform) => {
    try {
      return { platform, status: "fulfilled", value: await discoverPlatformCandidates(song, platform) };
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
      const wasScanned = selectedScanCandidates.some((source) => source.platformId === platform);
      const scanFailed = scanFailures.some((failure) => failure.platform === PLATFORM_LABELS[platform]);
      return {
        id: platform,
        label: PLATFORM_LABELS[platform],
        ...PLATFORM_CAPABILITIES[platform],
        search: PLATFORM_CAPABILITIES[platform].search + (providerDiagnostics.has(platform) ? " · provider gagal: " + [...new Set(providerDiagnostics.get(platform))].join("; ").slice(0, 180) : ""),
        searchStatus: failed.includes(platform) || (!hasCandidate && providerDiagnostics.has(platform)) ? "unavailable" : hasCandidate ? "results" : "no-results",
        scanStatus: wasScanned ? scanFailed ? "failed" : "scanned" : hasCandidate ? "candidate-only" : "no-candidate",
      };
    }),
    sources: uniqueSources, videos: videoReports, scan: { candidates: selectedScanCandidates.length, attempted: scans.length, failed: scanFailures.length, failures: scanFailures.slice(0, 8) }, presetLinks: [...presetMap.values()],
    channelLinks, otherLinks: [...linkMap.values()].filter((link) => link.label !== "WhatsApp"),
    warnings: [
      ...warnings,
      ...(!process.env.AMFINDER_SCRAPER_URL ? ["Scraper mandiri opsional belum dipasang; pencarian berjalan melalui scraper langsung dan indeks publik gratis."] : []),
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
module.exports = { PLATFORM_HOSTS, PLATFORM_LABELS, PLATFORM_CAPABILITIES, PRESET_HASHTAGS, containsPresetHashtag, buildSongHashtags, buildPlatformQuery, buildPlatformQueries, buildDiscoveryQueries, buildHashtagDiscoveryQueries, normalizeNativeSearchQuery, scoreCandidateRelevance, rankCandidates, parseBingRss, parseSearchHtml, normalizeMastodonStatuses, collectInnertubeVideos, searchYouTubeDataApi, searchYouTubeVideos, collectTikTokVideosFromObject, collectTikTokVideosFromHtml, collectTikWMVideos, searchTikTokVideos, searchBlueskyPosts, searchBlueskyHashtagBatch, searchMastodonHashtagBatch, parseJinaSearchText, fetchJinaSearch, fetchBingRssSearch, fetchDuckDuckGoSearch, fetchYahooSearch, fetchBraveSearch, searchRemoteScraperCandidates, discoverPlatformCandidates, classifyLink, searchSongPresets };
