import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
const version=createHash('sha256')
import { mkdirSync, copyFileSync, writeFileSync } from 'node:fs'
mkdirSync('.cf-public',{recursive:true})
for (const file of ['pair-input.js','pair-sound.js','offline.js','jsQR.js','JSQR-LICENSE.txt','index.html','app.js','style.css','qr.js','QR-LICENSE.txt','icon.svg','robots.txt','sitemap.xml','phone-to-computer.html','send-large-videos.html']) {
  version.update(readFileSync(file))
  copyFileSync(file,'.cf-public/'+file)
}
writeFileSync('.cf-public/_headers',`/*
  Content-Security-Policy: default-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'
  Referrer-Policy: no-referrer
  X-Content-Type-Options: nosniff
  Cache-Control: no-cache
`)
writeFileSync('.cf-public/sw.js',readFileSync('sw.js','utf8').replace('airparcel-shell-1','airparcel-shell-'+version.digest('hex').slice(0,16)))
