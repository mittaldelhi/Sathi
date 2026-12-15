import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {handleApi} from './backend/api.js';

const authPaths=new Set(['/','/login','/register','/forgot-password']);
const mime={html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',webp:'image/webp',svg:'image/svg+xml'};
http.createServer(async(req,res)=>{
  const p=new URL(req.url,'http://localhost').pathname;
  if(p.startsWith('/api/'))return handleApi(req,res);
  const file=authPaths.has(p)?'index.html':p==='/app'?'workspace.html':p.slice(1);
  if(!/^(workspace\.html|index\.html|style\.css|auth\.css|auth\.js|app\.js|assets\/[a-z0-9.-]+)$/.test(file))return res.writeHead(404).end();
  try{const buf=await readFile(new URL('./public/'+file,import.meta.url));res.setHeader('Content-Type',mime[file.split('.').pop()]);res.end(buf);}
  catch{res.writeHead(404).end();}
}).listen(Number(process.env.PORT||3180),'127.0.0.1',()=>console.log('Saath ready on port '+(process.env.PORT||3180)));
