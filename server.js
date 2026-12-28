// A loopback-only development server. Never serve the repository or user files.
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'

const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css',
  '.svg':'image/svg+xml','.webp':'image/webp','.csv':'text/csv','.ttf':'font/ttf','.txt':'text/plain'}
const port = Number(process.env.PORT || 4173)
createServer(async (req,res)=>{
  const url = new URL(req.url,'http://localhost')
  const path = url.pathname === '/' ? '/index.html' : url.pathname
  const type = types[extname(path)]
  try {
    if (!type || !/^\/[a-zA-Z0-9_-]+\.[a-z]+$/.test(path)) throw Error()
    const contents = await readFile(new URL('./dist'+path,import.meta.url))
    res.writeHead(200,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store'})
    res.end(contents)
  } catch {
    res.writeHead(404).end()
  }
}).listen(port,'127.0.0.1',()=>console.log('PityPal on http://127.0.0.1:'+port))
