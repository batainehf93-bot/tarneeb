const http=require('http'),fs=require('fs'),path=require('path');
const data=new Map(),subs=new Map();
const view=k=>k.endsWith('/seats')?[1,2,3].filter(i=>data.has(k+'/'+i)).map(i=>[String(i),data.get(k+'/'+i).v]):data.get(k)?.v??null;
const notify=k=>subs.get(k)?.forEach(r=>r.write(`data: ${JSON.stringify(view(k))}\n\n`));
http.createServer((req,res)=>{
  const url=req.url.split('?')[0];
  if(url==='/'){res.setHeader('content-type','text/html; charset=utf-8');return fs.createReadStream(path.join(__dirname,'index.html')).pipe(res)}
  const m=url.match(/^\/(s|d)\/(rooms\/[A-Z0-9]{4}(\/seats(\/[123])?)?)$/);
  if(!m){res.statusCode=404;return res.end()}
  const k=m[2];
  if(m[1]==='s'){
    res.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-cache'});
    if(!subs.has(k))subs.set(k,new Set());
    subs.get(k).add(res);res.write(`data: ${JSON.stringify(view(k))}\n\n`);
    const ping=setInterval(()=>res.write(':\n\n'),25000);
    return req.on('close',()=>{clearInterval(ping);subs.get(k).delete(res)});
  }
  let body='';
  req.on('data',c=>{body+=c;if(body.length>30000)req.destroy()});
  req.on('end',()=>{
    try{
      const owner=req.headers['x-pid'],old=data.get(k);
      if(req.method!=='POST'||!owner||(old&&old.owner!==owner)||(!old&&data.size>5000))throw 0;
      data.set(k,{owner,v:JSON.parse(body),at:Date.now()});
      notify(k);if(m[4])notify(k.slice(0,-2));res.end('ok');
    }catch(e){res.statusCode=403;res.end()}
  });
}).listen(process.env.PORT||3000,()=>console.log('http://localhost:'+(process.env.PORT||3000)));
setInterval(()=>data.forEach((x,k)=>{if(Date.now()-x.at>6*3600e3)data.delete(k)}),600e3);
