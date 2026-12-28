import { mkdirSync, copyFileSync, writeFileSync } from 'node:fs'
mkdirSync('.cf-public',{recursive:true})
for (const file of ['index.html','app.js','style.css','qr.js','QR-LICENSE.txt','icon.svg','robots.txt','sitemap.xml','phone-to-computer.html','send-large-videos.html']) {
  copyFileSync(file,'.cf-public/'+file)
}
writeFileSync('.cf-public/_headers',`/*
  Content-Security-Policy: default-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'
  Referrer-Policy: no-referrer
  X-Content-Type-Options: nosniff
  Cache-Control: no-cache
`)
