import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
const routes = new Map([
 ['/', [new URL('./reading-demo.html', import.meta.url), 'text/html; charset=utf-8']],
 ['/reading-demo.html', [new URL('./reading-demo.html', import.meta.url), 'text/html; charset=utf-8']],
 ['/merchant/source.txt', [new URL('./merchant/source.txt', import.meta.url), 'text/plain; charset=utf-8']]
]);
createServer(async(req,res)=>{
 const route=routes.get(req.url);
 if(!route || req.method!=='GET'){res.writeHead(404).end();return;}
 try{const body=await readFile(route[0]);res.writeHead(200,{'Content-Type':route[1],'X-Content-Type-Options':'nosniff'}).end(body);}
 catch{res.writeHead(500).end('Example unavailable.');}
}).listen(8080,'127.0.0.1',()=>console.log('Reading example: http://127.0.0.1:8080'));
