import { createHash, createHmac, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { appendFile, mkdir } from 'node:fs/promises';
import { hosted, one, run, transaction } from './database.js';

const derive = promisify(scrypt);
export const digest = value => createHash('sha256').update(value).digest('hex');
export const fail = (message, status=400) => { throw Object.assign(Error(message), { status }); };
const emailOf = value => String(value || '').trim().toLowerCase();
const secure = hosted ? '; Secure' : '';
export const cookie = (token, seconds) => 'sid='+token+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+seconds+secure;

export async function issueSession(tx, previous, member) {
  const token = randomBytes(32).toString('hex');
  await run(tx,'DELETE FROM sessions WHERE token=? OR expires<=?',digest(previous),Date.now());
  await run(tx,'INSERT INTO sessions VALUES(?,?,?)',digest(token),member,Date.now()+2592000000);
  return cookie(token,2592000);
}
async function limit(db, key, max, minutes) {
  const now=Date.now(), bucket=digest(key);
  const result=await db.batch([
    {sql:'DELETE FROM limits WHERE expires<=?',args:[now]},
    {sql:'INSERT INTO limits VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET uses=uses+1 RETURNING uses',args:[bucket,now+minutes*60000]}
  ],'write');
  if(result[1].rows[0].uses>max) fail('Too many attempts. Please try again later.',429);
}
function secret() {
  if (process.env.AUTH_CODE_SECRET?.length>=32) return process.env.AUTH_CODE_SECRET;
  if(hosted || process.env.TURSO_DATABASE_URL) fail('Email authentication needs configuration.',503);
  return 'saath-loopback-only-development-secret';
}
const codeDigest=(email, purpose, code)=>createHmac('sha256',secret()).update(JSON.stringify([email,purpose,code])).digest('hex');
async function deliver(email, purpose, code) {
  if(!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) {
    if(hosted || process.env.TURSO_DATABASE_URL) fail('Email delivery is unavailable.',503);
    await mkdir('.local',{recursive:true});
    await appendFile('.local/mail-preview.ndjson',JSON.stringify({email,purpose,code,time:new Date().toISOString()})+'\n');
    return;
  }
  const result=await fetch('https://api.resend.com/emails',{method:'POST',signal:AbortSignal.timeout(8000),
    headers:{Authorization:'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json'},
    body:JSON.stringify({from:process.env.EMAIL_FROM,to:[email],subject:purpose==='register'?'Verify your email for Saath':'Reset your Saath password',text:'Your Saath code is '+code+'. It expires in 10 minutes. If you did not request it, you can ignore this email.'})});
  if(!result.ok) fail('Email delivery is unavailable. Please try again later.',503);
}
export async function account(db,route,b,ip,previous,initial) {
  const email=emailOf(b.email);
  if(!/^\S+@\S+\.\S+$/.test(email)||email.length>254) fail('Enter a valid email address.');
  await limit(db,'ip:'+ip,90,15);
  if(route==='code') {
    const purpose=b.purpose;
    if(!['register','reset'].includes(purpose)) fail('Choose a valid request.');
    await limit(db,'send:'+email,4,15);
    const existing=await one(db,'SELECT id FROM members WHERE email=?',email);
    if((purpose==='register'&&!existing)||(purpose==='reset'&&existing)){
      const code=String(randomInt(100000,1000000)),hash=codeDigest(email,purpose,code);
      await run(db,'INSERT OR REPLACE INTO email_challenges VALUES(?,?,?,?)',email,purpose,hash,Date.now()+600000);
      try { await deliver(email,purpose,code); } catch(err) {
        await run(db,'DELETE FROM email_challenges WHERE digest=?',hash); throw err;
      }
    }
    return {message:'If this email is eligible, a six-digit code is on its way.'};
  }
  const password=b.password;
  if(typeof password!=='string'||password.length<10||password.length>200) fail('Use a password of 10 to 200 characters.');
  await limit(db,'account:'+email+':'+route,12,15);
  if(route==='login'){
    const row=await one(db,'SELECT id,secret FROM members WHERE email=?',email);
    const [salt,expected]=(row?.secret || 'saath-unknown:').split(':');
    const candidate=await derive(password,salt,64);
    if(!expected||!timingSafeEqual(candidate,Buffer.from(expected,'hex')))fail('Email or password is incorrect.',401);
    return transaction(db,async tx=>{
      const current=await one(tx,'SELECT secret FROM members WHERE id=?',row.id);
      if(current?.secret!==row.secret)fail('Please sign in again.',401);
      return {session:await issueSession(tx,previous,row.id)};
    });
  }
  if(!['register','reset'].includes(route)||!/^\d{6}$/.test(b.code))fail('Enter the six-digit email code.');
  const hash=codeDigest(email,route,b.code);
  const age=Number(b.age),name=String(b.name||'').trim();
  if(route==='register'&&(!b.consent||!name||name.length>70||!['Man','Woman','Another gender'].includes(b.gender)||!Number.isInteger(age)||age<(b.gender==='Woman'?18:21)||age>100))fail('Check your name, age, gender and consent.');
  const salt=randomBytes(24).toString('hex'), encoded=salt+':'+(await derive(password,salt,64)).toString('hex');
  return transaction(db,async tx=>{
    const used=await run(tx,'DELETE FROM email_challenges WHERE email=? AND purpose=? AND digest=? AND expires>?',email,route,hash,Date.now());
    if(!used.rowsAffected)fail('This code is incorrect or expired. Request a fresh code.');
    if(route==='reset'){
      const member=await one(tx,'SELECT id FROM members WHERE email=?',email);
      if(!member)fail('Unable to reset this account.');
      await run(tx,'UPDATE members SET secret=? WHERE id=?',encoded,member.id);
      await run(tx,'DELETE FROM sessions WHERE member=?',member.id);
      return {message:'Your password has been updated. Sign in with the new password.'};
    }
    const id=randomBytes(24).toString('hex'),now=new Date().toISOString();
    const state={...initial(false),name,age,gender:b.gender,consentAt:now,emailVerifiedAt:now};
    await run(tx,'INSERT INTO members(id,email,secret,data) VALUES(?,?,?,?)',id,email,encoded,JSON.stringify(state));
    return {session:await issueSession(tx,previous,id)};
  });
}
