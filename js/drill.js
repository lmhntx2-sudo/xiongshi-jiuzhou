import { GENERAL, NODE } from "./data.js?v=97f666ac0abd";
import { defendersFor } from "./state.js?v=97f666ac0abd";
import { signature } from "./signatures.js?v=97f666ac0abd";
import { simulate } from "./battle.js?v=97f666ac0abd";

// A practice battle uses the real combat rules and a fixed seed. It has no
// campaign slot, economy, rewards or report history. Start with charged skills.
function company(id,pos,hp,level,morale=0,enemy=false) {
    const g=GENERAL[id];
    return {id,uid:enemy?`${id}@${pos}`:id, pos, name:g.name,art:id,klass:g.klass,role:g.role,
      skill:g.skill,traits:g.traits,lead:g.lead,courage:g.courage,intel:g.intel,
      level,hp,maxHp:hp,morale,gear:{weapon:103,horse:145,book:174}};
}

export function drill() {
  const left=[company("pw_wei_60",4,470,28,100),company("jiaxu",5,340,26,100),
    company("zhaolin",6,410,29,100)];
  const right=[company("hz_pike",1,360,19,0,true),company("hz_wall",2,286,18,0,true),
    company("hz_bow",5,236,17,0,true),company("hn_rider",3,310,19,0,true)];
  const {log,rounds,winner}=simulate(left,right,14);
  return {lord:"典韦",formation:{slots:{}},result:{title:"典韦 VS 关隘守军",replay:true,
    left,right,events:log,rounds,win:winner==="attacker",draw:winner==="draw"}};
}

// A real three-company encounter, independent from the selected campaign slot.
// Choose a fresh column and injuries here so healers, drains and row skills
// can be seen immediately. No rewards or fake hits are added to the log.
export function tryOfficer(id,stageId="") {
  const card=signature(id);
  if (!card) return null;
  const g=GENERAL[id], node=Object.hasOwn(NODE,stageId) ? NODE[stageId] : null;
  const level=node ? Math.max(20,node.level || 1) : 28;
  const leader=company(id,node?1:4,532,level,card.basic||card.help&&g.skill!=="miji"?0:100);
  const guard=company("hz_pike",5,415,level-2,g.skill==="zhanggu"?52:0);
  const bow=company("hn_bow",6,348,level-3,g.skill==="zhanggu"?68:0);
  if(g.role==="medic") guard.hp-=194;
  const left=[leader,guard,bow];
  const right=node?defendersFor(node):[
    company("hz_pike",1,424,19,52,true),company("hn_bow",4,231,17,27,true),
    company("hz_wall",2,242,18,0,true),company("hn_rider",3,266,19,62,true),
  ];
  const {log,rounds,winner}=simulate(left,right,14);
  return {lord:g.name,champion:id,stageId:node?.id||"",formation:{slots:{}},
    result:{title:g.name+" VS "+(node?.name||"关隘守军"),replay:true,stage:node?.faction,
      left,right,events:log,rounds,win:winner==="attacker",draw:winner==="draw"}};
}
