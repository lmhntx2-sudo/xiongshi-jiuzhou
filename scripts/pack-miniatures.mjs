// Optional authoring step after changing a full-size painting. Normal builds
// use the committed WebP thumbnail cache and only need Node.
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
const sharp = createRequire(import.meta.url)("sharp");
const base = new URL("../assets/art/", import.meta.url);
const names = readdirSync(new URL("officers/",base)).filter(n => n.endsWith(".webp")).sort();
const index = {};
for (const file of names) {
  const original = readFileSync(new URL("officers/" + file, base));
  const source = createHash("sha256").update(original).digest("hex");
  const encoded = await sharp(original).resize(60,60).webp({quality:50, effort:5}).toBuffer();
  index[file] = {source, webp:encoded.toString("base64")};
}
const content = JSON.stringify(index,null,1) + "\n";
console.log(names.length, "officer miniatures,", content.length, "bytes including checksums");
writeFileSync(new URL("officer-miniatures.json",base),content);
