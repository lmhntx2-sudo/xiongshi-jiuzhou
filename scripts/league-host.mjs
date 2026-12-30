// Private PC host. Serve only the bundled game and one same-origin JSON endpoint.
import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { readFileSync,mkdirSync } from "node:fs";
import { randomBytes,createHash } from "node:crypto";
import { join,resolve,dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { networkInterfaces } from "node:os";
import { spawn } from "node:child_process";
import { newRealm,transact } from "../js/alliance.js";
const here=fileURLToPath(import.meta.url);
const preview=join(dirname(here),"../preview");
const privateIP=ip=>/^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(ip);
const privateAddresses=()=>Object.values(networkInterfaces()).flat().filter(v=>v.family==="IPv4"&&!v.internal&&privateIP(v.address)).map(v=>v.address);
const marker='<meta id="jiuzhou-host" name="jiuzhou-host" content="private">';
export function hostGame({database,lan=false,game=join(preview,"Xiongshi-Jiuzhou.html"),idleMs=0}){
  const content=Buffer.from(readFileSync(game,"utf8").replace("<head>","<head>"+marker));
  const db=new DatabaseSync(database);
  db.exec("PRAGMA busy_timeout=4000; CREATE TABLE IF NOT EXISTS realm(id INTEGER PRIMARY KEY CHECK(id=1), data TEXT NOT NULL)");
  const load=db.prepare("SELECT data FROM realm WHERE id=1"),put=db.prepare("INSERT OR REPLACE INTO realm VALUES(1,?)");
  function run(token,cmd){
    const identity=createHash("sha256").update(token).digest("hex").slice(0,48);
    db.exec("BEGIN IMMEDIATE");
    try{
      const row=load.get();
      const world=row?JSON.parse(row.data):newRealm(randomBytes(10).toString("hex"));
      const result=transact(world,identity,cmd,Date.now());
      if(result.changed)put.run(JSON.stringify(world));
      db.exec("COMMIT");
      return JSON.stringify(result);
    }catch(err){db.exec("ROLLBACK");throw err;}
  }
  const ips=lan?privateAddresses():[];
  let idle;
  const active=()=>{
    if(!idleMs)return;
    if(idle)idle.refresh();else idle=setTimeout(()=>srv.close(),idleMs).unref();
  };
  const srv=createServer({requestTimeout:10000,headersTimeout:8000},async(req,res)=>{
    const send=(code=400,body="",type="text/plain")=>{
      res.writeHead(code,{"Content-Type":type+"; charset=utf-8","Cache-Control":"no-store",
        "X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","X-Frame-Options":"DENY",
        "Content-Security-Policy":"default-src 'self'; connect-src 'self'; img-src data: blob: 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'"});
      res.end(body);
    };
    try{
      const from=req.socket.remoteAddress?.replace(/^::ffff:/,"");
      if(from!=="127.0.0.1"&&!(lan&&privateIP(from)))return send(403);
      const host=req.headers.host;
      if(!["localhost","127.0.0.1",...ips].some(ip=>host===ip+":"+srv.address().port))return send(403);
      if(req.method==="GET"&&req.url==="/ready")return send(200,"Jiuzhou-private-1");
      if(req.method==="GET"&&req.url==="/"){active();return send(200,content,"text/html");}
      if(req.method==="GET"&&req.url==="/favicon.ico")return send(204);
      if(req.method!=="POST"||req.url!=="/alliance")return send(404);
      if(req.headers.origin!=="http://"+host||req.headers["x-jiuzhou"]!=="1"||
        req.headers["content-type"]!=="application/json")return send(403);
      let size=0;const chunks=[];
      for await(const b of req){
        size+=b.length;if(size>32000)return send(413);
        chunks.push(b);
      }
      const {token,cmd}=JSON.parse(Buffer.concat(chunks).toString());
      if(typeof token!=="string"||!/^[a-f0-9]{48}$/.test(token)||typeof cmd?.kind!=="string")return send();
      const response=run(token,cmd);
      active();return send(200,response,"application/json");
    }catch{return send();}
  });
  srv.on("listening",active);
  srv.on("close",()=>{clearTimeout(idle);db.close();});
  return srv;
}
if(process.argv[1]&&resolve(process.argv[1])===here){
  const lan=process.argv.includes("--lan");
  const dir=join(preview,"World-Data");
  mkdirSync(dir,{recursive:true});
  const srv=hostGame({database:join(dir,"campaign.sqlite"),lan,idleMs:process.argv.includes("--preview")?3600000:0});
  const url="http://127.0.0.1:4197/"+(process.argv.includes("--home")?"":"#league");
  const open=()=>spawn("rundll32.exe",["url.dll,FileProtocolHandler",url],{windowsHide:true,stdio:"ignore"}).unref();
  const localLaunch=process.argv.includes("--open")&&process.platform==="win32";
  srv.on("error",async e=>{
    if(localLaunch&&e.code==="EADDRINUSE"&&!lan){
      try{
        const r=await fetch(new URL("/ready",url),{redirect:"error",signal:AbortSignal.timeout(2000)});
        if(r.ok&&await r.text()==="Jiuzhou-private-1"){open();return;}
      }catch{}
    }
    console.error(e.code==="EADDRINUSE"?"Port 4197 is in use. Check the original game window.":"The local host could not start.");
    process.exitCode=1;
  });
  srv.listen(4197,lan?"0.0.0.0":"127.0.0.1",()=>{
    console.log("Xiongshi Jiuzhou | Private world\n"+url);
    if(lan)for(const ip of privateAddresses())console.log("Trusted LAN only: http://"+ip+":4197/#league");
    console.log("Keep this window open for other players. Ctrl+C stops hosting. The world is saved on this PC.");
    if(localLaunch)open();
  });
}
