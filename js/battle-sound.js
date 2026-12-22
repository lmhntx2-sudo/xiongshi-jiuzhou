// Opt-in, local one-shots. No audio device is requested before a real tap.
// Cues are driven by the same battle clock as the blades and damage numbers.
let audio=null, audible=false, stock=null;
const active=new Set();
function makeBank(ctx) {
  const bank=new Map(), rate=24000, tau=Math.PI*2;
  let rng=1237;
  const noise=()=>((rng=Math.imul(rng,1664525)+1013904223|0) / 2147483648);
  function create(name,duration,sample) {
    let low=0,air=0;
    const b=ctx.createBuffer(1,Math.round(duration*rate),rate), a=b.getChannelData(0);
    for(let j=0;j<a.length;j++){
      const n=noise(), t=j/rate, u=t/duration;
      air=.63*air+.37*n;
      low=.964*low+.036*n;
      const env=Math.min(1,t*560,(duration-t)*65);
      a[j]=Math.max(-1,Math.min(1,env*sample(t,u,n,low*3.7,air)));
    }
    bank.set(name,b);
  }
  const sin=Math.sin, exp=Math.exp;
  const hit=t=>sin(tau*(78*t-.56*exp(-48*t)))*exp(-14*t);
  create("march",.27,(t,p,n,f,a)=>.64*hit(t)+(.32*a+.4*f)*exp(-32*t));
  create("draw",.24,(t,p,n,f,a)=>(.36*f+.49*a+.11*n)*sin(Math.PI*p**1.6)**2);
  create("steel",.53,(t,p,n,f,a)=>hit(t)*.65+n*.68*exp(-66*t)+a*.52*exp(-16*t)+
    (.28*sin(tau*885*t)+.18*sin(tau*1453*t)+.11*sin(tau*3862*t))*exp(-10*t));
  create("banner",.73,(t,p,n,f,a)=>.75*sin(tau*(64*t-.44*exp(-35*t)))*exp(-6*t)+
    (.25*sin(tau*215*t)+.18*sin(tau*487*t)+.12*sin(tau*947*t)+a*.21)*exp(-5*t)+n*.23*exp(-32*t));
  create("fire",.8,(t,p,n,f,a)=>hit(t)*.46+(.77*f+.37*a+.54*n*exp(-26*t))*(1-p)**1.68);
  create("thunder",.67,(t,p,n,f,a)=>((.5+.5*sin(84*t))*n*exp(-12*t)+.97*f+.33*a)*(1-p)**2);
  create("chime",.72,(t,p,n,f,a)=>.37*(sin(2*tau*294*t)+sin(2*tau*440*t)+.55*sin(2*tau*587*t))*exp(-5*t));
  create("warDrum",.66,(t,p,n,f)=>[0,.143,.315].reduce((sum,at,i)=>{
    const k=t-at;
    return k<0?sum:sum+(.69+.1*i)*(hit(k)+.52*sin(tau*(99-i*9)*k)*exp(-12*k)+.22*f*exp(-29*k));
  },0));
  create("strings",.86,(t)=>[392,587,784,988].reduce((sum,hz,i)=>{
    const k=t-.061*i;
    return k<0?sum:sum+.32*(sin(tau*hz*k)+.37*sin(tau*hz*2.011*k))*exp(-7*k);
  },0));
  create("surf",.88,(t,p,n,f,a)=>Math.sin(Math.PI*Math.sqrt(p))**2*(f*.8+a*.28+n*.09));
  create("bow",.33,(t,p,n,f,a)=>.41*sin(tau*(482*t-.95*exp(-69*t)))*exp(-19*t)+
    (.24*n+.5*a)*sin(Math.PI*p)**1.67);
  return bank;
}
function hush() {
  for(const src of active)src.stop();
  active.clear();
}
function cue(key,gain=.23,rate=1){
  if(!audible || !audio || audio.state!=="running" || !stock?.has(key))return;
  const src=audio.createBufferSource(), vol=audio.createGain();
  vol.gain.value=gain;
  src.buffer=stock.get(key);
  src.playbackRate.value=rate;
  src.connect(vol);vol.connect(audio.destination);
  src.onended=()=>{active.delete(src);src.disconnect();vol.disconnect()};
  active.add(src);src.start();
}
function setSound(on) {
  if(!on){audible=false;hush();return false}
  if(typeof window==="undefined")return false;
  const Audio=window.AudioContext || window.webkitAudioContext;
  if(!Audio)return false;
  try{
    if(!audio || audio.state==="closed"){audio=new Audio();stock=makeBank(audio)}
    audible=true;
    if(audio.state==="suspended" || audio.state==="interrupted")audio.resume().then(()=>cue("steel",.1)).catch(()=>{});
    else cue("steel",.1);
    return true;
  }catch{audible=false;return false}
}
function soundOn(){return audible}

export { cue, hush, setSound, soundOn };
