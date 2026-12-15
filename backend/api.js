import {randomBytes} from 'node:crypto';
import {database,hosted,one,run,transaction} from './database.js';
import {account,cookie,digest,fail,issueSession} from './auth.js';
const profiles=[
 ['Ananya Rao',27,'Bengaluru','Product Designer','Kannada','5′ 5″','Designing by day, exploring bookshops and hiking trails on weekends.'],
 ['Ishita Sharma',28,'Jaipur','Architect','Hindi','5′ 6″',' happiest sketching old buildings, cooking for family and planning the next train journey.'],
 ['Meera Iyer',26,'Mumbai','Marketing Manager','Tamil','5′ 4″','I love live music, early morning walks and conversations that wander.'],
 ['Arjun Menon',31,'Bengaluru','Software Engineer','Malayalam','5′ 11″','Weekend cyclist and enthusiastic home cook.'],
 ['Tara Shah',29,'Mumbai','Teacher','Gujarati','5′ 5″','A teacher with a love of theatre and slow Sunday breakfasts.'],
 ['Kabir Sethi',30,'Jaipur','Photographer','Hindi','5′ 10″','I enjoy discovering new neighbourhoods with a camera in hand.']
].map(([name,age,city,job,language,height,bio],i)=>({id:i+1,name,age,city,job,language,height,bio:bio.trim(),gender:[3,5].includes(i)?'Man':'Woman',verified:[0,1,2,4].includes(i)}));

const initial=(demo=true)=>({demo,name:demo?'Aarav Mehta':'',city:'Bengaluru',gender:'Man',age:28,looking:'Everyone',job:'',bio:'',shortlist:[],interests:{},received:demo?{5:'pending'}:{},blocked:[],reports:[],plan:'Free',expiry:0,messages:{},contacts:[],daily:{day:'',count:0}});
const plans={Silver:[999,90,20],Gold:[1799,180,50],Platinum:[2999,365,120]};
async function directory(tx,user,state) {
 if(state.demo) return profiles;
 const own=(await one(tx,'SELECT rowid AS n FROM members WHERE id=?',user)).n+100;
 return (await run(tx,'SELECT rowid AS n,data FROM members WHERE email IS NOT NULL AND id<>?',user)).rows.flatMap(row=>{
  const m=JSON.parse(row.data);
  if(!state.listed||!m.listed||m.blocked.includes(own)||state.blocked.includes(row.n+100))return [];
  return [{id:row.n+100,name:m.name,age:m.age,city:m.city,gender:m.gender,job:m.job||'Profession private',language:m.language||'Language private',height:'—',bio:m.bio,verified:false}];
 });
}

async function memberRequest(tx,route,b,user,post){
 const member=await one(tx,'SELECT data FROM members WHERE id=?',user);
 if(!member)fail('Please sign in.',401);
 const state=JSON.parse(member.data);
 if(state.expiry&&state.expiry<Date.now())state.plan='Free';
 if(route==='profile'&&post){
   if(typeof b.listed==='boolean')state.listed=b.listed;
   for(const key of ['name','city','job','bio','looking'])if(typeof b[key]==='string')state[key]=b[key].trim().slice(0,key==='bio'?500:70);
   if(!state.name)fail('Enter a display name.');
 } else if(route==='preview-plan'&&post){
   if(hosted)fail('Paid plans are not available yet.',403);
   if(!Object.hasOwn(plans,b.plan))fail('Unknown plan');
   state.plan=b.plan;state.expiry=Date.now()+plans[b.plan][1]*86400000;
 } else if(route==='action'&&post){
   const n=Number(b.id),a=b.action;
   if(!(await directory(tx,user,state)).some(x=>x.id===n)||state.blocked.includes(n))fail('Profile unavailable');
if(a==='save')state.shortlist=state.shortlist.includes(n)?state.shortlist.filter(x=>x!==n):[...state.shortlist,n];
 else if(a==='interest'){if(state.interests[n]||['accepted','declined'].includes(state.received[n]))fail('Interest already recorded');const day=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});if(state.daily.day!==day)state.daily={day,count:0};if(state.plan==='Free'&&state.daily.count>=5)fail('Your five daily interests have been used.');state.daily.count++;state.interests[n]='sent';if(state.received[n]==='pending')state.received[n]='accepted'}
 else if(['accept','decline'].includes(a)){if(state.received[n]!=='pending')fail('No pending interest');state.received[n]=a==='accept'?'accepted':'declined'}
 else if(a==='withdraw'){delete state.interests[n]}
 else if(a==='block'){state.blocked.push(n);state.shortlist=state.shortlist.filter(x=>x!==n);delete state.received[n];delete state.interests[n]}
 else if(a==='report'){if(!String(b.reason||'').trim())fail('Choose a reason');state.reports.push({id:n,reason:String(b.reason).slice(0,300),at:Date.now()})}
 else if(a==='message'||a==='contact'){if(state.received[n]!=='accepted'||state.plan==='Free')fail('Requires a mutual connection and an active plan',403);
 if(a==='message'){const msg=String(b.message||'').trim().slice(0,1000);if(!msg)fail('Write a message');(state.messages[n]??=[]).push(msg)}
 else if(!state.contacts.includes(n)){if(state.contacts.length>=plans[state.plan][2])fail('Contact allowance used');state.contacts.push(n)}}
 else fail('Unknown action');
 if(!state.demo){
 const own=(await one(tx,'SELECT rowid AS n FROM members WHERE id=?',user)).n+100;
 const other=await one(tx,'SELECT id,data FROM members WHERE rowid=?',n-100);
 const peer=JSON.parse(other.data);
 if(a==='interest')peer.received[own]='pending';
 if(a==='interest'&&state.received[n]==='accepted'||a==='accept'){peer.received[own]='accepted';peer.interests[own]='accepted'}
 if(a==='decline')peer.interests[own]='declined';
 if(a==='withdraw'&&peer.received[own]==='pending')delete peer.received[own];
 if(a==='message')(peer.messages[own]??=[]).push(state.name+' · '+state.messages[n].at(-1));
 if(a==='block'){delete peer.received[own];delete peer.interests[own];peer.shortlist=peer.shortlist.filter(x=>x!==own)}

   await run(tx,'UPDATE members SET data=? WHERE id=?',JSON.stringify(peer),other.id);
   }
 }else if(route!=='state'||post)fail('Unknown route',404);
 if(post)await run(tx,'UPDATE members SET data=? WHERE id=?',JSON.stringify(state),user);
 return {state,profiles:(await directory(tx,user,state)).filter(x=>!state.blocked.includes(x.id)),plans,preview:!hosted};
}
async function readBody(req) {
  if (!String(req.headers['content-type'] || '').startsWith('application/json')) fail('Send JSON.',415);
  let raw = req.body;
  if (raw === undefined) {
    const chunks=[]; let size=0;
    for await (const chunk of req) {
      size+=chunk.length;
      if(size>8000)fail('Request too large',413);
      chunks.push(chunk);
    }
    raw=Buffer.concat(chunks).toString();
  }
  if (Buffer.byteLength(typeof raw==='string'?raw:JSON.stringify(raw))>8000)fail('Request too large',413);
  try {
    const body=typeof raw==='string'?JSON.parse(raw):raw;
    if(body && typeof body==='object' && !Array.isArray(body))return body;
  } catch {}
  fail('Invalid JSON request.');
}

export async function handleApi(req,res) {
  res.setHeader('Content-Type','application/json');
  res.setHeader('Cache-Control','private, no-store');
  try {
    const route=new URL(req.url,'http://localhost').pathname.split('/').pop();
    const post=req.method==='POST';
    if(req.method!==(route==='state'?'GET':'POST'))fail('Unsupported method',405);
    if(post && req.headers.origin && new URL(req.headers.origin).host!==req.headers.host)fail('Invalid origin',403);
    const b=post?await readBody(req):{};
    const token=(req.headers.cookie||'').match(/(?:^|; )sid=([a-f0-9]{48,64})(?:;|$)/)?.[1]||'';
    const db=await database();
    let payload;
    if(['code','register','reset','login'].includes(route)){
      const ip=hosted?String(req.headers['x-vercel-forwarded-for']||req.headers['x-forwarded-for']||'unknown').split(',')[0]:req.socket?.remoteAddress||'local';
      payload=await account(db,route,b,ip,token,initial);
      if(payload.session){res.setHeader('Set-Cookie',payload.session);payload={ok:true};}
    }else if(route==='demo'){
      if(hosted)fail('Demo mode is available locally.',403);
      const session=await transaction(db,async tx=>{
        const id=randomBytes(24).toString('hex');
        await run(tx,'INSERT INTO members(id,data) VALUES(?,?)',id,JSON.stringify(initial()));
        return issueSession(tx,token,id);
      });
      res.setHeader('Set-Cookie',session);payload={ok:true};
    }else if(route==='logout'){
      await run(db,'DELETE FROM sessions WHERE token=?',digest(token));
      res.setHeader('Set-Cookie',cookie('',0));payload={ok:true};
    }else{
      payload=await transaction(db,async tx=>{
        const session=await one(tx,'SELECT member FROM sessions WHERE token=? AND expires>?',digest(token),Date.now());
        if(!session)fail('Please sign in.',401);
        return memberRequest(tx,route,b,session.member,post);
      },post?'write':'read');
    }
    res.end(JSON.stringify(payload));
  }catch(err){
    res.statusCode=err.status||503;
    res.end(JSON.stringify({error:err.status?err.message:'The service is temporarily unavailable. Please try again.'}));
  }
}
