import { it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

// Every dictionary has every text the app asks for, with the same {{parameters}}.
const src = new URL("../src/", import.meta.url);
const load = (lang: string): Record<string, string> => JSON.parse(fs.readFileSync(new URL(`i18n/${lang}.json`, src), "utf8"));
const langs = fs.readdirSync(new URL("i18n/", src)).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));
const base = (key: string) => key.replace(/_(one|few|many|other)$/, "");
const en = load("en");
const keys = new Set(Object.keys(en).map(base));
const params = (text: string) => [...text.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort().join();

for (const lang of langs) {
  it(`${lang}: complete`, () => {
    const dict = load(lang);
    assert.deepEqual([...new Set(Object.keys(dict).map(base))].sort(), [...keys].sort());
    for (const [key, text] of Object.entries(dict)) assert.equal(params(text), params(en[key] ?? en[`${base(key)}_other`]), key);
  });
}

it("every t(\"key\") in the code exists", () => {
  const files = fs.readdirSync(src, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f));
  const missing = files.flatMap((file) =>
    [...fs.readFileSync(path.join(src.pathname.replace(/^\/(\w:)/, "$1"), file), "utf8").matchAll(/\bt\(\s*(?:[^()"`]*\? )?"([\w.]+)"(?: : "([\w.]+)")?/g)]
      .flatMap((m) => [m[1], m[2]])
      .filter((key) => key && !keys.has(key))
      .map((key) => `${file}: ${key}`)
  );
  assert.deepEqual(missing, []);
});
