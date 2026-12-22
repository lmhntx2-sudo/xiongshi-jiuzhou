import { GENERALS, SKILLS, FACTIONS, NODES, NATIONS } from "./data.js";

const all = GENERALS.filter(g => !g.detachment);
const choice = "赵云 吕布 关羽 张飞 曹操 刘备 孙权 诸葛亮 周瑜 张鲁 袁术 王异".split(" ");
const highlight = choice.map(name => all.find(g=>g.name===name)).filter(Boolean);
const groups = [
  ["choice","名将"], ["start","初始"], ["campaign","征战"], ["wei","魏"], ["shu","蜀"], ["wu","吴"], ["all","全卷"]
];
const pageSize = 12;
// Historical courtesy names are searchable even when the player uses Traditional Chinese.
const courtesy = {
  曹操:"孟德", 董卓:"仲颖", 袁术:"公路", 刘表:"景升", 吕布:"奉先", 陈登:"元龙",
  公孙瓒:"伯珪", 张鲁:"公祺", 陶谦:"恭祖", 夏侯惇:"元让", 夏侯渊:"妙才", 曹洪:"子廉",
  曹仁:"子孝", 曹真:"子丹", 荀彧:"文若", 荀攸:"公达", 贾诩:"文和", 华歆:"子鱼",
  程昱:"仲德", 郭嘉:"奉孝", 张辽:"文远", 乐进:"文谦", 于禁:"文则", 张郃:"隽乂",
  徐晃:"公明", 许褚:"仲康", 庞德:"令明", 曹植:"子建", 曹彰:"子文", 陈群:"长文",
  华佗:"元化", 管辂:"公明", 刘备:"玄德", 诸葛亮:"孔明", 关羽:"云长", 张飞:"益德",
  赵云:"子龙", 马超:"孟起", 黄忠:"汉升", 庞统:"士元", 法正:"孝直", 孙乾:"公佑",
  秦宓:"子敕", 马良:"季常", 马谡:"幼常", 魏延:"文长", 王平:"子均", 张嶷:"伯岐",
  蒋琬:"公琰", 费祎:"文伟", 姜维:"伯约", 廖化:"元俭", 邓芝:"伯苗", 孙坚:"文台",
  孙策:"伯符", 孙权:"仲谋", 太史慈:"子义", 张昭:"子布", 诸葛瑾:"子瑜", 步骘:"子山",
  张纮:"子纲", 周瑜:"公瑾", 鲁肃:"子敬", 吕蒙:"子明", 程普:"德谋", 黄盖:"公覆",
  韩当:"义公", 蒋钦:"公弈", 周泰:"幼平", 董袭:"元代", 甘宁:"兴霸", 凌统:"公绩",
  徐盛:"文向", 潘璋:"文珪", 朱然:"义封", 朱桓:"休穆", 陆逊:"伯言", 司马懿:"仲达",
  司马师:"子元", 司马昭:"子上", 王允:"子师", 孔融:"文举", 蔡琰:"文姬",
};
function matchesOfficer(g,term) {
  if (g.name.includes(term)) return true;
  const zi=courtesy[g.name];
  if (!zi) return false;
  const family=g.name.length===3?g.name.slice(0,2):g.name[0];
  return zi===term || "字"+zi===term || family+zi===term;
}

const alternate = {
  趙:"赵", 雲:"云", 呂:"吕", 孫:"孙", 許:"许", 張:"张", 遼:"辽", 異:"异", 獲:"获", 寶:"宝", 榮:"荣",
  華:"华", 賈:"贾", 詡:"诩", 瓚:"瓒", 劉:"刘", 嚴:"严", 綱:"纲", 楊:"杨", 陳:"陈", 韓:"韩", 謙:"谦",
  義:"义", 車:"车", 兒:"儿", 輅:"辂", 龔:"龚", 儀:"仪", 黃:"黄", 馬:"马", 軫:"轸", 肅:"肃", 輔:"辅",
  濟:"济", 雙:"双", 喬:"乔", 廣:"广", 練:"练", 師:"师", 紘:"纮", 費:"费", 禕:"祎", 諸:"诸", 襲:"袭",
  騭:"骘", 鴦:"鸯", 謖:"谡", 鄧:"邓", 樂:"乐", 進:"进", 蔣:"蒋", 龐:"庞", 關:"关", 統:"统", 欽:"钦",
  興:"兴", 魯:"鲁", 當:"当", 蓋:"盖", 韋:"韦", 陸:"陆", 遜:"逊", 堅:"坚", 淵:"渊", 維:"维", 寧:"宁",
  飛:"飞", 備:"备", 權:"权", 衛:"卫", 橋:"桥", 紀:"纪", 靈:"灵", 術:"术", 麹:"麴", 於:"于", 範:"范",
  龍:"龙", 遠:"远", 穎:"颖", 漢:"汉", 臺:"台", 長:"长", 謀:"谋", 讓:"让", 達:"达", 魚:"鱼", 則:"则",
  雋:"隽", 儁:"隽", 祐:"佑", 儉:"俭", 偉:"伟", 約:"约", 績:"绩", 嚮:"向", 舉:"举", 勅:"敕",
};
const fold = s => Array.from(s.trim()).map(c=>alternate[c] || c).join("");
const nation = id => NATIONS.find(n=>n.id===id)?.name || "";
const fronts = new Map(FACTIONS.map(f => [f.id, f.name]));
const encounter = new Map();
const recruit = new Map();
for (const node of NODES) {
  for (const e of node.enemies) if (!encounter.has(e.who)) encounter.set(e.who, node);
  if (node.reward.recruit) recruit.set(node.reward.recruit, node);
}
function limits(d) {
  if (d.starter) return "平原开局 · 可选主将";
  if (d.prestige) return `${nation(d.nation)}国 · 威望达到 ${d.prestige.toLocaleString("zh-CN")} 可招募`;
  const n = recruit.get(d.id) || encounter.get(d.id);
  if (!n) return "在野 · 暂未出仕";
  return `${fronts.get(n.faction)} · ${n.name} ${recruit.has(d.id) ? "首胜可招" : "守军"}`;
}
function category(d) {
  if (d.starter) return "先 锋";
  if (d.nation) return nation(d.nation) + " 国";
  const node = recruit.get(d.id) || encounter.get(d.id);
  return node ? fronts.get(node.faction) : "在 野";
}

export function browseOfficers(album) {
  const term = fold(album.search || "").replace(/\s+/g,"").replace(/^大桥$/, "大乔").replace(/^小桥$/, "小乔");
  let list = highlight;
  if (term) list = all.filter(d => matchesOfficer(d,term));
  else if (album.group === "start") list = all.filter(d => d.starter);
  else if (album.group === "campaign") list = all.filter(d => !d.starter && !d.nation);
  else if (album.group === "all") list = all;
  else if (album.group && album.group !== "choice") list = all.filter(d => d.nation === album.group);
  const pages = Math.max(1, Math.ceil(list.length / pageSize));
  const page = Math.max(0, Math.min(pages - 1, album.page || 0));
  const cards = list.slice(page * pageSize, (page + 1) * pageSize);
  const selected = cards.find(g=>g.id===album.current) || cards[0];
  return {page, pages, cards, selected, count:list.length};
}

export function officerBook(state,view,portrait,esc) {
  const {album} = view;
  const {page,pages,cards,selected:d,count} = browseOfficers(album);
  const army = new Set(state?.generals?.map(g=>g.id));
  const owned = d && army.has(d.id);
  const offer = d && !owned && (state?.offers?.[d.id] ||
    (d.prestige && d.nation===state?.nation && state?.res?.prestige>=d.prestige));
  const actions = !d ? "" : view.mode!=="play" && d.starter
    ? `<button data-act="book-pick" data-arg="${d.id}">选为主将</button>`
    : view.mode==="play" && (owned || offer)
      ? `<button data-act="book-visit" data-arg="${d.id}">${owned?"前往演武":"前往招募"}</button>` : "";
  const card = g=>`<button type="button" class="folio ${g.nation||""}" data-act="book-select" data-crest="${esc(g.name[0])}" data-arg="${g.id}" aria-label="${esc(g.name)}" aria-pressed="${g===d}">
    ${portrait(g.art,"folio-face")}<b>${esc(g.name)}</b>${army.has(g.id)?'<i>阵</i>':""}</button>`;
  return `<div class="board titleboard collection" data-screen="collection">
    <header>
      <button data-act="book-exit">‹ 返回</button>
      <h2>群英谱</h2><span>${all.length} 人</span>
      <label><input type="search" name="officer-search" maxlength="12" aria-label="查找武将" value="${esc(album.search || "")}" placeholder="姓名或表字" autocomplete="off"></label>
    </header>
    <section class="codex-leaf" aria-live="polite">
      ${!d ? '<p class="no-portrait">未找到武将，请试试姓氏。</p>' : `
      <div class="likeness">${portrait(d.art,"painted")}<i>${category(d)}</i>
        <h3>${esc(d.name)}</h3><span>${esc(d.troop)}</span>
        ${courtesy[d.name]?`<em class="courtesy">字 ${courtesy[d.name]}</em>`:""}</div>
      <div class="folio-notes">
        <p class="epithet"><b>${esc(d.skill==="none"?d.troop:SKILLS[d.skill]?.name || "统兵")}</b>${esc(d.skill==="none"? d.brief : SKILLS[d.skill]?.brief || d.brief)}</p>
        <div class="measures" aria-label="基础属性">${[["统",d.lead],["勇",d.courage],["智",d.intel]].map(([name,value])=>`<span>${name} <b>${value}</b><i style="--val:${Math.min(100,value)}%"></i></span>`).join("")}</div>
        <div class="source-line"><span>${esc(limits(d))}</span>${actions}</div>
      </div>`}
    </section>
    <section class="folio-index">
      <nav aria-label="武将分卷">${groups.map(([key,label])=>`<button data-act="book-group" data-arg="${key}" aria-pressed="${!album.search && album.group===key}">${label}</button>`).join("")}</nav>
      <div class="folio-grid">${cards.map(card).join("")}</div>
      <footer>
        <button data-act="book-page" data-arg="-1" ${page ? "" : "disabled"}>‹ 上一页</button>
        <span>${count} 人　${page+1} / ${pages}</span>
        <button data-act="book-page" data-arg="1" ${page+1<pages ? "" : "disabled"}>下一页 ›</button>
      </footer>
    </section>
  </div>`;
}
