const assert = require("node:assert/strict");
const { test } = require("node:test");
const { VoratoonClient } = require("./aniwantv.cjs");

function makeFlightHtml(data) {
  const flightRow = `0:${JSON.stringify(data)}`;
  const payload = JSON.stringify([1, flightRow]);
  return `<!doctype html><html><body><script>self.__next_f.push(${payload})</script></body></html>`;
}

test("extracts browse results from Next.js Flight chunks", () => {
  const expected = {
    series: [{ id: "series-1", data: { slug: "sample", title: "Sample" } }],
    seriesMeta: { page: 1, lastPage: 4 },
  };

  const actual = VoratoonClient.extractInitialData(makeFlightHtml(expected));

  assert.deepEqual(actual, expected);
});

test("extracts nested series and chapter payloads", () => {
  const expected = {
    series: [{ id: "series-2", data: { slug: "reader", title: "Reader" } }],
    chapters: [{ data: { index: 12 } }],
    chapter: { id: "chapter-12", data: { images: ["https://cdn.example.test/1.jpg"] } },
  };

  const actual = VoratoonClient.extractInitialData(
    makeFlightHtml({ props: { pageProps: { initialData: expected } } })
  );

  assert.deepEqual(actual, expected);
});

test("supports pages-router hydration payloads", () => {
  const expected = {
    series: [{ id: "series-3", data: { slug: "legacy", title: "Legacy" } }],
    seriesMeta: { page: 1, lastPage: 1 },
  };

  const html = `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
    props: { pageProps: expected },
  })}</script>`;

  assert.deepEqual(VoratoonClient.extractInitialData(html), expected);
});

test("returns null for unrelated HTML", () => {
  assert.equal(
    VoratoonClient.extractInitialData("<html><body>Nothing to parse</body></html>"),
    null
  );
});

test("resolves referenced rows from a raw React Flight response", () => {
  const expected = {
    series: [{ id: "series-rsc", data: { slug: "rsc", title: "RSC result" } }],
    seriesMeta: { page: 1, lastPage: 2 },
  };
  const body = [
    '0:{"props":"$1"}',
    `1:${JSON.stringify(expected)}`,
  ].join("\n");

  assert.deepEqual(VoratoonClient.extractInitialData(body), expected);
});

test("reassembles Flight rows split across multiple push calls", () => {
  const expected = {
    series: [{ id: "series-split", data: { slug: "split", title: "Split chunk" } }],
    seriesMeta: { page: 2, lastPage: 5 },
  };
  const row = `0:${JSON.stringify(expected)}`;
  const splitAt = Math.floor(row.length / 2);
  const first = JSON.stringify([1, row.slice(0, splitAt)]);
  const second = JSON.stringify([1, row.slice(splitAt)]);
  const html = [
    `<script>self.__next_f.push(${first})</script>`,
    `<script>self.__next_f.push(${second})</script>`,
  ].join("");

  assert.deepEqual(VoratoonClient.extractInitialData(html), expected);
});
