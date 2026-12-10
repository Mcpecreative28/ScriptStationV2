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
  tiktok: "TikTok",
  youtube: "YouTube",
  instagram: "Instagram",
  facebook: "Facebook",
  x: "X",
  threads: "Threads",
  capcut: "CapCut",
};

function decodeEntities(value) {
  return String(value || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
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
  } catch {
    return false;
  }
}

function parseBingRss(xml, platform) {
  const items = String(xml || "").match(/<item(?:\s[^>]*)?>[\s\S]*?<\/item>/gi) || [];
  const output = [];
  const seen = new Set();
  for (const item of items) {
    const title = readTag(item, "title");
    const rawUrl = readTag(item, "link");
    const description = readTag(item, "description");
    if (!rawUrl || !isPlatformUrl(rawUrl, platform) || seen.has(rawUrl)) continue;
    seen.add(rawUrl);
    output.push({
      title: title || rawUrl,
      url: rawUrl,
      description: description.slice(0, 700),
      platform: PLATFORM_LABELS[platform],
      platformId: platform,
    });
  }
  return output;
}

function buildPlatformQuery(query, platform) {
  const clean = String(query || "").replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 100);
  if (clean.length < 2) throw new Error("Kata kunci minimal 2 karakter.");
  if (!PLATFORM_HOSTS[platform]) throw new Error("Platform tidak didukung.");
  const domains = PLATFORM_HOSTS[platform].map((domain) => "site:" + domain).join(" OR ");
  return "(" + domains + ') ("alight motion" OR alightmotion OR preset OR xml OR 5mb) "' + clean.replace(/"/g, "") + '"';
}

function extractDirectPresetUrls(text) {
  const matches = String(text || "").match(/(?:https?:\/\/|www\.)[^\s<>"'\x60()[\]{}]+/gi) || [];
  const results = [];
  for (let value of matches) {
    value = value.replace(/[.,!?;:]+$/g, "").replace(/[)\]}]+$/g, "");
    if (/^www\./i.test(value)) value = "https://" + value;
    try {
      const parsed = new URL(value);
      const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
      if (parsed.protocol !== "https:" || parsed.username || parsed.password) continue;
      if (/^(alight\.link|alightcreative\.com|alightmotion\.com|drive\.google\.com|drive\.usercontent\.google\.com|mediafire\.com|sfile\.mobi|mega\.nz|dropbox\.com|pixeldrain\.com|gofile\.io|catbox\.moe|we\.tl|1drv\.ms|onedrive\.live\.com|s\.id|bit\.ly|tinyurl\.com|cutt\.ly|t\.co|rb\.gy|linktr\.ee|heylink\.me|beacons\.ai|taplink\.cc|snipfeed\.co)$/.test(host)) {
        results.push(parsed.toString());
      }
    } catch {}
  }
  return [...new Set(results)];
}

async function runWithConcurrency(items, limit, worker) {
  const queue = [...items];
  const results = [];
  const runners = Array.from({ length: Math.min(limit, queue.length) }, async () => {
    while (queue.length) {
      const item = queue.shift();
      if (!item) continue;
      try { results.push(await worker(item)); } catch {}
    }
  });
  await Promise.all(runners);
  return results;
}

async function searchAmPresets(query, requestedPlatforms, findAmPresets) {
  const selected = [...new Set((Array.isArray(requestedPlatforms) ? requestedPlatforms : Object.keys(PLATFORM_HOSTS))
    .filter((item) => Object.prototype.hasOwnProperty.call(PLATFORM_HOSTS, item)))];
  if (!selected.length) throw new Error("Pilih setidaknya satu platform.");

  const jobs = selected.map(async (platform) => {
    const searchUrl = "https://www.bing.com/search?format=rss&q=" + encodeURIComponent(buildPlatformQuery(query, platform));
    const response = await fetch(searchUrl, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; ScriptStationAMFinder/1.0)", Accept: "application/rss+xml,application/xml,text/xml" },
      signal: AbortSignal.timeout(6500),
    });
    if (!response.ok) throw new Error(PLATFORM_LABELS[platform] + " search returned HTTP " + response.status);
    const xml = await response.text();
    return { platform, sources: parseBingRss(xml, platform) };
  });

  const settled = await Promise.allSettled(jobs);
  const sources = [];
  const warnings = [];
  const failed = [];
  for (let index = 0; index < settled.length; index++) {
    const result = settled[index];
    const platform = selected[index];
    if (result.status === "fulfilled") sources.push(...result.value.sources);
    else {
      failed.push(platform);
      warnings.push(PLATFORM_LABELS[platform] + ": indeks publik tidak dapat diakses saat ini.");
    }
  }

  const uniqueSources = [...new Map(sources.map((source) => [source.url, source])).values()]
    .slice(0, 28);
  const presetMap = new Map();
  for (const source of uniqueSources) {
    for (const url of extractDirectPresetUrls(source.title + " " + source.description)) {
      if (!presetMap.has(url)) presetMap.set(url, {
        type: /alight\.link|alightcreative|alightmotion/i.test(url) ? "5mb" : /drive\.google|mediafire|sfile|mega\.nz|dropbox|pixeldrain|gofile|catbox|we\.tl|1drv|onedrive/i.test(url) ? "xml" : "shortlink",
        title: "Preset Alight Motion",
        url,
        sourceUrl: source.url,
        platform: source.platform,
      });
    }
  }

  const inspectable = uniqueSources
    .filter((source) => ["tiktok", "youtube", "instagram"].includes(source.platformId))
    .slice(0, 4);
  const inspected = await runWithConcurrency(inspectable, 2, async (source) => {
    const response = await findAmPresets(source.url);
    const data = response && response.status ? response.result : null;
    if (!data) return null;
    for (const preset of data.presetLinks || []) {
      if (!presetMap.has(preset.url)) {
        presetMap.set(preset.url, {
          ...preset,
          sourceUrl: source.url,
          platform: source.platform,
        });
      }
    }
    return source.url;
  });

  const orderedPresets = [...presetMap.values()];
  if (failed.length === selected.length) {
    throw new Error("Layanan indeks pencarian sedang tidak tersedia. Coba lagi beberapa saat.");
  }
  if (!uniqueSources.length) warnings.push("Tidak ada halaman publik yang muncul pada indeks pencarian untuk kata kunci ini.");
  warnings.push("Hasil berasal dari indeks web publik. Komentar atau bio yang tidak diindeks atau dibatasi platform tidak dapat dijamin muncul.");
  return {
    query: String(query).trim(),
    queried: selected.map((platform) => PLATFORM_LABELS[platform]),
    sources: uniqueSources.map(({ title, url, description, platform }) => ({ title, url, description, platform, inspected: inspected.includes(url) })),
    presetLinks: orderedPresets,
    warnings,
    counts: { sources: uniqueSources.length, presets: orderedPresets.length, inspected: inspected.length },
  };
}

module.exports = {
  PLATFORM_HOSTS,
  buildPlatformQuery,
  parseBingRss,
  extractDirectPresetUrls,
  searchAmPresets,
};
