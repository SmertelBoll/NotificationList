// Copies the texts of notifications from the dictionaries to the server, which sends them (npm run push:texts).
import fs from "node:fs";

const from = new URL("../src/i18n/", import.meta.url);
export const pushTexts = () =>
  Object.fromEntries(
    fs
      .readdirSync(from)
      .filter((file) => file.endsWith(".json"))
      .sort()
      .map((file) => [
        file.slice(0, -5),
        Object.fromEntries(
          Object.entries(JSON.parse(fs.readFileSync(new URL(file, from), "utf8"))).filter(([key]) => /^(notify\.|birthdays\.turns|settings\.testBody)/.test(key))
        ),
      ])
  );
export const target = new URL("../../backend/i18n/push.json", import.meta.url);

if (process.argv.includes("--write")) fs.writeFileSync(target, `${JSON.stringify(pushTexts(), null, 2)}\n`);
