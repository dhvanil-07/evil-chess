// Higher = weaker. 220 matched my average error when measured
const LOOSENESS=150;
// Based on the rules as choose() in my_chess_bot.py
const TYPE={p:1,n:2,b:3,r:4,q:5,k:6}, VAL=[0,1,3,3,5,9,0];
const idx=s=>[s.charCodeAt(0)-97, +s[1]-1];
function attackers(game,color,sq){
  const [f,r]=idx(sq); let n=0;
  const at=(x,y)=>x<0||x>7||y<0||y>7?undefined:game.get('abcdefgh'[x]+(y+1));
  const is=(p,types)=>p&&p.color===color&&types.includes(p.type);
  const d=color==='w'?-1:1;
  for(const x of[-1,1]) if(is(at(f+x,r+d),'p'))n++;
  for(const[x,y]of[[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]]) if(is(at(f+x,r+y),'n'))n++;
  for(const[x,y]of[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
    if(is(at(f+x,r+y),'k'))n++;
    let i=1,p; while((p=at(f+x*i,r+y*i))===null)i++;
    if(is(p,x&&y?'bq':'rq'))n++;
  }
  return n;
}
function features(game,m){
  const me=game.turn(), them=me==='w'?'b':'w';
  const [ff,fr]=idx(m.from),[tf,tr]=idx(m.to);
  const rf=me==='w'?fr:7-fr, rt=me==='w'?tr:7-tr;
  const piece=TYPE[m.piece], victim=m.flags.includes('c')?TYPE[m.captured]:0;
  const count=game.fen().split(' ')[0].replace(/[^a-z]/gi,'').length;
  const att=[attackers(game,them,m.from)>0, attackers(game,them,m.to)>0, attackers(game,me,m.to)];
  const num=+game.fen().split(' ')[5];
  game.move(m); const check=game.in_check(); game.undo();
  return [piece,victim,VAL[victim]-VAL[piece],+check,+/[kq]/.test(m.flags),m.promotion?TYPE[m.promotion]:0,
    rf,rt,rt-rf,ff,tf,Math.abs(tf-3.5)+Math.abs(rt-3.5),+att[0],+att[1],att[2],count,num];
}
function logit(bot,x){
  let s=bot.base;
  for(const t of bot.trees){let n=t[0];while(n.length>1)n=t[x[n[0]]<=n[1]?n[2]:n[3]];s+=n[0];}
  const L=Math.log((1-1e-6)/1e-6);
  return Math.max(-L,Math.min(L,s));
}
function epd(game){
  const p=game.fen().split(' ').slice(0,4);
  if(!game.moves({verbose:true}).some(m=>m.flags.includes('e')))p[3]='-';
  return p.join(' ');
}
// cands: {uci: centipawns given up}
function pick(bot,game,cands){
  const legal={}; for(const m of game.moves({verbose:true})) legal[m.from+m.to+(m.promotion||'')]=m;
  const seen=bot.book[epd(game)]||{};
  const usable=Object.entries(seen).filter(([u])=>u in cands);
  if(usable.length){
    let r=Math.random()*usable.reduce((a,[,w])=>a+w,0);
    for(const[u,w]of usable) if((r-=w)<=0) return {move:legal[u],source:'from my games'};
    return {move:legal[usable[0][0]],source:'from my games'};
  }
  // Choose at random, so it can go wrong about as often as I do
  const us=Object.keys(cands),w=us.map(u=>Math.exp(logit(bot,features(game,legal[u]))-cands[u]/LOOSENESS));
  let r=Math.random()*w.reduce((a,x)=>a+x,0),i=0;
  while(i<us.length-1&&(r-=w[i])>0)i++;
  return {move:legal[us[i]],source:'predicted'};
}
if(typeof module!=='undefined')module.exports={features,logit,epd,pick};
