import { THEATRE_LIST, fieldHP, maxFieldHP } from "../js/march-maps.js";
import { startMarch, orderTeam } from "../js/march.js";
import { simulateOrders } from "./march-play.mjs";
import { prepareSouth } from "../tests/fixtures/campaign.mjs";
import { commandSample } from "../js/legion.js";
import { commandState, commandChoice } from "../js/command.js";

const runs=Math.max(1,Number(process.argv[2]||30));
const filters=process.argv.slice(3);
const sample=commandSample(prepareSouth());
const metrics=[];
const profiles=["lead","press","counter","shield","drums","idle","direct","scout","ace","green","elite","elitePress","eliteCounter","eliteShield","eliteAce","eliteGreen","eliteDrums"];
for(const map of THEATRE_LIST)for(const style of profiles) {
  if(filters.length&&!filters.includes(style))continue;
  const elite=style.startsWith("elite"), build=elite?style.slice(5).toLowerCase()||"lead":style;
  let won=0,top=0,deaths=0,chests=0,left=0,times=[],blocked=0,battles=0;
  for(let k=0;k<runs;k++) {
    const s=structuredClone(sample);
    s.battleNonce=k*479+1;
    if(build==="green"){
      for(const g of s.generals){g.level=map.recommended-2;g.troops=Math.round(g.level*18+77);}
    }
    const c=commandState(s,"array");
    if(build==="shield"||build==="drums")commandChoice(s,c,"war-template",build==="shield"?"1":"2");
    if(build==="ace")for(const g of s.generals){g.awake=2;g.path="art";}
    const seat=k%map.roots.length;
    const start=startMarch(s,map.id,true,seat,elite);
    if(!start.ok)throw Error(start.error);
    const a=s.operation;
    if(build==="direct"||build==="scout") {
      const goal=map.lanes[seat].at(-1);
      if(build==="scout")orderTeam(a,seat,"supply","rally");
      orderTeam(a,seat,"go",goal);
    }else if(build!=="idle")orderTeam(a,seat,"auto");
    simulateOrders(s,build);
    if(a.status==="won"){won++;times.push(a.time);if(a.stars===3)top++;}
    else if(a.time>=map.limit&&a.teams.some(t=>t.blocked>20))blocked++;
    battles+=a.clashes;chests+=a.chests;
    deaths+=a.teams.reduce((n,t)=>n+t.losses,0);
    left+=a.teams.reduce((n,t)=>n+fieldHP(t),0)/a.teams.reduce((n,t)=>n+maxFieldHP(t),0);
  }
  times.sort((a,b)=>a-b);
  metrics.push({map:map.id,style,win:Math.round(won*100/runs),top:Math.round(top*100/runs),
    p50:times[Math.floor(won*.5)]||"-",p90:times[Math.floor(won*.9)]||"-",clash:+(battles/runs).toFixed(1),defeats:+(deaths/runs).toFixed(1),
    chests:+(chests/runs).toFixed(1),hp:Math.round(100*left/runs),blocked});
}
console.log(Object.keys(metrics[0]).join(" "));
for(const row of metrics)console.log(Object.values(row).join(" "));
console.log(runs*metrics.length+" trials");
