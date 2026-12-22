import { GENERAL } from "./data.js";
import { simulate } from "./battle.js";

// A practice battle uses the real combat rules and a fixed seed. It has no
// campaign slot, economy, rewards or report history. Start with charged skills.
export function drill() {
  function company(id,pos,hp,level,morale=0,enemy=false) {
    const g=GENERAL[id];
    return {id,uid:enemy?`${id}@${pos}`:id, pos, name:g.name,art:id,klass:g.klass,role:g.role,
      skill:g.skill,traits:g.traits,lead:g.lead,courage:g.courage,intel:g.intel,
      level,hp,maxHp:hp,morale,gear:{weapon:103,horse:145,book:174}};
  }
  const left=[company("pw_wei_60",4,470,28,100),company("jiaxu",5,340,26,100),
    company("zhaolin",6,410,29,100)];
  const right=[company("hz_pike",1,360,19,0,true),company("hz_wall",2,286,18,0,true),
    company("hz_bow",5,236,17,0,true),company("hn_rider",3,310,19,0,true)];
  const {log,rounds,winner}=simulate(left,right,14);
  return {lord:"典韦",formation:{slots:{}},result:{title:"典韦 VS 关隘守军",replay:true,
    left,right,events:log,rounds,win:winner==="attacker",draw:winner==="draw"}};
}
