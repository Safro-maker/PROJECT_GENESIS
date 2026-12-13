// Optional loopback server. Keep source control, saves and test outputs private.
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const root = path.join(__dirname, '..')
const types = { '.html':'text/html', '.css':'text/css', '.js':'text/javascript', '.png':'image/png', '.svg':'image/svg+xml' }
const port = Number(process.env.PORT || 4173)
http.createServer((req, res) => {
  let file = req.url.split('?')[0]
  if (file === '/') file = '/index.html'
  const type = types[path.extname(file)]
  if (!type || !/^\/(index\.html|(?:assets|src)\/[\w.-]+)$/.test(file)) return res.writeHead(404).end()
  fs.readFile(path.join(root, file), (err, body) => {
    if (err) return res.writeHead(404).end()
    res.writeHead(200, {'Content-Type': type + '; charset=utf-8', 'Cache-Control':'no-cache'}).end(body)
  })
}).listen(port,'127.0.0.1',()=>console.log('PROJECT GENESIS   http://127.0.0.1:'+port))
