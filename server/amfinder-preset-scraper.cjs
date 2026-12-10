// Match complete URL tokens, not just a recognized hostname. Keep Markdown
// link labels and hrefs separate by excluding square/round brackets from tokens.
const { PRESET_HASHTAGS } = require("./amfinder-song-search.cjs");

const URL_REGEX = /(?:https?:\/\/|www\.)[^\s<>"'`()[\]{}]+|(?<![\w@])(?:alight\.link|alightcreative\.com|alightmotion\.com|drive\.google\.com|drive\.usercontent\.google\.com|mediafire\.com|sfile\.mobi|mega\.nz|dropbox\.com|1drv\.ms|onedrive\.live\.com|pixeldrain\.com|gofile\.io|catbox\.moe|we\.tl|s\.id|bit\.ly|tinyurl\.com|cutt\.ly|t\.co|rb\.gy|linktr\.ee|heylink\.me|beacons\.ai|taplink\.cc|snipfeed\.co)(?:\/[^\s<>"'`()[\]{}]*)?/gi;
const PRESET_5MB_REGEX = /alight\.link|alightcreative\.com|alightmotion\.com/i;
const PRESET_XML_REGEX = /drive\.google\.com|drive\.usercontent\.google\.com|mediafire\.com|sfile\.mobi|mega\.nz|dropbox\.com|1drv\.ms|onedrive\.live\.com|pixeldrain\.com|gofile\.io|catbox\.moe|we\.tl|\.xml(?:[?#]|$)/i;
const SHORTLINK_REGEX = /^(?:https?:\/\/)?(?:www\.)?(?:s\.id|bit\.ly|tinyurl\.com|cutt\.ly|t\.co|rb\.gy|linktr\.ee|heylink\.me|beacons\.ai|taplink\.cc|snipfeed\.co)\//i;
const PRESET_HINT_REGEX = /\b(preset|xml|5mb|alight|am|link|pw|pass|password|sandi|drive|mediafire|bio|cek|pin)\b/i;

const RESOLVER_HOSTS = [
  "alight.link", "alightcreative.com", "alightmotion.com",
  "drive.google.com", "drive.usercontent.google.com", "mediafire.com",
  "sfile.mobi", "mega.nz", "dropbox.com", "1drv.ms", "onedrive.live.com",
  "pixeldrain.com", "gofile.io", "catbox.moe", "we.tl",
  "s.id", "bit.ly", "tinyurl.com", "cutt.ly", "t.co", "rb.gy",
  "linktr.ee", "heylink.me", "beacons.ai", "taplink.cc", "snipfeed.co",
];

function isAllowedResolverUrl(value) {
  try {
    const parsed = new URL(value);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    return (
      parsed.protocol === "https:" &&
      !parsed.username &&
      !parsed.password &&
      (!parsed.port || parsed.port === "443") &&
      RESOLVER_HOSTS.some((domain) => host === domain || host.endsWith(`.${domain}`))
    );
  } catch {
    return false;
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Safe JSON Parser: Mencegah error "Unexpected end of JSON input"
 * ketika API eksternal mengembalikan body kosong atau HTML error.
 */
async function safeReadJson(response) {
  const rawText = await response.text();
  if (!rawText || !rawText.trim()) {
    throw new Error(`Respons kosong dari server (HTTP ${response.status}).`);
  }
  try {
    return JSON.parse(rawText);
  } catch {
    throw new Error(`Format respons bukan JSON valid (HTTP ${response.status}).`);
  }
}

function cleanExtractedUrl(value) {
  return String(value || "")
    .trim()
    .replace(/\\u002F/gi, "/")
    .replace(/\\\//g, "/")
    .replace(/&amp;/gi, "&")
    .replace(/[.,!?;:]+$/g, "")
    .replace(/[)\]}]+$/g, "")
    .replace(/[.,!?;:]+$/g, "");
}

function normalizeFoundUrls(text) {
  const source = String(text || "")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/\\u002F/gi, "/")
    .replace(/\\\//g, "/")
    .replace(/&amp;/gi, "&");
  const matches = source.match(URL_REGEX) || [];
  const normalized = [];

  for (const match of matches) {
    let value = cleanExtractedUrl(match);
    if (!value) continue;
    if (/^www\./i.test(value) || !/^https?:\/\//i.test(value)) {
      value = `https://${value}`;
    }

    try {
      const parsed = new URL(value);
      if ((parsed.protocol === "http:" || parsed.protocol === "https:") && parsed.hostname.includes(".")) {
        normalized.push(parsed.toString());
      }
    } catch {}
  }

  return [...new Set(normalized)];
}

function hasDirectPresetUrl(text) {
  const urls = normalizeFoundUrls(text);
  return urls.some((u) => PRESET_5MB_REGEX.test(u) || PRESET_XML_REGEX.test(u));
}

function parseMetaFromText(text) {
  const source = String(text || "");
  const ratioMatch = source.match(/\b(9:16|16:9|1:1|4:5|3:4|4:3)\b/i);
  const ratio = ratioMatch ? ratioMatch[1] : undefined;

  const pwMatch = source.match(/(?:pw|pass(?:word)?|sandi|kode|key)\s*[:=\-]?\s*([a-zA-Z0-9_@#!.-]{2,24})/i);
  const password = pwMatch ? pwMatch[1] : undefined;
  const detail = pwMatch ? `Password: ${pwMatch[1]}` : undefined;

  const sizeMatch = source.match(/\b([<>]?\s*\d+(?:[.,]\d+)?\s*(?:mb|kb|gb))\b/i);
  const rawSize = sizeMatch ? sizeMatch[1].toUpperCase().replace(",", ".") : undefined;

  return { ratio, detail, password, rawSize };
}

async function resolveUrlAndExtract(rawUrl, maxDepth = 2) {
  const nestedPresets = new Set();
  let currentUrl = rawUrl;

  for (let depth = 0; depth < maxDepth; depth++) {
    if (!isAllowedResolverUrl(currentUrl)) break;

    try {
      const res = await fetch(currentUrl, {
        method: "GET",
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        },
        redirect: "manual",
        signal: AbortSignal.timeout(2500),
      });

      if ([301, 302, 303, 307, 308].includes(res.status)) {
        const location = res.headers.get("location");
        await res.body?.cancel();
        if (!location) break;

        const redirectedUrl = new URL(location, currentUrl).toString();
        if (!isAllowedResolverUrl(redirectedUrl)) break;

        currentUrl = redirectedUrl;
        continue;
      }

      if (!res.ok) {
        await res.body?.cancel();
        break;
      }

      const contentType = res.headers.get("content-type") || "";

      if (contentType.includes("text/html") || contentType.includes("json") || contentType.includes("text/plain")) {
        const bodyText = await res.text();
        const decodedText = bodyText
          .replace(/\\u002F/gi, "/")
          .replace(/\\\//g, "/")
          .replace(/&amp;/gi, "&");

        const foundInPage = normalizeFoundUrls(decodedText);
        let nextShortlink = null;

        for (const candidate of foundInPage) {
          if (PRESET_5MB_REGEX.test(candidate) || PRESET_XML_REGEX.test(candidate)) {
            nestedPresets.add(candidate);
          } else if (
            !nextShortlink &&
            SHORTLINK_REGEX.test(candidate) &&
            candidate !== currentUrl &&
            isAllowedResolverUrl(candidate)
          ) {
            nextShortlink = candidate;
          }
        }

        if (nestedPresets.size === 0 && nextShortlink && depth + 1 < maxDepth) {
          currentUrl = nextShortlink;
          continue;
        }
      }
      break;
    } catch {
      break;
    }
  }

  return {
    resolvedUrl: currentUrl,
    nestedPresets: Array.from(nestedPresets),
  };
}

const MASTODON_HOSTS = new Set(["mastodon.social", "mastodon.online", "mastodon.world", "mstdn.social", "fosstodon.org", "mas.to", "infosec.exchange", "techhub.social", "hachyderm.io", "social.vivaldi.net", "mastodon.art"]);

function detectPlatform(url) {
  const u = String(url || "").toLowerCase();
  if (/tiktok\.com/i.test(u) || /^\d{10,}$/.test(u)) return "tiktok";
  if (/youtu\.be|youtube\.com/i.test(u)) return "youtube";
  if (/instagram\.com|instagr\.am|ig\.me/i.test(u)) return "instagram";
  if (/facebook\.com|fb\.watch|fb\.com/i.test(u)) return "facebook";
  if (/twitter\.com|x\.com/i.test(u)) return "x";
  if (/threads\.(net|com)/i.test(u)) return "threads";
  if (/capcut\.com/i.test(u)) return "capcut";
  if (/reddit\.com|redd\.it/i.test(u)) return "reddit";
  if (/t\.me|telegram\.me/i.test(u)) return "telegram";
  if (/pinterest\.com|pin\.it/i.test(u)) return "pinterest";
  if (/bsky\.app/i.test(u)) return "bluesky";
  try { if (MASTODON_HOSTS.has(new URL(u).hostname.replace(/^www\\./, ""))) return "mastodon"; } catch {}
  if (/linkedin\.com/i.test(u)) return "linkedin";
  if (/snapchat\.com/i.test(u)) return "snapchat";
  if (/kwai\.com|kwai-video\.com/i.test(u)) return "kwai";
  if (/twitch\.tv/i.test(u)) return "twitch";
  if (/vimeo\.com/i.test(u)) return "vimeo";
  if (PRESET_5MB_REGEX.test(u) || PRESET_XML_REGEX.test(u) || SHORTLINK_REGEX.test(u)) return "direct";
  return "general";
}
function extractYouTubeId(urlOrId) {
  const str = (urlOrId || "").trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(str)) return str;
  const match = str.match(
    /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/))([a-zA-Z0-9_-]{11})/i
  );
  return match ? match[1] : null;
}

async function runWithConcurrency(items, concurrency, worker) {
  const queue = [...items];
  const runners = Array.from({ length: Math.min(concurrency, queue.length) }, async () => {
    while (queue.length > 0) {
      const item = queue.shift();
      if (item !== undefined) {
        await worker(item);
      }
    }
  });
  await Promise.all(runners);
}

async function extractPresetsFromScanItems(scanItems, deadlineMs = Infinity) {
  const presetsMap = new Map();
  const otherLinksMap = new Map();

  let fallbackMeta = { ratio: undefined, detail: undefined, password: undefined, rawSize: undefined };
  for (const item of scanItems) {
    if (item.byAuthor || item.pinned) {
      const m = parseMetaFromText(item.text);
      if (m.password && !fallbackMeta.password) {
        fallbackMeta.password = m.password;
        fallbackMeta.detail = m.detail;
      }
      if (m.ratio && !fallbackMeta.ratio) fallbackMeta.ratio = m.ratio;
    }
  }

  await runWithConcurrency(scanItems, 8, async (item) => {
    const urlsInText = normalizeFoundUrls(item.text);
    if (urlsInText.length === 0) return;

    const itemMeta = parseMetaFromText(item.text);
    const meta = {
      ratio: itemMeta.ratio || fallbackMeta.ratio,
      password: itemMeta.password || fallbackMeta.password,
      detail: itemMeta.detail || fallbackMeta.detail,
      rawSize: itemMeta.rawSize,
    };

    for (const foundUrl of urlsInText) {
      const rawUrl = cleanExtractedUrl(foundUrl);
      if (PRESET_5MB_REGEX.test(rawUrl)) {
        if (!presetsMap.has(rawUrl)) {
          presetsMap.set(rawUrl, {
            type: "5mb",
            url: rawUrl,
            title: "Preset Alight Motion 5MB",
            size: meta.rawSize || "Under 5MB",
            pinned: item.pinned,
            byAuthor: item.byAuthor,
            detail: meta.detail,
            password: meta.password,
            ratio: meta.ratio,
          });
        }
        continue;
      }

      if (PRESET_XML_REGEX.test(rawUrl)) {
        if (!presetsMap.has(rawUrl)) {
          presetsMap.set(rawUrl, {
            type: "xml",
            url: rawUrl,
            title: "Preset Alight Motion XML File",
            size: meta.rawSize,
            pinned: item.pinned,
            byAuthor: item.byAuthor,
            detail: meta.detail,
            password: meta.password,
            ratio: meta.ratio,
          });
        }
        continue;
      }

      if ((SHORTLINK_REGEX.test(rawUrl) || rawUrl.includes("alight")) && Date.now() < deadlineMs) {
        const { resolvedUrl, nestedPresets } = await resolveUrlAndExtract(rawUrl);

        if (PRESET_5MB_REGEX.test(resolvedUrl)) {
          if (!presetsMap.has(resolvedUrl)) {
            presetsMap.set(resolvedUrl, {
              type: "5mb",
              url: resolvedUrl,
              title: "Preset Alight Motion 5MB",
              size: meta.rawSize || "Under 5MB",
              pinned: item.pinned,
              byAuthor: item.byAuthor,
              detail: meta.detail,
              password: meta.password,
              ratio: meta.ratio,
            });
          }
        } else if (PRESET_XML_REGEX.test(resolvedUrl)) {
          if (!presetsMap.has(resolvedUrl)) {
            presetsMap.set(resolvedUrl, {
              type: "xml",
              url: resolvedUrl,
              title: "Preset Alight Motion XML File",
              size: meta.rawSize,
              pinned: item.pinned,
              byAuthor: item.byAuthor,
              detail: meta.detail,
              password: meta.password,
              ratio: meta.ratio,
            });
          }
        }

        for (const nested of nestedPresets) {
          const is5 = PRESET_5MB_REGEX.test(nested);
          if (!presetsMap.has(nested)) {
            presetsMap.set(nested, {
              type: is5 ? "5mb" : "xml",
              url: nested,
              title: is5 ? "Preset Alight Motion 5MB" : "Preset Alight Motion XML File",
              size: is5 ? "Under 5MB" : meta.rawSize,
              pinned: item.pinned,
              byAuthor: item.byAuthor,
              detail: meta.detail,
              password: meta.password,
              ratio: meta.ratio,
            });
          }
        }

        if (
          !PRESET_5MB_REGEX.test(resolvedUrl) &&
          !PRESET_XML_REGEX.test(resolvedUrl) &&
          nestedPresets.length === 0
        ) {
          if (!otherLinksMap.has(resolvedUrl)) {
            otherLinksMap.set(resolvedUrl, {
              url: resolvedUrl,
              origin: item.sourceType,
            });
          }
        }
      } else {
        if (!otherLinksMap.has(rawUrl)) {
          otherLinksMap.set(rawUrl, {
            url: rawUrl,
            origin: item.sourceType,
          });
        }
      }
    }
  });

  const sortedPresets = Array.from(presetsMap.values()).sort((a, b) => {
    const scoreA = (a.byAuthor ? 4 : 0) + (a.pinned ? 2 : 0) + (a.type === "5mb" ? 1 : 0);
    const scoreB = (b.byAuthor ? 4 : 0) + (b.pinned ? 2 : 0) + (b.type === "5mb" ? 1 : 0);
    return scoreB - scoreA;
  });

  return {
    presetLinks: sortedPresets,
    otherLinks: Array.from(otherLinksMap.values()),
  };
}


async function scrapeYouTubeCommentsInnertube(videoId, scanItems, startTime) {
  const endpoint = "https://www.youtube.com/youtubei/v1/next?prettyPrint=false";
  const context = { client: { clientName: "WEB", clientVersion: "2.20241202.00.00", hl: "id", gl: "ID" } };
  const seen = new Set(), tokens = [];
  let comments = 0, replies = 0, pages = 0;
  const collect = (payload) => {
    const visit = (value, inReplies = false) => {
      if (!value || typeof value !== "object") return;
      if (Array.isArray(value)) { for (const item of value) visit(item, inReplies); return; }
      const renderer = value.commentRenderer;
      if (renderer) {
        const id = renderer.commentId || "";
        const text = (renderer.contentText?.runs || []).map((run) => run.text || "").join("") || renderer.contentText?.simpleText || "";
        const key = id || text;
        if (text && key && !seen.has(key)) {
          seen.add(key);
          const pinned = Boolean(renderer.pinnedCommentBadge || renderer.pinnedCommentBadgeRenderer);
          scanItems.push({ text, pinned, byAuthor: false, sourceType: pinned ? "pinned-comment" : inReplies ? "reply" : "comment" });
          if (inReplies) replies++; else comments++;
        }
      }
      const token = value.continuationItemRenderer?.continuationEndpoint?.continuationCommand?.token;
      if (token && !tokens.includes(token)) tokens.push(token);
      for (const [key, child] of Object.entries(value)) {
        if (key === "commentRenderer" || key === "continuationItemRenderer") continue;
        visit(child, inReplies || key === "replies" || key === "commentRepliesRenderer");
      }
    };
    visit(payload);
  };
  const request = async (body) => {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36", Origin: "https://www.youtube.com", Referer: "https://www.youtube.com/watch?v=" + videoId },
      body: JSON.stringify(body), signal: AbortSignal.timeout(2800),
    });
    if (!response.ok) throw new Error("YouTube public comments HTTP " + response.status);
    return response.json();
  };
  try {
    collect(await request({ context, videoId }));
    pages++;
    let cursor = 0;
    while (cursor < tokens.length && pages < 4 && Date.now() - startTime < 6900) {
      const token = tokens[cursor++];
      collect(await request({ context, continuation: token }));
      pages++;
    }
    return { comments, replies, pages, unavailable: comments + replies === 0, error: "" };
  } catch (error) {
    return { comments, replies, pages, unavailable: true, error: error instanceof Error ? error.message : String(error) };
  }
}

function findPresetHashtags(scanItems) {
  const allowed = new Set(PRESET_HASHTAGS.map((tag) => tag.toLowerCase()));
  const matches = new Set();
  for (const item of scanItems) {
    for (const tag of String(item.text || "").match(/#[a-z0-9_]+/gi) || []) {
      if (allowed.has(tag.toLowerCase())) matches.add(tag.toLowerCase());
    }
  }
  return [...matches];
}

async function scrapeYouTube(url) {
  const startTime = Date.now();
  const videoId = extractYouTubeId(url);
  if (!videoId) throw new Error("Invalid YouTube video ID or URL.");

  const scanItems = [];
  const stages = [];
  let videoTitle = "";
  let author = "";

  try {
    const playerRes = await fetch("https://www.youtube.com/youtubei/v1/player?prettyPrint=false", {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": "com.google.android.youtube/19.09.37" },
      body: JSON.stringify({
        context: {
          client: { clientName: "ANDROID", clientVersion: "19.09.37", hl: "id", gl: "ID" },
        },
        videoId,
      }),
      signal: AbortSignal.timeout(4500),
    });

    if (playerRes.ok) {
      const data = await safeReadJson(playerRes);
      const details = data?.videoDetails || {};
      videoTitle = details.title || "";
      author = details.author || "";
      const description = details.shortDescription || "";
      if (description) {
        scanItems.push({ text: description, pinned: true, byAuthor: true, sourceType: "description" });
      }
      stages.push({ stage: "metadata", status: "done", detail: "Deskripsi & metadata video YouTube dianalisis" });
    }
  } catch {
    stages.push({ stage: "metadata", status: "partial", detail: "Metadata player terbatas" });
  }

  const canonicalUrl = `https://www.youtube.com/watch?v=${videoId}`;
  let youtubeCommentsScanned = 0;
  let youtubeRepliesScanned = 0;
  let youtubeCommentsUnavailable = false;
  let youtubeCommentsError = "";
  const youtubeKey = process.env.YOUTUBE_API_KEY;

  if (youtubeKey) {
    let pageToken = "";
    const seenTokens = new Set();
    try {
      for (let page = 0; page < 15; page++) {
        if (Date.now() - startTime > 6800) break;
        const params = new URLSearchParams({
          part: "snippet,replies",
          videoId,
          maxResults: "100",
          textFormat: "plainText",
          key: youtubeKey,
        });
        if (pageToken) params.set("pageToken", pageToken);
        const response = await fetch(
          `https://www.googleapis.com/youtube/v3/commentThreads?${params}`,
          { signal: AbortSignal.timeout(4500) }
        );
        const payload = await safeReadJson(response);
        if (!response.ok) throw new Error(payload?.error?.message || "YouTube comments API gagal.");

        for (const thread of payload.items || []) {
          const top = thread?.snippet?.topLevelComment;
          const topText = top?.snippet?.textDisplay || top?.snippet?.textOriginal || "";
          if (topText) {
            scanItems.push({ text: topText, pinned: false, byAuthor: false, sourceType: "comment" });
            youtubeCommentsScanned++;
          }

          const embedded = thread?.replies?.comments || [];
          for (const reply of embedded) {
            const replyText = reply?.snippet?.textDisplay || reply?.snippet?.textOriginal || "";
            if (replyText) {
              scanItems.push({ text: replyText, pinned: false, byAuthor: false, sourceType: "reply" });
              youtubeRepliesScanned++;
            }
          }
        }

        const nextToken = payload.nextPageToken;
        if (!nextToken || seenTokens.has(nextToken)) break;
        seenTokens.add(nextToken);
        pageToken = nextToken;
      }
      stages.push({ stage: "comments", status: "done", detail: `${youtubeCommentsScanned} komentar & ${youtubeRepliesScanned} balasan dipindai` });
    } catch (error) {
      youtubeCommentsUnavailable = true;
      youtubeCommentsError = error instanceof Error ? error.message : String(error);
      stages.push({ stage: "comments", status: "error", detail: youtubeCommentsError });
    }
  } else {
    const publicComments = await scrapeYouTubeCommentsInnertube(videoId, scanItems, startTime);
    youtubeCommentsScanned = publicComments.comments;
    youtubeRepliesScanned = publicComments.replies;
    youtubeCommentsUnavailable = publicComments.unavailable;
    youtubeCommentsError = publicComments.error;
    stages.push({ stage: "comments", status: publicComments.comments + publicComments.replies > 0 ? "done" : "partial", detail: publicComments.comments + publicComments.replies > 0 ? `${publicComments.comments} komentar & ${publicComments.replies} balasan dipindai tanpa API key` : publicComments.error || "Komentar tidak tersedia melalui endpoint publik" });
  }

  const { presetLinks, otherLinks } = await extractPresetsFromScanItems(scanItems, startTime + 8800);
  const presetHashtags = findPresetHashtags(scanItems);
  const found = presetLinks.length > 0;
  return {
    status: true,
    code: 200,
    creator: "Kyno",
    result: {
      found,
      totalPresets: presetLinks.length,
      platform: "youtube",
      author,
      authorDetail: {
        nickname: author,
        profileUrl: author ? `https://www.youtube.com/${encodeURIComponent(author)}` : "",
      },
      videoUrl: canonicalUrl,
      video: {
        id: videoId,
        url: canonicalUrl,
        title: videoTitle,
        cover: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      },
      presetLinks,
      presetHashtags,
      evidenceSources: [...new Set(scanItems.filter((item) => findPresetHashtags([item]).length).map((item) => item.sourceType))],
      scan: {
        comments: youtubeCommentsScanned,
        replies: youtubeRepliesScanned,
        incomplete: youtubeCommentsUnavailable,
        requiresApiKey: false,
        error: youtubeCommentsError || undefined,
        stages,
      },
      message: found
        ? `Berhasil menemukan ${presetLinks.length} preset Alight Motion dari sumber video dan komentar yang tersedia.`
        : presetHashtags.length
          ? `Ditemukan bukti hashtag preset: ${presetHashtags.join(", ")}. Belum ada tautan file yang terdeteksi.`
          : youtubeCommentsUnavailable
            ? `Deskripsi sudah diperiksa. Komentar publik tidak dapat diakses: ${youtubeCommentsError || "komentar mungkin dibatasi atau endpoint publik menolak permintaan."}`
            : `Sudah memeriksa ${youtubeCommentsScanned} komentar dan ${youtubeRepliesScanned} balasan, tetapi belum menemukan tautan preset.`,
      otherLinks: otherLinks.length > 0 ? otherLinks : undefined,
    },
  };
}

async function fetchTikTokOembed(url) {
  const endpoint = "https://www.tiktok.com/oembed?url=" + encodeURIComponent(url);
  const response = await fetch(endpoint, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      Accept: "application/json",
      Referer: "https://www.tiktok.com/",
    },
    signal: AbortSignal.timeout(3200),
  });
  if (!response.ok) throw new Error("TikTok oEmbed HTTP " + response.status);
  const data = await safeReadJson(response);
  if (!data?.title && !data?.author_name) throw new Error("Metadata publik TikTok tidak tersedia.");
  const id = String(url.match(/\/video\/(\d+)/)?.[1] || "");
  const authorUrl = String(data.author_url || "");
  const authorId = authorUrl.match(/@([^/?]+)/)?.[1] || "";
  return {
    id,
    title: String(data.title || ""),
    cover: String(data.thumbnail_url || ""),
    author: { unique_id: authorId, nickname: String(data.author_name || "") },
    comment_count: 0,
    _metadataSource: "TikTok public oEmbed",
  };
}

async function scrapeTikTok(url) {
  const startTime = Date.now();
  // Time budget ketat agar fungsi selalu selesai sebelum batas 10 detik Vercel Hobby
  const COMMENT_BUDGET_MS = 4800;
  const REPLY_BUDGET_MS = 7400;
  const RESOLVE_DEADLINE_MS = startTime + 9000;

  const cleanUrl = url.trim();
  let vData = null;
  let lastError = null;
  const stages = [];

  const [detailResult, oembedResult] = await Promise.allSettled([
    (async () => {
      const response = await fetch("https://www.tikwm.com/api/", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
          Accept: "application/json",
          Referer: "https://www.tikwm.com/",
        },
        body: new URLSearchParams({ url: cleanUrl }).toString(),
        signal: AbortSignal.timeout(4500),
      });
      const json = await safeReadJson(response);
      if (!response.ok || (json.code !== 0 && json.code !== "0") || !json.data) {
        throw new Error(json.msg || "TikWM tidak mengembalikan metadata video.");
      }
      return json.data;
    })(),
    fetchTikTokOembed(cleanUrl),
  ]);

  if (detailResult.status === "fulfilled") {
    vData = detailResult.value;
  } else {
    lastError = detailResult.reason;
    if (oembedResult.status === "fulfilled") {
      vData = oembedResult.value;
      stages.push({ stage: "metadata-fallback", status: "done", detail: "Metadata publik TikTok oEmbed dipakai; komentar mungkin tidak tersedia." });
    }
  }

  if (!vData) {
    const fallbackError = oembedResult.status === "rejected" ? oembedResult.reason : lastError;
    throw fallbackError || new Error("Video TikTok tidak bisa diakses melalui sumber publik.");
  }

  const author = vData.author || {};
  const authorId = author.unique_id || author.uniqueId || "";
  const videoId = String(vData.id || vData.aweme_id || cleanUrl.match(/\/video\/(\d+)/)?.[1] || "");

  const canonicalUrl =
    authorId && videoId
      ? `https://www.tiktok.com/@${authorId}/video/${videoId}`
      : cleanUrl;

  stages.push({
    stage: "metadata",
    status: "done",
    detail: `Video ID ${videoId || "terdeteksi"} oleh @${authorId || "kreator"} berhasil dimuat`,
  });

  const scanItems = [];
  const seenComments = new Set();
  const seenReplies = new Set();
  const seenCursors = new Set();

  let commentCount = 0;
  let replyCount = 0;
  let commentPages = 0;
  let incomplete = false;
  let commentError = "";
  let foundDirectAuthorPreset = false;

  if (vData.title) {
    scanItems.push({
      text: vData.title,
      pinned: true,
      byAuthor: true,
      sourceType: "description",
    });
    if (hasDirectPresetUrl(vData.title)) {
      foundDirectAuthorPreset = true;
    }
  }

  function getCommentText(item) {
    const value = item?.text ?? item?.content ?? item?.comment ?? "";
    return typeof value === "string" ? value.trim() : "";
  }

  function getUserId(item) {
    const user = item?.user || item?.author || item?.user_info || {};
    return user.unique_id || user.uniqueId || user.unique_id_str || "";
  }

  function addComment(item, sourceType = "comment") {
    const text = getCommentText(item);
    if (!text) return false;

    const id = String(item?.cid || item?.comment_id || item?.commentId || item?.id || "");
    const userId = getUserId(item);
    const key = id || `${userId}:${text}`;

    const seen = sourceType === "reply" ? seenReplies : seenComments;
    if (seen.has(key)) return false;
    seen.add(key);

    const isPinned = Boolean(item?.is_pinned || item?.pinned || item?.stick_position);
    const isByAuthor = Boolean(
      (authorId && userId === authorId) ||
      (author.id && item?.user?.id && String(author.id) === String(item.user.id))
    );

    if ((isByAuthor || isPinned) && hasDirectPresetUrl(text)) {
      foundDirectAuthorPreset = true;
    }

    scanItems.push({
      text,
      pinned: isPinned,
      byAuthor: isByAuthor,
      sourceType,
      commentId: id,
      replyTotal: Number(
        item?.reply_total ||
          item?.reply_count ||
          item?.reply_comment_total ||
          item?.reply_comment_count ||
          item?.replyCount ||
          item?.total_reply_count ||
          item?.totalReplyCount ||
          0
      ),
    });

    if (sourceType === "reply") {
      replyCount++;
    } else {
      commentCount++;
    }

    return true;
  }

  async function fetchJsonWithRetry(endpoint, params, maxRetries = 2) {
    let attemptError = null;
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        const query = new URLSearchParams(params);
        const response = await fetch(`https://www.tikwm.com/api/${endpoint}?${query}`, {
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
            Accept: "application/json",
            Referer: "https://www.tikwm.com/",
          },
          signal: AbortSignal.timeout(3200),
        });

        if (response.status === 429 || response.status >= 500) {
          throw new Error(`HTTP ${response.status}`);
        }

        const json = await safeReadJson(response);

        if (json.code !== 0 && json.code !== "0") {
          const msg = String(json.msg || "Gagal membaca komentar.");
          if (/limit|fast|busy|try again|later/i.test(msg) && attempt + 1 < maxRetries) {
            await sleep(400);
            continue;
          }
          throw new Error(msg);
        }

        return json.data;
      } catch (err) {
        attemptError = err;
        if (attempt + 1 < maxRetries) {
          await sleep(300);
        }
      }
    }
    throw attemptError || new Error("Gagal menghubungi endpoint TikWM.");
  }

  function getItems(data) {
    if (Array.isArray(data)) return data;
    const candidates = [
      data?.comments,
      data?.comment_list,
      data?.comments_list,
      data?.list,
      data?.items,
      data?.data?.comments,
      data?.data?.comment_list,
      data?.data?.list,
      data?.data?.items,
      data?.data?.data?.comments,
      data?.data?.data?.list,
    ];
    return candidates.find(Array.isArray) || [];
  }

  function hasMorePages(data, currentCursor, nextCursor) {
    const raw = data?.hasMore ?? data?.has_more ?? data?.has_more_comments ?? data?.more;
    const saysMore = raw === true || raw === 1 || raw === "1" || raw === "true";
    const saysDone = raw === false || raw === 0 || raw === "0" || raw === "false";
    if (saysDone) return false;
    if (nextCursor == null || String(nextCursor) === String(currentCursor)) return false;
    return saysMore || Boolean(nextCursor);
  }

  // Tahap 2: Paginasi Cepat Komentar Utama (Sesuai Time Budget Serverless)
  let cursor = "0";

  for (let page = 0; page < 15; page++) {
    if (Date.now() - startTime > COMMENT_BUDGET_MS) break;

    try {
      const commentParams = {
        url: canonicalUrl,
        count: "50",
        cursor,
      };
      if (videoId) commentParams.video_id = videoId;

      const data = await fetchJsonWithRetry("comment/list", commentParams, 2);
      const comments = getItems(data);
      commentPages++;

      for (const comment of comments) {
        addComment(comment, "comment");
        const embeddedReplies = Array.isArray(comment?.replies)
          ? comment.replies
          : Array.isArray(comment?.reply_list)
            ? comment.reply_list
            : [];
        for (const reply of embeddedReplies) addComment(reply, "reply");
      }

      // Jika sudah menemukan preset langsung dari Author/Pinned di halaman awal, hemat waktu untuk ekstraksi
      if (foundDirectAuthorPreset && page >= 1) {
        break;
      }

      const nextCursor = data?.cursor ?? data?.next_cursor ?? data?.nextCursor ?? data?.data?.cursor;

      if (!hasMorePages(data, cursor, nextCursor) || seenCursors.has(String(nextCursor))) {
        break;
      }

      seenCursors.add(String(nextCursor));
      cursor = String(nextCursor);
    } catch (error) {
      if (commentCount === 0) {
        incomplete = true;
        lastError = error;
        commentError = error instanceof Error ? error.message : String(error);
      }
      break;
    }
  }

  stages.push({
    stage: "comments",
    status: incomplete && commentCount === 0 ? "partial" : "done",
    detail: `${commentCount} komentar utama dari ${commentPages} halaman berhasil dianalisis`,
  });

  // Tahap 3: Pemindaian Paralel Sub-Balasan (Concurrency = 4 agar super cepat & anti-timeout)
  const targets = scanItems
    .filter((item) => item.sourceType === "comment" && item.commentId && Number(item.replyTotal || 0) > 0)
    .sort((a, b) => {
      const priorityA =
        (a.byAuthor ? 100 : 0) +
        (a.pinned ? 50 : 0) +
        (PRESET_HINT_REGEX.test(a.text) ? 25 : 0) +
        Math.min(a.replyTotal, 20);
      const priorityB =
        (b.byAuthor ? 100 : 0) +
        (b.pinned ? 50 : 0) +
        (PRESET_HINT_REGEX.test(b.text) ? 25 : 0) +
        Math.min(b.replyTotal, 20);
      return priorityB - priorityA;
    })
    .slice(0, 12); // Fokus pada 12 thread diskusi paling relevan

  let replyErrorsCount = 0;

  await runWithConcurrency(targets, 4, async (target) => {
    if (Date.now() - startTime > REPLY_BUDGET_MS) return;

    let replyCursor = "0";
    const replyCursors = new Set();

    for (let page = 0; page < 3; page++) {
      if (Date.now() - startTime > REPLY_BUDGET_MS) break;

      try {
        const replyParams = {
          video_id: videoId || canonicalUrl,
          url: canonicalUrl,
          comment_id: String(target.commentId),
          count: "50",
          cursor: replyCursor,
        };

        const data = await fetchJsonWithRetry("comment/reply", replyParams, 1);
        const replies = getItems(data);

        for (const reply of replies) {
          addComment(reply, "reply");
        }

        const nextCursor = data?.cursor ?? data?.next_cursor ?? data?.nextCursor ?? data?.data?.cursor;

        if (!hasMorePages(data, replyCursor, nextCursor) || replyCursors.has(String(nextCursor))) {
          break;
        }

        replyCursors.add(String(nextCursor));
        replyCursor = String(nextCursor);
      } catch (error) {
        replyErrorsCount++;
        const errMsg = error instanceof Error ? error.message : String(error);
        if (replyCount === 0 && replyErrorsCount >= targets.length) {
          if (!commentError) commentError = errMsg;
        }
        break;
      }
    }
  });

  stages.push({
    stage: "replies",
    status: "done",
    detail: `${replyCount} sub-balasan dari ${targets.length} diskusi prioritas diperiksa`,
  });

  const { presetLinks, otherLinks } = await extractPresetsFromScanItems(scanItems, RESOLVE_DEADLINE_MS);
  const presetHashtags = findPresetHashtags(scanItems);
  const evidenceSources = [...new Set(scanItems.filter((item) => findPresetHashtags([item]).length).map((item) => item.sourceType))];
  const found = presetLinks.length > 0;

  stages.push({
    stage: "extraction",
    status: "done",
    detail: `${presetLinks.length} preset valid & ${otherLinks.length} tautan pendukung diekstrak`,
  });

  return {
    status: true,
    code: 200,
    creator: "Kyno",
    result: {
      found,
      totalPresets: presetLinks.length,
      platform: "tiktok",
      author: authorId ? `@${authorId}` : author.nickname || "",
      videoUrl: canonicalUrl,
      video: {
        id: videoId,
        url: canonicalUrl,
        title: vData.title || "",
        cover: vData.cover || vData.origin_cover || "",
        duration: Number(vData.duration || 0),
        stats: {
          views: Number(vData.play_count || 0),
          likes: Number(vData.digg_count || 0),
          comments: Number(vData.comment_count || 0),
          shares: Number(vData.share_count || 0),
        },
      },
      scan: {
        comments: commentCount,
        replies: replyCount,
        commentPages,
        incomplete: found ? false : incomplete,
        error: found ? undefined : commentError || undefined,
        stages,
      },
      presetLinks,
      presetHashtags,
      evidenceSources,
      otherLinks: otherLinks.length ? otherLinks : undefined,
      message: found
        ? `Ditemukan ${presetLinks.length} preset dari ${commentCount} komentar dan ${replyCount} balasan.`
        : incomplete
          ? `Pemindaian belum lengkap: ${commentCount} komentar dan ${replyCount} balasan berhasil diperiksa.${commentError ? ` Penyebab: ${commentError}` : " Layanan komentar membatasi atau gagal merespons."}`
          : `Sudah memeriksa ${commentCount} komentar dan ${replyCount} balasan secara menyeluruh, tetapi belum menemukan link preset publik.`,
    },
  };
}

function instagramShortcodeToMediaId(shortcode) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  let mediaId = 0n;
  const cleanCode = String(shortcode || "").slice(0, 11);
  for (const ch of cleanCode) {
    const idx = alphabet.indexOf(ch);
    if (idx === -1) continue;
    mediaId = mediaId * 64n + BigInt(idx);
  }
  return mediaId.toString();
}

function decodeHtmlEntities(str) {
  return String(str || "")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#039;/gi, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/\\u002F/gi, "/")
    .replace(/\\\//g, "/")
    .replace(/\\n/g, "\n");
}

async function scrapeInstagram(url) {
  const startTime = Date.now();
  let workingUrl = String(url || "").trim();
  const stages = [];

  const userAgent =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

  let shortcodeMatch = workingUrl.match(/(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)/i);
  if (!shortcodeMatch || /\/share\//i.test(workingUrl)) {
    try {
      for (let redirectCount = 0; redirectCount < 4; redirectCount++) {
        const shareRes = await fetch(workingUrl, {
          method: "GET",
          headers: {
            "User-Agent": userAgent,
            Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          },
          redirect: "manual",
          signal: AbortSignal.timeout(4000),
        });

        if ([301, 302, 303, 307, 308].includes(shareRes.status)) {
          const location = shareRes.headers.get("location");
          await shareRes.body?.cancel();
          if (!location) break;

          const nextUrl = new URL(location, workingUrl);
          const host = nextUrl.hostname.toLowerCase().replace(/^www\./, "");
          const allowed = ["instagram.com", "instagr.am", "ig.me"].some(
            (domain) => host === domain || host.endsWith(`.${domain}`)
          );
          if (nextUrl.protocol !== "https:" || !allowed) break;

          workingUrl = nextUrl.toString();
          shortcodeMatch = workingUrl.match(/(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)/i);
          if (shortcodeMatch && !/\/share\//i.test(workingUrl)) break;
          continue;
        }

        if (shareRes.ok && shareRes.url) {
          workingUrl = shareRes.url;
          shortcodeMatch = workingUrl.match(/(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)/i);
        }
        break;
      }
    } catch {}
  }

  const shortcode = shortcodeMatch ? shortcodeMatch[1] : null;
  if (!shortcode) {
    throw new Error("Format tautan Instagram tidak dikenali. Pastikan tautan berupa Post atau Reels.");
  }

  const canonicalUrl = `https://www.instagram.com/reel/${shortcode}/`;
  const scanItems = [];
  const seenComments = new Set();
  const seenReplies = new Set();

  let caption = "";
  let username = "";
  let coverUrl = "";
  let igComments = 0;
  let igReplies = 0;
  let mediaFound = false;

  function addIgText(text, sourceType = "comment", isAuthor = false, isPinned = false) {
    const clean = decodeHtmlEntities(text).trim();
    if (!clean) return;
    if (sourceType === "description") {
      if (!caption) caption = clean;
      scanItems.push({ text: clean, pinned: true, byAuthor: true, sourceType: "description" });
      return;
    }
    const targetSet = sourceType === "reply" ? seenReplies : seenComments;
    if (targetSet.has(clean)) return;
    targetSet.add(clean);

    scanItems.push({
      text: clean,
      pinned: Boolean(isPinned || isAuthor),
      byAuthor: Boolean(isAuthor),
      sourceType,
    });

    if (sourceType === "reply") igReplies++;
    else igComments++;
  }

  function extractFromMediaObject(mediaObj) {
    if (!mediaObj || typeof mediaObj !== "object") return;
    mediaFound = true;

    const ownerUser =
      mediaObj?.owner?.username ||
      mediaObj?.user?.username ||
      mediaObj?.caption?.user?.username ||
      "";
    if (ownerUser && !username) username = ownerUser;

    const dispUrl =
      mediaObj?.display_url ||
      mediaObj?.thumbnail_src ||
      mediaObj?.image_versions2?.candidates?.[0]?.url ||
      "";
    if (dispUrl && !coverUrl) coverUrl = dispUrl;

    const capText =
      mediaObj?.caption?.text ||
      mediaObj?.edge_media_to_caption?.edges?.[0]?.node?.text ||
      mediaObj?.caption ||
      "";
    if (typeof capText === "string" && capText.trim()) {
      addIgText(capText, "description", true, true);
    }

    const commentContainers = [
      mediaObj?.edge_media_to_parent_comment?.edges,
      mediaObj?.edge_media_to_comment?.edges,
      mediaObj?.edge_media_preview_comment?.edges,
      mediaObj?.comments?.edges,
      mediaObj?.comments,
      mediaObj?.preview_comments,
    ];

    for (const container of commentContainers) {
      if (!Array.isArray(container)) continue;
      for (const entry of container) {
        const node = entry?.node || entry;
        if (!node) continue;
        const cUser = node?.owner?.username || node?.user?.username || "";
        const isAuth = Boolean(username && cUser && cUser === username);
        const cText = node?.text || node?.comment_text || "";
        if (cText) addIgText(cText, "comment", isAuth, isAuth);

        const replyContainers = [
          node?.edge_threaded_comments?.edges,
          node?.replies?.edges,
          node?.child_comments,
          node?.preview_child_comments,
        ];
        for (const rCont of replyContainers) {
          if (!Array.isArray(rCont)) continue;
          for (const rEntry of rCont) {
            const rNode = rEntry?.node || rEntry;
            const rUser = rNode?.owner?.username || rNode?.user?.username || "";
            const rAuth = Boolean(username && rUser && rUser === username);
            const rText = rNode?.text || rNode?.comment_text || "";
            if (rText) addIgText(rText, "reply", rAuth, false);
          }
        }
      }
    }
  }

  let cookieStr = "";
  let csrf = "missing";
  let lsdToken = "AVqbxe3J_YA";

  try {
    const pageRes = await fetch(`https://www.instagram.com/p/${shortcode}/`, {
      headers: {
        "User-Agent": userAgent,
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9,id;q=0.8",
      },
      signal: AbortSignal.timeout(4000),
    });

    const rawCookies = pageRes.headers.getSetCookie ? pageRes.headers.getSetCookie() : [];
    cookieStr = rawCookies.map((c) => c.split(";")[0]).join("; ");
    const csrfMatch = cookieStr.match(/csrftoken=([^;]+)/);
    if (csrfMatch) csrf = csrfMatch[1];

    const pageHtml = await pageRes.text();
    const lsdMatch =
      pageHtml.match(/\["LSD",\[\],\{"token":"([^"]+)"\}/) ||
      pageHtml.match(/"lsd":"([^"]+)"/);
    if (lsdMatch) lsdToken = lsdMatch[1];

    const ogDescMatch =
      pageHtml.match(/<meta\s+property="og:description"\s+content="([^"]+)"/i) ||
      pageHtml.match(/<meta\s+name="description"\s+content="([^"]+)"/i);
    if (ogDescMatch && ogDescMatch[1]) {
      const rawOg = decodeHtmlEntities(ogDescMatch[1]);
      const userFromOg = rawOg.match(/(?:^|\s)@([a-zA-Z0-9._]+)/);
      if (userFromOg && !username) username = userFromOg[1];
      addIgText(rawOg, "description", true, true);
      mediaFound = true;
    }
  } catch {}

  const graphqlDocIds = [
    "8845758582119845",
    "10015901848480474",
  ];

  for (const docId of graphqlDocIds) {
    if (Date.now() - startTime > 5500) break;
    try {
      const payload = new URLSearchParams({
        av: "0",
        __d: "www",
        __user: "0",
        __a: "1",
        __req: "1",
        lsd: lsdToken,
        variables: JSON.stringify({
          shortcode,
          fetch_comment_count: 50,
          fetch_related_profile_media_count: 0,
          parent_comment_count: 50,
          child_comment_count: 10,
          fetch_like_count: 10,
          fetch_tagged_user_count: null,
          fetch_preview_comment_count: 10,
          has_threaded_comments: true,
          hoisted_comment_id: null,
          hoisted_reply_id: null,
          __relay_internal__pv__PolarisAIGMMediaWebLabelEnabledrelayprovider: false,
        }),
        doc_id: docId,
        server_timestamps: "true",
      });

      const gqlRes = await fetch("https://www.instagram.com/graphql/query", {
        method: "POST",
        headers: {
          "User-Agent": userAgent,
          Accept: "*/*",
          "Accept-Language": "en-US,en;q=0.9",
          "Content-Type": "application/x-www-form-urlencoded",
          "X-CSRFToken": csrf,
          "X-FB-LSD": lsdToken,
          "X-IG-App-ID": "936619743392459",
          "X-ASBD-ID": "129477",
          ...(cookieStr ? { Cookie: cookieStr } : {}),
          Referer: `https://www.instagram.com/p/${shortcode}/`,
        },
        body: payload.toString(),
        signal: AbortSignal.timeout(3500),
      });

      if (gqlRes.ok) {
        const json = await safeReadJson(gqlRes);
        const mediaItem =
          json?.data?.xdt_shortcode_media ||
          json?.data?.shortcode_media ||
          json?.data?.xdt_api__v1__media__shortcode__web_info?.items?.[0];

        if (mediaItem) {
          extractFromMediaObject(mediaItem);
          if (igComments > 0) break;
        }
      }
    } catch {}
  }

  stages.push({
    stage: "metadata",
    status: mediaFound ? "done" : "partial",
    detail: mediaFound
      ? `Data utama Reels/Post @${username || "kreator"} terdeteksi`
      : "Beralih ke jalur ekstraksi Embed & Mobile API",
  });

  // Jalur Embed Captioned
  if (Date.now() - startTime < 7500) {
    try {
      const embedRes = await fetch(`https://www.instagram.com/p/${shortcode}/embed/captioned/`, {
        headers: {
          "User-Agent": userAgent,
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "en-US,en;q=0.9",
        },
        signal: AbortSignal.timeout(4000),
      });

      if (embedRes.ok) {
        const embedHtml = await embedRes.text();

        const ctxMatch = embedHtml.match(/window\.__additionalDataLoaded\s*\(\s*['"][^'"]+['"]\s*,\s*(\{.+?\})\s*\)\s*;/s);
        if (ctxMatch && ctxMatch[1]) {
          try {
            const parsedCtx = JSON.parse(ctxMatch[1]);
            extractFromMediaObject(parsedCtx?.shortcode_media || parsedCtx);
          } catch {}
        }

        const jsonSliceMatch = embedHtml.match(/"contextJSON"\s*:\s*"(\{.+?\})"/);
        if (jsonSliceMatch && jsonSliceMatch[1]) {
          try {
            const unescaped = JSON.parse(`"${jsonSliceMatch[1]}"`);
            const parsedContext = JSON.parse(unescaped);
            extractFromMediaObject(parsedContext?.gql_data?.shortcode_media || parsedContext?.gql_data || parsedContext);
          } catch {}
        }

        const embedUserMatch = embedHtml.match(/class="UsernameText"[^>]*>([^<]+)</i);
        if (embedUserMatch && !username) {
          username = embedUserMatch[1].trim();
        }

        const captionBlockMatch = embedHtml.match(/class="Caption"[^>]*>([\s\S]*?)<\/div>/i);
        if (captionBlockMatch) {
          const cleanCap = captionBlockMatch[1]
            .replace(/<br\s*\/?>/gi, "\n")
            .replace(/<[^>]+>/g, " ");
          addIgText(cleanCap, "description", true, true);
          mediaFound = true;
        }

        const commentBlocks = embedHtml.matchAll(/class="CaptionComment[^"]*"[^>]*>([\s\S]*?)<\/div>/gi);
        for (const match of commentBlocks) {
          const cleanComment = match[1]
            .replace(/<br\s*\/?>/gi, "\n")
            .replace(/<[^>]+>/g, " ");
          addIgText(cleanComment, "comment", false, false);
          mediaFound = true;
        }

        const rawUrlsInEmbed = normalizeFoundUrls(embedHtml);
        for (const u of rawUrlsInEmbed) {
          if (PRESET_5MB_REGEX.test(u) || PRESET_XML_REGEX.test(u) || SHORTLINK_REGEX.test(u)) {
            addIgText(u, "comment", true, true);
            mediaFound = true;
          }
        }
      }
    } catch {}
  }

  if (!mediaFound || igComments === 0) {
    try {
      const metaEmbed = await fetchMetaOembed(canonicalUrl, "instagram");
      if (metaEmbed?.html) {
        addIgText(decodePublicHtml(metaEmbed.html), "description", true, true);
        for (const foundUrl of normalizeFoundUrls(metaEmbed.html)) {
          if (PRESET_5MB_REGEX.test(foundUrl) || PRESET_XML_REGEX.test(foundUrl) || SHORTLINK_REGEX.test(foundUrl)) {
            addIgText(foundUrl, "description", true, true);
          }
        }
        mediaFound = true;
        stages.push({ stage: "meta-oembed", status: "done", detail: "Instagram Meta oEmbed publik berhasil diperiksa tanpa token." });
      }
    } catch (error) {
      stages.push({ stage: "meta-oembed", status: "partial", detail: error instanceof Error ? error.message : "Meta oEmbed tidak tersedia." });
    }
  }

  stages.push({
    stage: "comments",
    status: igComments > 0 ? "done" : "partial",
    detail:
      igComments > 0
        ? `${igComments} komentar & ${igReplies} balasan Instagram berhasil diperiksa`
        : "Caption & embed publik berhasil diperiksa",
  });

  if (!mediaFound && scanItems.length === 0) {
    throw new Error(
      "Instagram membatasi akses tanpa login untuk Reels ini atau akun bersifat privat. Jika preset ada di komentar, coba salin link presetnya secara langsung."
    );
  }

  const { presetLinks, otherLinks } = await extractPresetsFromScanItems(scanItems, startTime + 9000);
  const presetHashtags = findPresetHashtags(scanItems);
  const evidenceSources = [...new Set(scanItems.filter((item) => findPresetHashtags([item]).length).map((item) => item.sourceType))];
  const found = presetLinks.length > 0;

  stages.push({
    stage: "extraction",
    status: "done",
    detail: `${presetLinks.length} preset valid & ${otherLinks.length} tautan pendukung diekstrak`,
  });

  return {
    status: true,
    code: 200,
    creator: "Kyno",
    result: {
      found,
      totalPresets: presetLinks.length,
      platform: "instagram",
      author: username ? `@${username}` : "",
      authorDetail: {
        uniqueId: username,
        profileUrl: username ? `https://www.instagram.com/${username}/` : "",
      },
      videoUrl: canonicalUrl,
      video: {
        shortcode,
        url: canonicalUrl,
        title: caption || `Instagram Reels (${shortcode})`,
        cover: coverUrl || undefined,
      },
      scan: {
        comments: igComments,
        replies: igReplies,
        incomplete: !found && igComments === 0,
        stages,
      },
      presetLinks,
      presetHashtags,
      evidenceSources,
      message: found
        ? `Berhasil menemukan ${presetLinks.length} preset Alight Motion dari Instagram.`
        : igComments > 0
          ? `Sudah memeriksa deskripsi, ${igComments} komentar, dan ${igReplies} balasan Instagram, namun belum ditemukan link preset.`
          : "Deskripsi dan embed Reels telah diperiksa, namun Instagram menyembunyikan daftar komentar penuh untuk akses publik tanpa login.",
      otherLinks: otherLinks.length > 0 ? otherLinks : undefined,
    },
  };
}

function decodePublicHtml(value) {
  return String(value || "")
    .replace(/<br\s*\/?\s*>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&#x27;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/\s+/g, " ")
    .trim();
}

function readPublicMeta(html, key, attribute = "property") {
  const patterns = [
    new RegExp('<meta[^>]+\\b' + attribute + '="' + key + '"[^>]+\\bcontent="([^"]*)"[^>]*>', "i"),
    new RegExp('<meta[^>]+\\bcontent="([^"]*)"[^>]+\\b' + attribute + '="' + key + '"[^>]*>', "i"),
  ];
  for (const pattern of patterns) {
    const match = String(html || "").match(pattern);
    if (match?.[1]) return decodePublicHtml(match[1]);
  }
  return "";
}

async function fetchPublicPage(url) {
  const response = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; ScriptStationV2/2.3; +https://github.com/Mcpecreative28/ScriptStationV2)",
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7",
      Referer: new URL(url).origin + "/",
    },
    redirect: "follow",
    signal: AbortSignal.timeout(4500),
  });
  if (!response.ok) throw new Error("Halaman publik menolak permintaan (HTTP " + response.status + ").");
  const html = await response.text();
  const titleTag = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = readPublicMeta(html, "og:title") || decodePublicHtml(titleTag?.[1] || "");
  const description = readPublicMeta(html, "og:description")
    || readPublicMeta(html, "description", "name")
    || readPublicMeta(html, "twitter:description", "name");
  const cover = readPublicMeta(html, "og:image");
  const text = decodePublicHtml(html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
  ).slice(0, 12000);
  return { html, title, description, cover, text };
}

async function fetchMetaOembed(url, platform) {
  const endpointByPlatform = {
    instagram: "instagram_oembed",
    threads: "threads_oembed",
    facebook: /video|watch|reel/i.test(url) ? "oembed_video" : "oembed_post",
  };
  const endpointName = endpointByPlatform[platform];
  if (!endpointName) return null;
  const endpoint = new URL("https://graph.facebook.com/v27.0/" + endpointName);
  endpoint.searchParams.set("url", url);
  endpoint.searchParams.set("omitscript", "true");
  const response = await fetch(endpoint, {
    headers: { Accept: "application/json", "User-Agent": "ScriptStationV2/2.3" },
    signal: AbortSignal.timeout(4200),
  });
  if (!response.ok) throw new Error("Meta oEmbed HTTP " + response.status);
  const payload = await safeReadJson(response);
  if (!payload?.html && !payload?.title) throw new Error("Meta oEmbed tidak mengembalikan embed publik.");
  return payload;
}

async function scrapePublicMetadata(url, platform) {
  const startTime = Date.now();
  const [pageResult, embedResult] = await Promise.allSettled([
    fetchPublicPage(url),
    fetchMetaOembed(url, platform),
  ]);
  const page = pageResult.status === "fulfilled" ? pageResult.value : { html: "", title: "", description: "", cover: "", text: "" };
  const embed = embedResult.status === "fulfilled" ? embedResult.value : null;
  const embedHtml = String(embed?.html || "");
  const combinedHtml = [page.html, embedHtml].filter(Boolean).join("\n");
  const title = page.title || String(embed?.title || "");
  const description = page.description || String(embed?.description || "");
  const text = [page.text, decodePublicHtml(embedHtml)].filter(Boolean).join(" ").slice(0, 18000);
  if (!combinedHtml && !title && !description) {
    const errors = [pageResult, embedResult].filter((item) => item.status === "rejected").map((item) => item.reason?.message || "Akses publik gagal");
    throw new Error(errors.join(" | ") || "Metadata publik tidak tersedia.");
  }
  const scanItems = [];
  if (title) scanItems.push({ text: title, pinned: true, byAuthor: true, sourceType: "title" });
  if (description) scanItems.push({ text: description, pinned: true, byAuthor: true, sourceType: "description" });
  if (text) scanItems.push({ text, pinned: false, byAuthor: false, sourceType: embedHtml ? "public-embed-and-page" : "public-page-text" });
  if (combinedHtml) scanItems.push({ text: combinedHtml.slice(0, 160000), pinned: false, byAuthor: false, sourceType: embedHtml ? "public-embed-html" : "public-page-html" });
  const { presetLinks, otherLinks } = await extractPresetsFromScanItems(scanItems, startTime + 7000);
  const presetHashtags = findPresetHashtags(scanItems);
  const found = presetLinks.length > 0;
  const stages = [
    { stage: "metadata", status: title || description || embedHtml ? "done" : "partial", detail: embedHtml ? "Metadata halaman dan Meta oEmbed publik berhasil dibaca." : "Metadata halaman publik berhasil dibaca." },
    { stage: "comments", status: "partial", detail: "Endpoint metadata publik tidak menyediakan daftar komentar; komentar tidak dihitung sebagai sudah diperiksa." },
    { stage: "extraction", status: "done", detail: presetLinks.length + " preset dan " + otherLinks.length + " tautan pendukung diekstrak." },
  ];
  return {
    status: true,
    code: 200,
    creator: "Kyno",
    result: {
      found,
      totalPresets: presetLinks.length,
      platform,
      author: "",
      videoUrl: url,
      video: { url, title: title || description || "Halaman publik " + platform, cover: page.cover || undefined },
      scan: { comments: 0, replies: 0, incomplete: true, stages },
      presetLinks,
      presetHashtags,
      evidenceSources: [...new Set(scanItems.filter((item) => findPresetHashtags([item]).length).map((item) => item.sourceType))],
      message: found ? "Preset ditemukan dari metadata atau embed publik." : "Metadata publik berhasil diperiksa; daftar komentar tidak tersedia melalui jalur ini.",
      otherLinks: otherLinks.length ? otherLinks : undefined,
    },
  };
}
async function scrapeX(url) {
  const match = String(url).match(/(?:x|twitter)\.com\/[^/]+\/status\/(\d+)/i);
  if (!match) return await scrapePublicMetadata(url, "x");
  try {
    const response = await fetch("https://api.vxtwitter.com/Twitter/" + match[1], {
      headers: { Accept: "application/json", "User-Agent": "ScriptStationV2/2.3" },
      signal: AbortSignal.timeout(4200),
    });
    if (!response.ok) throw new Error("X public metadata HTTP " + response.status);
    const payload = await safeReadJson(response);
    const text = String(payload.text || payload.full_text || payload.description || "");
    if (!text) throw new Error("X metadata provider tidak mengembalikan isi post.");
    const scanItems = [{ text, pinned: true, byAuthor: true, sourceType: "post" }];
    const { presetLinks, otherLinks } = await extractPresetsFromScanItems(scanItems, Date.now() + 6000);
    const presetHashtags = findPresetHashtags(scanItems);
    const author = payload.user_name || payload.user_screen_name || payload.screen_name || "";
    const found = presetLinks.length > 0;
    return {
      status: true, code: 200, creator: "Kyno",
      result: {
        found, totalPresets: presetLinks.length, platform: "x",
        author: author ? "@" + String(author).replace(/^@/, "") : "",
        videoUrl: payload.tweetURL || url,
        video: { url: payload.tweetURL || url, title: text, cover: payload.media_extended?.[0]?.thumbnail_url || undefined, stats: { likes: payload.likes || 0, comments: payload.replies || 0, shares: payload.retweets || 0 } },
        scan: { comments: 0, replies: 0, incomplete: true, stages: [
          { stage: "metadata", status: "done", detail: "Metadata post publik X dibaca melalui provider embed pihak ketiga." },
          { stage: "comments", status: "partial", detail: "Thread komentar X tidak tersedia melalui provider metadata ini." },
          { stage: "extraction", status: "done", detail: presetLinks.length + " preset dan " + otherLinks.length + " tautan pendukung diekstrak." },
        ]},
        presetLinks, presetHashtags, evidenceSources: presetHashtags.length ? ["post"] : [],
        message: found ? "Preset ditemukan dari post publik X." : "Metadata post publik X diperiksa; belum ditemukan tautan preset.",
        otherLinks: otherLinks.length ? otherLinks : undefined,
      },
    };
  } catch {
    return await scrapePublicMetadata(url, "x");
  }
}

async function scrapeMastodon(url) {
  const parsed = new URL(url);
  const match = parsed.pathname.match(/\/@[^/]+\/(\d+)/);
  if (!match || !MASTODON_HOSTS.has(parsed.hostname.replace(/^www\./, ""))) {
    return await scrapePublicMetadata(url, "mastodon");
  }
  const statusId = match[1];
  const base = parsed.origin + "/api/v1/statuses/" + encodeURIComponent(statusId);
  const [statusResult, contextResult] = await Promise.allSettled([
    fetch(base, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(4000) }).then(async (response) => {
      if (!response.ok) throw new Error("Mastodon status HTTP " + response.status);
      return safeReadJson(response);
    }),
    fetch(base + "/context", { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(4500) }).then(async (response) => {
      if (!response.ok) throw new Error("Mastodon context HTTP " + response.status);
      return safeReadJson(response);
    }),
  ]);
  if (statusResult.status !== "fulfilled") throw statusResult.reason || new Error("Status Mastodon publik tidak tersedia.");
  const status = statusResult.value;
  const context = contextResult.status === "fulfilled" ? contextResult.value : { descendants: [] };
  const scanItems = [];
  const rootText = decodePublicHtml(status.content || "");
  if (rootText) scanItems.push({ text: rootText, pinned: true, byAuthor: true, sourceType: "post" });
  let comments = 0;
  let replies = 0;
  for (const item of context.descendants || []) {
    const text = decodePublicHtml(item.content || "");
    if (!text) continue;
    scanItems.push({ text, pinned: false, byAuthor: false, sourceType: "reply" });
    if (String(item.in_reply_to_id || "") === String(status.id)) comments++; else replies++;
  }
  const { presetLinks, otherLinks } = await extractPresetsFromScanItems(scanItems, Date.now() + 6500);
  const presetHashtags = findPresetHashtags(scanItems);
  const author = status.account?.acct || status.account?.username || "";
  const found = presetLinks.length > 0;
  return {
    status: true, code: 200, creator: "Kyno",
    result: {
      found, totalPresets: presetLinks.length, platform: "mastodon",
      author: author ? "@" + author : "", videoUrl: status.url || url,
      video: { url: status.url || url, title: rootText || "Mastodon public status", stats: { likes: status.favourites_count || 0, shares: status.reblogs_count || 0, comments: status.replies_count || comments + replies } },
      scan: { comments, replies, incomplete: contextResult.status !== "fulfilled", stages: [
        { stage: "metadata", status: "done", detail: "Status publik Mastodon dibaca dari REST API instance." },
        { stage: "comments", status: contextResult.status === "fulfilled" ? "done" : "partial", detail: contextResult.status === "fulfilled" ? comments + " komentar dan " + replies + " balasan publik diperiksa." : "Instance tidak membuka konteks thread secara anonim." },
        { stage: "extraction", status: "done", detail: presetLinks.length + " preset dan " + otherLinks.length + " tautan pendukung diekstrak." },
      ]},
      presetLinks, presetHashtags,
      evidenceSources: [...new Set(scanItems.filter((item) => findPresetHashtags([item]).length).map((item) => item.sourceType))],
      message: found ? "Preset ditemukan dari status atau balasan Mastodon." : "Status publik dan thread yang tersedia diperiksa; belum ditemukan tautan preset.",
      otherLinks: otherLinks.length ? otherLinks : undefined,
    },
  };
}

async function scrapeVimeo(url) {
  const endpoint = new URL("https://vimeo.com/api/oembed.json");
  endpoint.searchParams.set("url", url);
  const response = await fetch(endpoint, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(4200) });
  if (!response.ok) throw new Error("Vimeo oEmbed HTTP " + response.status);
  const payload = await safeReadJson(response);
  const scanItems = [];
  if (payload.title) scanItems.push({ text: payload.title, pinned: true, byAuthor: true, sourceType: "title" });
  if (payload.description) scanItems.push({ text: payload.description, pinned: true, byAuthor: true, sourceType: "description" });
  if (payload.html) scanItems.push({ text: payload.html, pinned: false, byAuthor: false, sourceType: "oembed" });
  const { presetLinks, otherLinks } = await extractPresetsFromScanItems(scanItems, Date.now() + 6000);
  const presetHashtags = findPresetHashtags(scanItems);
  const found = presetLinks.length > 0;
  return {
    status: true, code: 200, creator: "Kyno",
    result: {
      found, totalPresets: presetLinks.length, platform: "vimeo",
      author: payload.author_name || "", videoUrl: url,
      video: { url, title: payload.title || "Vimeo video", cover: payload.thumbnail_url || undefined },
      scan: { comments: 0, replies: 0, incomplete: true, stages: [
        { stage: "metadata", status: "done", detail: "Metadata video publik dibaca melalui Vimeo oEmbed." },
        { stage: "comments", status: "partial", detail: "Vimeo oEmbed tidak menyediakan daftar komentar." },
        { stage: "extraction", status: "done", detail: presetLinks.length + " preset dan " + otherLinks.length + " tautan pendukung diekstrak." },
      ]},
      presetLinks, presetHashtags,
      evidenceSources: [...new Set(scanItems.filter((item) => findPresetHashtags([item]).length).map((item) => item.sourceType))],
      message: found ? "Preset ditemukan dari metadata atau embed Vimeo." : "Metadata Vimeo diperiksa; belum ditemukan tautan preset.",
      otherLinks: otherLinks.length ? otherLinks : undefined,
    },
  };
}

async function scrapeBluesky(url) {
  const match = String(url).match(/bsky\.app\/profile\/([^/]+)\/post\/([^/?#]+)/i);
  if (!match) throw new Error("Format tautan post Bluesky tidak dikenali.");
  const [, handle, rkey] = match;
  const resolveUrl = "https://public.api.bsky.app/xrpc/com.atproto.identity.resolveHandle?handle=" + encodeURIComponent(handle);
  const resolveResponse = await fetch(resolveUrl, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(3500) });
  if (!resolveResponse.ok) throw new Error("Bluesky handle resolution HTTP " + resolveResponse.status);
  const identity = await safeReadJson(resolveResponse);
  const uri = "at://" + identity.did + "/app.bsky.feed.post/" + rkey;
  const threadUrl = "https://public.api.bsky.app/xrpc/app.bsky.feed.getPostThread?uri=" + encodeURIComponent(uri) + "&depth=6&parentHeight=0";
  const threadResponse = await fetch(threadUrl, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(4500) });
  if (!threadResponse.ok) throw new Error("Bluesky thread HTTP " + threadResponse.status);
  const payload = await safeReadJson(threadResponse);
  const root = payload.thread?.post;
  if (!root) throw new Error("Post Bluesky tidak tersedia atau tidak publik.");
  const scanItems = [];
  const addPost = (post, type) => {
    const text = post?.record?.text || "";
    if (text) scanItems.push({ text, pinned: type === "description", byAuthor: type === "description", sourceType: type });
  };
  addPost(root, "description");
  let comments = 0;
  let replies = 0;
  const visit = (node, depth = 0) => {
    for (const reply of node?.replies || []) {
      if (reply?.post?.record?.text) {
        addPost(reply.post, "reply");
        if (depth === 0) comments++; else replies++;
      }
      visit(reply, depth + 1);
    }
  };
  visit(payload.thread);
  const { presetLinks, otherLinks } = await extractPresetsFromScanItems(scanItems, Date.now() + 6000);
  const presetHashtags = findPresetHashtags(scanItems);
  const author = root.author?.handle || handle;
  const found = presetLinks.length > 0;
  return {
    status: true,
    code: 200,
    creator: "Kyno",
    result: {
      found, totalPresets: presetLinks.length, platform: "bluesky", author: "@" + author, videoUrl: url,
      video: { url, title: root.record?.text || "Bluesky post", stats: { likes: root.likeCount || 0, comments: comments + replies } },
      scan: { comments, replies, incomplete: false, stages: [
        { stage: "metadata", status: "done", detail: "Post publik dan metadata author berhasil dibaca melalui AT Protocol." },
        { stage: "comments", status: "done", detail: comments + " komentar dan " + replies + " balasan thread publik diperiksa." },
        { stage: "extraction", status: "done", detail: presetLinks.length + " preset dan " + otherLinks.length + " tautan pendukung diekstrak." },
      ]},
      presetLinks, presetHashtags,
      evidenceSources: [...new Set(scanItems.filter((item) => findPresetHashtags([item]).length).map((item) => item.sourceType))],
      message: found ? "Preset ditemukan dari post atau balasan Bluesky." : "Post dan balasan publik diperiksa, tetapi belum ada tautan preset.",
      otherLinks: otherLinks.length ? otherLinks : undefined,
    },
  };
}

async function scrapeTelegram(url) {
  const match = String(url).match(/(?:t\.me|telegram\.me)\/(?:s\/)?([a-zA-Z0-9_]+)/i);
  if (!match) throw new Error("Tautan channel Telegram publik tidak dikenali.");
  const channel = match[1];
  const page = await fetchPublicPage("https://t.me/s/" + encodeURIComponent(channel));
  const scanItems = [];
  if (page.title) scanItems.push({ text: page.title, pinned: true, byAuthor: true, sourceType: "channel-title" });
  if (page.description) scanItems.push({ text: page.description, pinned: true, byAuthor: true, sourceType: "channel-description" });
  const messageBlocks = [...page.html.matchAll(/<div[^>]*class=[\\\"'][^\\\"']*tgme_widget_message_text[^\\\"']*[\\\"'][^>]*>([\s\S]*?)<\/div>/gi)];
  for (const block of messageBlocks.slice(-40)) {
    const text = decodePublicHtml(block[1]);
    if (text) scanItems.push({ text, pinned: false, byAuthor: false, sourceType: "channel-post" });
  }
  if (!messageBlocks.length && page.text) scanItems.push({ text: page.text, pinned: false, byAuthor: false, sourceType: "channel-preview" });
  const { presetLinks, otherLinks } = await extractPresetsFromScanItems(scanItems, Date.now() + 7000);
  const presetHashtags = findPresetHashtags(scanItems);
  const found = presetLinks.length > 0;
  return {
    status: true,
    code: 200,
    creator: "Kyno",
    result: {
      found, totalPresets: presetLinks.length, platform: "telegram", author: channel, videoUrl: url,
      video: { url, title: page.title || "Telegram channel " + channel, cover: page.cover || undefined },
      scan: { comments: 0, replies: 0, incomplete: true, stages: [
        { stage: "metadata", status: "done", detail: "Preview channel Telegram publik berhasil dibaca." },
        { stage: "comments", status: "partial", detail: scanItems.filter((item) => item.sourceType === "channel-post").length + " post channel publik diperiksa; reply thread tidak dihitung." },
        { stage: "extraction", status: "done", detail: presetLinks.length + " preset dan " + otherLinks.length + " tautan pendukung diekstrak." },
      ]},
      presetLinks, presetHashtags,
      evidenceSources: [...new Set(scanItems.filter((item) => findPresetHashtags([item]).length).map((item) => item.sourceType))],
      message: found ? "Preset ditemukan pada preview post channel Telegram publik." : "Preview channel publik diperiksa; tidak ada tautan preset yang terdeteksi.",
      otherLinks: otherLinks.length ? otherLinks : undefined,
    },
  };
}

async function scrapeDirect(url) {
  const scanItems = [{ text: url, pinned: true, byAuthor: true, sourceType: "direct" }];
  const { presetLinks, otherLinks } = await extractPresetsFromScanItems(scanItems);
  const found = presetLinks.length > 0;

  return {
    status: true,
    code: 200,
    creator: "Kyno",
    result: {
      found,
      totalPresets: presetLinks.length,
      platform: "direct",
      author: "",
      videoUrl: url,
      presetLinks,
      message: found
        ? `Berhasil menemukan ${presetLinks.length} preset Alight Motion.`
        : "Link preset tidak dapat diekstrak.",
      otherLinks: otherLinks.length > 0 ? otherLinks : undefined,
    },
  };
}

async function findAmPresets(inputUrl) {
  if (!inputUrl || typeof inputUrl !== "string") {
    throw new Error("Parameter URL wajib disertakan.");
  }

  const platform = detectPlatform(inputUrl);
  switch (platform) {
    case "youtube": return await scrapeYouTube(inputUrl);
    case "tiktok": return await scrapeTikTok(inputUrl);
    case "instagram": return await scrapeInstagram(inputUrl);
    case "x": return await scrapeX(inputUrl);
    case "mastodon": return await scrapeMastodon(inputUrl);
    case "vimeo": return await scrapeVimeo(inputUrl);
    case "bluesky": return await scrapeBluesky(inputUrl);
    case "telegram": return await scrapeTelegram(inputUrl);
    case "direct": return await scrapeDirect(inputUrl);
    default: return await scrapePublicMetadata(inputUrl, platform);
  }
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { findAmPresets, detectPlatform };
}

const isDirectRun =
  (typeof require !== "undefined" && require.main === module) ||
  (typeof process !== "undefined" &&
    process.argv[1] &&
    (process.argv[1].endsWith("amfinder-preset-scraper.js") ||
      process.argv[1].endsWith("amfinder-preset-scraper.cjs") ||
      process.argv[1].endsWith("amfinder.js")));

if (isDirectRun) {
  const targetUrl = process.argv[2] || "https://vt.tiktok.com/ZSgng6wD6/";
  findAmPresets(targetUrl)
    .then((res) => {
      console.log(JSON.stringify(res, null, 2));
    })
    .catch((err) => {
      console.error(JSON.stringify({ status: false, code: 500, error: err.message }, null, 2));
      process.exit(1);
    });
}