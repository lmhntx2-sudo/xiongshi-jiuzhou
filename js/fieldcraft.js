// Tactical sectors read the surviving deployment, never the player's name,
// win streak or account level. Scouts and the live fight share these rules.
const sectors={
  hz3:"scatter", hz7:"breach", hz8:"scatter", hz10:"upper",
  hz13:"breach", hz15:"scatter", hz17:"breach", hz18:"lower", hz19:"upper",
  hn4:"lower", hn7:"breach", hn8:"upper", hn10:"flanks",
  hn13:"scatter", hn15:"flanks", hn17:"upper", hn18:"breach", hn19:"lower"
};
const rules={
  scatter:["连弩封道","分守上、中、下三路，避开贯穿"],
  breach:["中军重垒","中路前后两将合攻，或派器械、策士压中路"],
  upper:["北翼伏击","上路前后夹击，或让骑兵、器械上路突袭"],
  lower:["南翼突骑","下路前后接应，或派步兵、长兵、重盾守下路"],
  flanks:["夜袭中军","中间前排留空，兵分上下两翼"]
};
export function readSector(id,army){
  const type=sectors[id];
  if(!type || !army)return null;
  const alive=army.filter(u=>u.hp>0);
  const lanes=[0,1,2].map(r=>alive.filter(u=>(u.pos-1)%3===r));
  const [up,mid,low]=lanes;
  const vanguard=mid.some(u=>u.pos===2);
  const struck={
    scatter:!!(up.length&&mid.length&&low.length),
    breach:mid.length>=2||mid.some(u=>["mechanic","scheme"].includes(u.klass)),
    upper:up.length>=2||up.some(u=>["cavalry","mechanic"].includes(u.klass)),
    lower:low.length>=2||low.some(u=>["spear","spearman","shield","infantry"].includes(u.klass)),
    flanks:!!(up.length&&low.length&&!vanguard)
  }[type];
  const [name,tip]=rules[type];
  return {type,name,tip,struck,description:(struck?"已破 · ":"警戒 · ")+name+"　"+tip};
}
export function sectorDefense(id,army,foes){
  const field=readSector(id,army);
  if(!field)return foes;
  const hard=Number(id.slice(2))>=13;
  for(const u of foes){
    if(field.struck){
      u.outgoing*=.93;
      u.takenMul*=1.08;
    }else{
      u.outgoing*=hard?1.62:1.4;
      u.takenMul*=hard?.56:.68;
      if(u.role==="tactic"&&u.skill!=="none")u.morale=hard?66:34;
    }
  }
  return foes;
}
