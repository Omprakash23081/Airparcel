import {createHash} from 'node:crypto'
import {readFileSync, mkdirSync, copyFileSync, writeFileSync} from 'node:fs'

const site='.cf-public/site'
for(const dir of ['hub','airparcel','resume-builder','notes']) mkdirSync(site+'/'+dir,{recursive:true})
copyFileSync('hub/index.html',site+'/index.html')
for(const file of ['hub/apps.json','hub/app.js','hub/style.css','hub/icon.svg',
  'notes/index.html','notes/app.js','notes/style.css',
  'resume-builder/index.html','resume-builder/app.js','resume-builder/style.css','resume-builder/icon.svg',
  'robots.txt','sitemap.xml','legacy-sw.js']){
  copyFileSync(file,site+'/'+(file==='legacy-sw.js'?'sw.js':file))
}
for(const file of ['JSQR-LICENSE.txt','QR-LICENSE.txt']){
  copyFileSync('third-party/'+file,site+'/'+file)
}

const version=createHash('sha256')
for(const file of ['devices.js','manifest.webmanifest','airparcel-192.png','airparcel-512.png','pair-input.js','pair-sound.js','offline.js','jsQR.js','index.html','app.js','style.css','qr.js','icon.svg','phone-to-computer.html','send-large-videos.html']){
  const bytes=readFileSync(file)
  version.update(bytes)
  writeFileSync(site+'/airparcel/'+file,bytes)
}
const sw=readFileSync('sw.js','utf8')
const hash=version.update(sw).digest('hex').slice(0,16)
writeFileSync(site+'/airparcel/sw.js',sw.replace(/airparcel-shell-\d+/,'airparcel-shell-'+hash))
writeFileSync(site+'/_redirects',`/phone-to-computer /airparcel/phone-to-computer 301
/send-large-videos /airparcel/send-large-videos 301
`)
writeFileSync(site+'/_headers',`/*
  Content-Security-Policy: default-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'
  Referrer-Policy: no-referrer
  X-Content-Type-Options: nosniff
  Cache-Control: no-cache
`)
