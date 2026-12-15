import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { createServer } from 'node:http';

test('email verification, durable login, password recovery and revocation',async t=>{
  const cwd=process.cwd(), temp=await mkdtemp(join(tmpdir(),'saath-auth-'));
  process.chdir(temp);
  for(const key of ['VERCEL','TURSO_DATABASE_URL','TURSO_AUTH_TOKEN','RESEND_API_KEY','EMAIL_FROM']) delete process.env[key];
  process.env.NODE_ENV='test'; process.env.SAATH_DB=':memory:';
  const {handleApi}=await import('../backend/api.js');
  const {database}=await import('../backend/database.js');
  const server=createServer(handleApi);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(async()=>{await new Promise(resolve=>server.close(resolve));(await database()).close();process.chdir(cwd);await rm(temp,{recursive:true,force:true});});
  const base='http://127.0.0.1:'+server.address().port+'/api/';
  let cookie='';
  async function request(route,body,session=cookie){
    const r=await fetch(base+route,{method:body?'POST':'GET',headers:{cookie:session,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
    if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];
    return {status:r.status,data:await r.json()};
  }
  const email='member@example.invalid',password='winter-test-password';
  async function readCode(){return JSON.parse((await readFile(join(temp,'.local/mail-preview.ndjson'),'utf8')).trim().split('\n').at(-1)).code;}
  assert.equal((await request('state')).status,401);
  assert.equal((await request('code',{purpose:'register',email})).status,200);
  let code=await readCode();
  const details={email,password,age:29,name:'Test Member',gender:'Woman',consent:true};
  assert.equal((await request('register',{...details,code:'000000'})).status,400);
  assert.equal((await request('register',{...details,code})).status,200);
  assert.ok((await request('state')).data.state.emailVerifiedAt);
  assert.equal((await request('register',{...details,code})).status,400);
  const oldCookie=cookie;
  assert.equal((await request('logout',{})).status,200);
  assert.equal((await request('state',undefined,oldCookie)).status,401);
  assert.equal((await request('login',{email,password})).status,200);
  const beforeReset=cookie, db=await database();
  await request('code',{email,purpose:'reset'});code=await readCode();
  await db.execute('UPDATE email_challenges SET expires=0');
  assert.equal((await request('reset',{email,password:'new-test-password',code})).status,400);
  await request('code',{email,purpose:'reset'});code=await readCode();
  assert.equal((await request('reset',{email,password:'new-test-password',code})).status,200);
  assert.equal((await request('state',undefined,beforeReset)).status,401);
  assert.equal((await request('login',{email,password})).status,401);
  assert.equal((await request('login',{email,password:'new-test-password'})).status,200);
  assert.equal((await request('profile',{bio:'My saved profile'})).status,200);
  assert.equal((await request('state')).data.state.bio,'My saved profile');
  assert.equal((await request('code',{email,purpose:'reset'})).status,200);
  assert.equal((await request('code',{email,purpose:'reset'})).status,429);
});
