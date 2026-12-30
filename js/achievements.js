import { NODES } from "./data.js?v=97f666ac0abd";

// Earned marks are derived from durable campaign data, including older saves.
// Wearing one changes presentation only. No reward claims or duplicate grants.
export function laurels(s){
  const beaten=NODES.reduce((n,k)=>n+Number(!!s.cleared[k.id]),0);
  const rows=[
    ["scout","平原先锋","首次攻下一关",beaten,1,"campaign"],
    ["master","练兵校尉","完成十次训练指令",s.stats.trains,10,"train"],
    ["county","一方太守","府城达到十级",s.buildings.main,10,"build"],
    ["retinue","广纳贤才","麾下有五名武将",s.generals.length,5,"roster"],
    ["front","关山骁将","攻占五十一关",beaten,51,"campaign"],
    ["craft","兵法大家","研习三种阵法",Object.values(s.forms).filter(Boolean).length,3,"tech"],
    ["awake","虎贲统领","两位武将觉醒",s.generals.filter(g=>g.awake).length,2,"wake"],
    ["party","三军都督","军团远征取得三星",Math.max(0,...Object.values(s.raidRecord||{}).map(r=>r.stars)),3,"raid"],
    ["march","破阵之锋","赢得两场协同战役",Object.values(s.marchRecords||{}).reduce((sum,r)=>sum+r.wins,0),2,"march"],
    ["land","九州雄主","平定六路主线",beaten,NODES.length,"campaign"],
    ["water","横江楼船","演义通关探遍赤壁水路",s.river?.best?.story?.visited?.length||0,12,"river"],
    ["wind","东风破虏","赤壁鏖战取得三星",s.river?.best?.veteran?.stars||0,3,"river"],
    ["united","九州共主","问鼎九州，结盟十二将",s.crown?.marks.length||0,12,"port"],
    ["defender","江陵太守","守住江陵十二阵",s.jiangling?.stars.length||0,12,"port"],
    ["fortress","金城无缺","江陵十二阵共获三十六星",s.jiangling?.stars.reduce((sum,n)=>sum+n,0)||0,36,"port"],
  ];
  return rows.map(([id,title,desc,value,goal,dest])=>({id,title,desc,dest,progress:Math.min(value,goal),goal,earned:value>=goal}));
}
export function displayHonor(s){
  return s?.honor?laurels(s).find(r=>r.earned&&r.id===s.honor)?.title||"":"";
}
export function wearHonor(s,id){
  if(!id){delete s.honor;return {ok:true,text:"已收起称号"};}
  const mark=laurels(s).find(r=>r.id===id);
  if(!mark?.earned)return {ok:false,error:"尚未获得此称号"};
  s.honor=id;
  return {ok:true,text:"称号 · "+mark.title};
}
