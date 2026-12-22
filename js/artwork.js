import { GENERAL, NODE, STARTERS, portraitSrc } from "./data.js?v=47f978d959d2";
import { stackKind } from "./sceneart.js?v=47f978d959d2";
import { browseOfficers } from "./officers.js?v=47f978d959d2";

// Keep a failed image from being requested on every clock tick. A changed
// selection or a newly mounted screen gets another chance to load the art.
const recovered = new WeakMap();
const iconSource = new Map();
const backupFaces = new Map();

function emblem(image) {
  const key = image.getAttribute("data-crest");
  const terrain = image.classList.contains("city-base");
  const css = image.className || "";
  const token = key && /^\p{Script=Han}$/u.test(key) ? key :
    /troop/.test(css) ? "兵" : /gear-art/.test(css) ? "器" : /hall/.test(css) ? "府" : "◆";
  const glow = image.closest(".foe") ? "#963822" : "#1a4856";
  const motif = terrain
    ? '<path fill="#254343" d="M0 63l26-31 13 16 22-29 39 42v39H0z"/><path fill="#344742" d="M0 82l46-27 21 8 33-15v52H0z"/>'
    : `<path d="M50 2L94 17V62Q84 84 50 98Q16 84 6 62V17Z" fill="${glow}" stroke="#e3be78" stroke-width="3"/>
       <path d="M50 9L88 22V59Q79 80 50 91Q21 80 12 59V22Z" stroke="#d4ac69" fill="none"/>
       <text x="50" y="65" font-size="47" text-anchor="middle" font-family="serif" font-weight="bold" fill="#ffe4ad">${token}</text>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${motif}</svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}
function recover(image) {
  if (image?.tagName !== "IMG") return;
  const url = image.getAttribute("src");
  if (!url || url.startsWith("data:")) return;
  const previous = recovered.get(image);
  const retried = previous?.current === url;
  const retry = !retried && /^assets\/[\w./-]+\.(?:webp|jpg|svg)$/.test(url);
  const miniature = retried && backupFaces.get(previous.original);
  const current = iconSource.get(url) || (retry ? url+"?retry=1" :
    miniature && miniature !== url ? miniature : emblem(image));
  recovered.set(image, {original: retried ? previous.original : url, current});
  image.setAttribute("src", current);
}

export function protectArt(root) {
  root.addEventListener("error", event => recover(event.target), true);
}
export function keepRecoveredArt(image, next) {
  const fixed = recovered.get(image);
  if (!fixed) return false;
  if (next.getAttribute("src") === fixed.original && image.getAttribute("src") === fixed.current &&
      next.className === image.className) return true;
  recovered.delete(image);
  return false;
}

export function quickArt(payload,paintings) {
  if (!payload) return markup=>markup;
  const icons = JSON.parse(payload.textContent);
  const faces = paintings ? JSON.parse(paintings.textContent) : {};
  const cache = new Map();
  function objectUrl(file,base64) {
    if (!cache.has(file)) {
      const bytes = Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
      cache.set(file, URL.createObjectURL(new Blob([bytes],{type:"image/webp"})));
    }
    return cache.get(file);
  }
  return markup => markup.replace(/src="(assets\/[\w./-]+\.webp)"( data-crest=)?/g,(match,file,crest)=>{
    // Only mounted portraits have a crest. Preloads must still request the
    // full file. A local background shows the right face even on a cold page.
    if (crest && Object.hasOwn(faces,file)) {
      const small = objectUrl(file,faces[file]);
      backupFaces.set(file,small);
      return `style="background-image:url('${small}');background-size:cover;background-position:50% 27%" ${match}`;
    }
    if (!Object.hasOwn(icons,file)) return match;
    const src = objectUrl(file,icons[file]);
    iconSource.set(src,file);
    return `src="${src}"${crest || ""}`;
  });
}
const warm = new Map();
function decodeEarly(file,resolveArt) {
  if (warm.has(file)) return;
  const img = new Image();
  img.fetchPriority = "low";
  img.decoding = "async";
  img.onerror = ()=>warm.delete(file);
  img.src = resolveArt(`src="${file}"`).slice(5,-1);
  warm.set(file,img);
  img.decode?.().catch(()=>warm.delete(file));
  // Bound the decoded working set even after browsing all the maps.
  if (warm.size > 44) warm.delete(warm.keys().next().value);
}
export function prepareField(state,id,resolveArt) {
  const node=NODE[id];
  if (!node || !state) return;
  const bg = ["huainan","xiaoshi"].includes(node.faction)?"river":"pass";
  decodeEarly(`assets/art/realm/${bg}.webp`,resolveArt);
  for (const [side,ids] of [Object.values(state.formation.slots),node.enemies.map(e=>e.who)].entries()) {
    const ranks = side?["opponents","retort"]:["guard","advance"];
    for (const unit of new Set(ids)) {
      const general=GENERAL[unit];
      if (!general) continue;
      decodeEarly(portraitSrc(unit),resolveArt);
      for (const rank of ranks) decodeEarly(`assets/art/realm/${rank}-${stackKind(general)}.webp`,resolveArt);
    }
  }
}
export function prepareTitle(resolveArt) {
  // Blob URLs eliminate network trips but still need decoding before first paint.
  for (const glyph of ["city","campaign","drill","shop","world","lion","quest","archive","mail"])
    decodeEarly(`assets/art/realm/insignia-${glyph}.webp`,resolveArt);
  for (const form of ["supply","camp","citadel","gate","tent","tower"])
    decodeEarly(`assets/art/realm/camps-${form}.webp`,resolveArt);
  for (const icon of ["junling","grain","silver","gold","jungong","troops","gift"])
    decodeEarly(`assets/art/ui/icon_${icon}_32.webp`,resolveArt);
  for (const g of [...STARTERS,...browseOfficers({}).cards]) decodeEarly(portraitSrc(g.id),resolveArt);
}
