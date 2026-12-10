const assert = require("node:assert/strict");
const { test } = require("node:test");
const { detectPlatform } = require("./amfinder-preset-scraper.cjs");

test("detects supported public social platform URLs", () => {
  const cases = [
    ["https://www.tiktok.com/@creator/video/1234567890123456789", "tiktok"],
    ["https://youtu.be/abcdefghijk", "youtube"],
    ["https://www.instagram.com/reel/ABC123/", "instagram"],
    ["https://www.facebook.com/watch/?v=123", "facebook"],
    ["https://x.com/editor/status/123", "x"],
    ["https://www.threads.net/@editor/post/abc", "threads"],
    ["https://www.capcut.com/t/abc", "capcut"],
    ["https://www.reddit.com/r/alightmotion/comments/abc/post", "reddit"],
    ["https://t.me/public_channel/12", "telegram"],
    ["https://www.pinterest.com/pin/123456/", "pinterest"],
    ["https://bsky.app/profile/editor.bsky.social/post/abc", "bluesky"],
    ["https://mastodon.social/@editor/123", "mastodon"],
    ["https://mastodon.online/@editor/123", "mastodon"],
    ["https://www.linkedin.com/posts/editor_abc", "linkedin"],
    ["https://www.snapchat.com/spotlight/abc", "snapchat"],
    ["https://www.kwai.com/@editor/video/123", "kwai"],
    ["https://www.twitch.tv/editor", "twitch"],
    ["https://vimeo.com/123456", "vimeo"],
    ["https://vimeo.com/123456", "vimeo"],
  ];
  for (const [url, expected] of cases) assert.equal(detectPlatform(url), expected, url);
});

test("keeps unknown domains outside social platform routing", () => {
  assert.equal(detectPlatform("https://example.org/post/123"), "general");
});
