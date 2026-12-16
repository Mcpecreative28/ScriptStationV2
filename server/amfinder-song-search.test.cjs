const assert = require("node:assert/strict");
const { test } = require("node:test");
const { PLATFORM_HOSTS, PLATFORM_CAPABILITIES, PRESET_HASHTAGS, containsPresetHashtag, buildSongHashtags, buildPlatformQuery, buildPlatformQueries, buildDiscoveryQueries, buildHashtagDiscoveryQueries, normalizeNativeSearchQuery, normalizeMastodonStatuses, scoreCandidateRelevance, rankCandidates, parseBingRss, collectInnertubeVideos, searchYouTubeDataApi, collectTikTokVideosFromObject, collectTikTokVideosFromHtml, parseSearchHtml, classifyLink, parseJinaSearchText, collectTikWMVideos } = require("./amfinder-song-search.cjs");

test("uses a fixed preset hashtag allowlist independent of the song", () => {
  const result = buildSongHashtags("Those Eyes");
  assert.equal(result.compact, "Those Eyes");
  assert.deepEqual(result.tags, PRESET_HASHTAGS);
  assert.equal(result.tags.length, 68);
  assert.ok(result.tags.includes("#alightmotionpreset"));
  assert.ok(result.tags.includes("#editorindonesia"));
  assert.ok(!result.tags.includes("#thoseeyes"));
});

test("splits all preset hashtags into small platform-specific discovery rounds", () => {
  const tiktokGroups = buildHashtagDiscoveryQueries("tiktok");
  const blueskyGroups = buildHashtagDiscoveryQueries("bluesky");
  const mastodonGroups = buildHashtagDiscoveryQueries("mastodon");
  const youtubeGroups = buildHashtagDiscoveryQueries("youtube");
  assert.equal(tiktokGroups.length, 17);
  assert.equal(blueskyGroups.length, 17);
  assert.equal(mastodonGroups.length, 17);
  assert.ok(tiktokGroups.every((query) => [...query.matchAll(/"#([a-z0-9_]+)"/g)].length <= 4));
  assert.ok(blueskyGroups.every((query) => [...query.matchAll(/"#([a-z0-9_]+)"/g)].length <= 4));
  assert.ok(mastodonGroups.every((query) => [...query.matchAll(/"#([a-z0-9_]+)"/g)].length <= 4));
  assert.equal(youtubeGroups.length, 4);
  assert.ok(youtubeGroups.every((query) => [...query.matchAll(/"#([a-z0-9_]+)"/g)].length <= 17));
  const discovered = tiktokGroups.flatMap((query) => [...query.matchAll(/"#([a-z0-9_]+)"/g)].map((match) => "#" + match[1]));
  assert.equal(discovered.length, PRESET_HASHTAGS.length);
  assert.deepEqual(discovered, PRESET_HASHTAGS);
  assert.ok(tiktokGroups.every((query) => query.includes("site:tiktok.com")));
  assert.throws(() => buildHashtagDiscoveryQueries("unknown"), /Platform tidak didukung/);
});

test("normalizes public Mastodon hashtag timeline statuses", () => {
  const statuses = normalizeMastodonStatuses([
    {
      url: "https://mastodon.social/@presetmaker/123456789",
      content: "<p>XML preset for <strong>Alight Motion</strong> #alightmotionpreset</p>",
      account: { acct: "presetmaker" },
    },
    {
      url: "https://example.com/@not-mastodon/123",
      content: "<p>Unrelated</p>",
      account: { acct: "other" },
    },
  ], "alightmotionpreset");
  assert.equal(statuses.length, 1);
  assert.equal(statuses[0].platformId, "mastodon");
  assert.equal(statuses[0].author, "@presetmaker");
  assert.match(statuses[0].description, /XML preset for Alight Motion/);
});

test("normalizes batched hashtag queries for native platform search", () => {
  const query = '(site:tiktok.com) ("#alightmotion" OR "#presetam" OR "#xml")';
  assert.equal(normalizeNativeSearchQuery(query, "tiktok"), "#alightmotion #presetam #xml");
  assert.equal(normalizeNativeSearchQuery(query, "youtube"), "#alightmotion | #presetam | #xml");
});

test("query combines song name and platform scope without restrictive hashtag expansion", () => {
  const query = buildPlatformQuery("Memory Reboot", "tiktok");
  assert.match(query, /site:tiktok\.com/);
  assert.doesNotMatch(query, /#alightmotionpreset/);
  assert.doesNotMatch(query, /#memoryreboot/);
  assert.match(query, /Memory Reboot/);
  assert.throws(() => buildPlatformQuery("x", "unknown"), /Platform tidak didukung/);
});

test("RSS parser only accepts the requested platform", () => {
  const xml = `<rss><channel><item><title>Preset song</title><link>https://www.tiktok.com/@edit/video/123</link><description>#memoryreboot #alightmotionpreset</description></item><item><title>Wrong</title><link>https://evil.test/x</link></item></channel></rss>`;
  assert.equal(parseBingRss(xml, "tiktok").length, 1);
});

test("classifies WhatsApp channels and file hosts", () => {
  assert.equal(classifyLink("https://whatsapp.com/channel/123"), "WhatsApp");
  assert.equal(classifyLink("https://chat.whatsapp.com/abc"), "WhatsApp");
  assert.equal(classifyLink("https://drive.google.com/file/d/123/view"), "File / XML");
});

test("searches partial words while always requiring preset hashtags", () => {
  const queries = buildPlatformQueries("Those Eyes", "tiktok");
  assert.equal(queries.length, 2);
  assert.match(queries[0], /"Those Eyes"/);
  assert.match(queries[1], /"those" OR "eyes"/);
  assert.match(queries[1], /site:tiktok\.com/);
  assert.doesNotMatch(queries[0], /#alightmotionpreset/);
  assert.doesNotMatch(queries[1], /#presetalightmotion/);
  assert.doesNotMatch(queries.join(" "), /#thoseeyes/);
  assert.equal(buildPlatformQueries("those", "youtube").length, 2);
});

test("only accepts results containing one of the preset-specific hashtags", () => {
  assert.equal(containsPresetHashtag("Preset baru #AlightMotionPreset"), true);
  assert.equal(containsPresetHashtag("lagu those eyes #presetam"), true);
  assert.equal(containsPresetHashtag("video edit biasa #fyp #viral"), false);
  assert.equal(containsPresetHashtag("alight motion preset tanpa hashtag"), false);
  assert.equal(containsPresetHashtag("video #amedit bagus"), true);
  assert.equal(containsPresetHashtag("video #amazing bukan hashtag #am"), true);
  assert.equal(containsPresetHashtag("video #amazing bukan preset"), false);
});

test("RSS discovery keeps candidates even before preset verification", () => {
  const xml = `<rss><channel>
    <item><title>Those Eyes #alightmotionpreset</title><link>https://www.tiktok.com/@edit/video/123</link><description>XML preset</description></item>
    <item><title>Those Eyes edit biasa</title><link>https://www.tiktok.com/@edit/video/456</link><description>#fyp #viral</description></item>
  </channel></rss>`;
  const results = parseBingRss(xml, "tiktok");
  assert.equal(results.length, 2);
  assert.ok(results.some((item) => /123$/.test(item.url)));
  assert.ok(results.some((item) => /456$/.test(item.url)));
});


test("official YouTube API adapter stays disabled when no server key is configured", async () => {
  const previous = process.env.YOUTUBE_API_KEY;
  delete process.env.YOUTUBE_API_KEY;
  try {
    assert.deepEqual(await searchYouTubeDataApi("Those Eyes Alight Motion preset"), []);
  } finally {
    if (previous !== undefined) process.env.YOUTUBE_API_KEY = previous;
  }
});

test("parses public YouTube Innertube video search renderers", () => {
  const payload = {
    contents: { twoColumnSearchResultsRenderer: { primaryContents: { sectionListRenderer: { contents: [
      { itemSectionRenderer: { contents: [
        { videoRenderer: {
          videoId: "abcdefghijk",
          title: { runs: [{ text: "Those Eyes - Alight Motion preset" }] },
          ownerText: { runs: [{ text: "Preset Creator" }] },
          thumbnail: { thumbnails: [{ url: "https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg" }] },
        } },
      ] } },
    ] } } } },
  };
  const videos = collectInnertubeVideos(payload, "Those Eyes");
  assert.equal(videos.length, 1);
  assert.equal(videos[0].title, "Those Eyes - Alight Motion preset");
  assert.equal(videos[0].author, "Preset Creator");
  assert.equal(videos[0].url, "https://www.youtube.com/watch?v=abcdefghijk");
  assert.equal(videos[0].platformId, "youtube");
});


test("parses TikTok public search hydration data into video candidates", () => {
  const payload = {
    itemList: { items: [{
      itemStruct: {
        id: "7351234567890123456",
        desc: "Those Eyes #alightmotionpreset",
        author: { uniqueId: "preset.creator" },
        video: { cover: "https://example.test/cover.jpg" },
      },
    }] },
  };
  const videos = collectTikTokVideosFromObject(payload, "Those Eyes");
  assert.equal(videos.length, 1);
  assert.match(videos[0].url, /@preset\.creator\/video\/7351234567890123456$/);
  assert.match(videos[0].description, /#alightmotionpreset/);
});

test("normalizes public TikTok item_list JSON rows and cover URL lists", () => {
  const payload = {
    itemList: [{
      id: "7714968305462742303",
      desc: "My basic Alight Motion presets #alightmotionpreset",
      author: { uniqueId: "deerbrin" },
      video: { cover: { urlList: ["https://example.test/tiktok-cover.jpg"] } },
    }],
  };
  const videos = collectTikTokVideosFromObject(payload, "#alightmotionpreset");
  assert.equal(videos.length, 1);
  assert.equal(videos[0].url, "https://www.tiktok.com/@deerbrin/video/7714968305462742303");
  assert.equal(videos[0].cover, "https://example.test/tiktok-cover.jpg");
});

test("extracts absolute video anchors from logged-out TikTok hashtag pages", () => {
  const html = '<a href="https://www.tiktok.com/@presetmaker/video/7345678901234567890">Preset video</a>';
  const videos = collectTikTokVideosFromHtml(html, "#presetalightmotion");
  assert.equal(videos.length, 1);
  assert.equal(videos[0].url, "https://www.tiktok.com/@presetmaker/video/7345678901234567890");
  assert.equal(videos[0].platformId, "tiktok");
});

test("parses TikTok public search HTML when hydration JSON is present", () => {
  const payload = {
    itemList: { items: [{
      itemStruct: {
        id: "7351234567890123456",
        desc: "Memory Reboot preset",
        author: { uniqueId: "am.creator" },
      },
    }] },
  };
  const html = '<html><script id="SIGI_STATE" type="application/json">' +
    JSON.stringify(payload) + '</script></html>';
  const videos = collectTikTokVideosFromHtml(html, "Memory Reboot");
  assert.equal(videos.length, 1);
  assert.match(videos[0].url, /@am\.creator\/video\/7351234567890123456$/);
});


test("builds platform-aware song plus preset discovery queries", () => {
  const youtube = buildDiscoveryQueries("Memory Reboot", "youtube");
  const tiktok = buildDiscoveryQueries("Memory Reboot", "tiktok");
  assert.ok(youtube.some((query) => /Memory Reboot.*alight motion preset/i.test(query)));
  assert.ok(youtube.some((query) => /AM preset XML/i.test(query)));
  assert.ok(tiktok.some((query) => /Memory Reboot.*preset AM/i.test(query)));
  assert.ok(tiktok.some((query) => /Memory Reboot.*XML preset/i.test(query)));
  assert.ok(youtube.some((query) => /Memory Reboot.*preset lyrics edit/i.test(query)));
  assert.ok(!youtube.some((query) => /#memoryreboot/i.test(query)));
});

test("ranks candidates by song match and preset context instead of platform alone", () => {
  const relevant = { title: "Memory Reboot Alight Motion preset XML", description: "#alightmotionpreset", platformId: "youtube" };
  const irrelevant = { title: "Official Music Video - Memory Reboot", description: "Full song", platformId: "youtube" };
  assert.ok(scoreCandidateRelevance(relevant, "Memory Reboot", "youtube") > scoreCandidateRelevance(irrelevant, "Memory Reboot", "youtube"));
  assert.equal(rankCandidates([irrelevant, relevant], "Memory Reboot", "youtube")[0], relevant);
});


test("registers broad social discovery sources with honest capability levels", () => {
  for (const platform of ["tiktok", "youtube", "instagram", "facebook", "x", "threads", "bluesky", "mastodon", "snapchat", "kwai", "twitch", "vimeo"]) {
    assert.ok(PLATFORM_HOSTS[platform], platform + " must be registered");
    assert.ok(PLATFORM_CAPABILITIES[platform], platform + " must describe its capabilities");
  }
  assert.equal(PLATFORM_CAPABILITIES.bluesky.level, "deep");
  assert.equal(PLATFORM_CAPABILITIES.facebook.level, "partial");
});

test("platform URL allowlist parser accepts the added social platforms", () => {
  for (const [platform, url] of [
    ["bluesky", "https://bsky.app/profile/editor.bsky.social/post/abc123"],
    ["mastodon", "https://mastodon.social/@editor/123"],
    ["snapchat", "https://www.snapchat.com/spotlight/abc"],
    ["kwai", "https://www.kwai.com/@editor/video/123"],
    ["twitch", "https://www.twitch.tv/editor"],
    ["vimeo", "https://vimeo.com/123456"],
  ]) {
    assert.equal(PLATFORM_HOSTS[platform].some((domain) => new URL(url).hostname.endsWith(domain)), true);
  }
});


test("does not register removed platforms", () => {
  for (const platform of ["capcut", "reddit", "telegram", "pinterest", "linkedin"]) {
    assert.equal(PLATFORM_HOSTS[platform], undefined);
    assert.equal(PLATFORM_CAPABILITIES[platform], undefined);
  }
});


test("expands discovery into six phrase and partial-search variants", () => {
  const queries = buildDiscoveryQueries("Merry Christmas", "youtube");
  assert.equal(queries.length, 6);
  assert.ok(queries.some((query) => /Merry Christmas.*Alight Motion tutorial/i.test(query)));
  assert.ok(queries.some((query) => /Merry Christmas preset/i.test(query)));
});

test("parses DuckDuckGo public result links and rejects unrelated domains", () => {
  const html = '<a class="result__a" href="https://www.tiktok.com/@editor/video/1234567890123">TikTok preset result</a>' +
    '<a class="result__a" href="https://example.com/not-a-video">Wrong result</a>';
  const results = parseSearchHtml(html, "tiktok", "duckduckgo");
  assert.equal(results.length, 1);
  assert.equal(results[0].platformId, "tiktok");
  assert.match(results[0].title, /TikTok preset result/);
});

test("parses Google redirect URLs into verified platform links", () => {
  const html = '<a href="/url?q=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3Dabcdefghijk">YouTube preset</a>' +
    '<a href="https://example.com/">Unrelated</a>';
  const results = parseSearchHtml(html, "youtube", "google");
  assert.equal(results.length, 1);
  assert.equal(results[0].url, "https://www.youtube.com/watch?v=abcdefghijk");
});


test("parses search anchors regardless of class and href attribute order", () => {
  const html = '<a href="https://www.tiktok.com/@editor/video/1234567890123" class="result__a">TikTok preset</a>' +
    '<a class="result__a" href="https://www.tiktok.com/@editor/video/2234567890123">Second TikTok result</a>';
  const results = parseSearchHtml(html, "tiktok", "duckduckgo");
  assert.equal(results.length, 2);
  assert.match(results[0].url, /1234567890123/);
});

test("Yahoo-style indexed result links are parsed and unrelated hosts are ignored", () => {
  const html = '<a href="https://www.instagram.com/reel/ABC123/">Instagram preset reel</a>' +
    '<a href="https://example.com/not-a-result">Unrelated</a>';
  const results = parseSearchHtml(html, "instagram", "yahoo");
  assert.equal(results.length, 1);
  assert.equal(results[0].platformId, "instagram");
});





test("parses Jina Reader search links and keeps only the requested platform", () => {
  const text = "# Search results\n[Preset edit on TikTok](https://www.tiktok.com/@editor/video/1234567890123)\n[Wrong site](https://example.com/not-video)";
  const rows = parseJinaSearchText(text, "tiktok", "Google");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].platformId, "tiktok");
  assert.match(rows[0].discoverySource, /Jina Reader/);
});

test("normalizes TikWM search results into TikTok candidates", () => {
  const rows = collectTikWMVideos({ code: 0, data: { videos: [{
    video_id: "7351234567890123456",
    title: "Those Eyes Alight Motion preset",
    share_url: "https://www.tiktok.com/@editor/video/7351234567890123456",
    author: { unique_id: "editor" },
    cover: "https://cdn.example/cover.jpg",
  }] } }, "Those Eyes");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].platformId, "tiktok");
  assert.equal(rows[0].author, "@editor");
  assert.match(rows[0].title, /Alight Motion/);
});

test("parses modern YouTube lockup view model search results", () => {
  const payload = { contents: [{ lockupViewModel: {
    contentType: "LOCKUP_CONTENT_TYPE_VIDEO",
    contentId: "abcdefghijk",
    metadata: { lockupMetadataViewModel: { title: { content: "Memory Reboot preset" } } },
  } }] };
  const rows = collectInnertubeVideos(payload, "Memory Reboot");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].url, "https://www.youtube.com/watch?v=abcdefghijk");
  assert.match(rows[0].title, /Memory Reboot/);
});
