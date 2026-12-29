const $=id=>document.getElementById(id)
const themeQuery=matchMedia('(prefers-color-scheme:dark)')
const getSavedTheme=()=>{try{return localStorage.getItem('airparcel-theme')}catch{return null}}
const saveTheme=t=>{try{localStorage.setItem('airparcel-theme',t)}catch{}}

function applyTheme(theme){
  const dark=theme?theme==='dark':true
  document.documentElement.dataset.theme=dark?'dark':'light'
  const btn=$('themeToggle')
  if(btn){
    btn.setAttribute('aria-pressed',dark)
    btn.setAttribute('aria-label',dark?'Switch to light mode':'Switch to night mode')
    btn.title=dark?'Light mode':'Night mode'
  }
  const meta=document.querySelector('meta[name="theme-color"]')
  if(meta)meta.content=dark?'#070b14':'#2563eb'
}

applyTheme(getSavedTheme())
themeQuery.addEventListener('change',()=>{if(!getSavedTheme())applyTheme()})
$('themeToggle').onclick=()=>{
  const next=document.documentElement.dataset.theme==='dark'?'light':'dark'
  saveTheme(next)
  applyTheme(next)
}

let apps=[], activeCat=null
const catIcons={Transfer:'cat-transfer',Resume:'doc',Study:'note'}
function renderCategories(){
  const cats=new Set(apps.map(a=>a.category))
  const host=$('cats')
  host.replaceChildren()
  for(const cat of cats){
    const btn=document.createElement('button')
    btn.type='button'
    btn.className='cat-btn'
    btn.setAttribute('aria-pressed',cat===activeCat)
    const icon=catIcons[cat]||'hub-logo'
    btn.innerHTML=`<svg aria-hidden="true"><use href="#${icon}"/></svg><span></span>`
    btn.querySelector('span').textContent=cat
    btn.onclick=()=>{
      activeCat=activeCat===cat ? null : cat
      for(const item of host.children) item.setAttribute('aria-pressed',item===btn && activeCat!==null)
      render($('filter').value)
    }
    host.append(btn)
  }
}

function render(query=''){
  const q=query.trim().toLowerCase()
  const list=apps.filter(a=>
    (activeCat===null||a.category===activeCat)&&
    (!q||a.name.toLowerCase().includes(q)||a.description.toLowerCase().includes(q)||a.category.toLowerCase().includes(q))
  )
  const grid=$('grid')
  grid.replaceChildren()
  if(!list.length){
    const empty=document.createElement('p')
    empty.className='empty'
    empty.textContent='No matching apps found.'
    grid.append(empty)
    return
  }
  for(const app of list){
    const live=app.status==='live'
    const card=document.createElement(live?'a':'div')
    card.className='card'+(live?'':' soon')
    if(live)card.href=app.path
    card.innerHTML=`
      <div class="card-top">
        <span class="app-icon ${app.icon==='plane'?'plane':''} ${live?'':'muted'}"><svg aria-hidden="true"><use href="#${app.icon}"/></svg></span>
        <span class="badge ${live?'live':'soon'}">${live?'Ready':'Coming soon'}</span>
      </div>
      <h2></h2>
      <p></p>
      <div class="card-foot"><span></span><span>${live?'Open app →':'In progress'}</span></div>
    `
    card.querySelector('h2').textContent=app.name
    card.querySelector('p').textContent=app.description
    card.querySelector('.card-foot span').textContent=app.category
    grid.append(card)
  }
}

// QR codes generated before Airparcel moved under the Hub.
if(/^#(?:lan-)?[0-9]{4}$/.test(location.hash)) location.replace('/airparcel/'+location.hash)

fetch('/hub/apps.json')
  .then(r=>r.json())
  .then(data=>{apps=data;renderCategories();render()})
  .catch(()=>{$('grid').textContent='Could not load apps.'})

$('filter').addEventListener('input',e=>render(e.target.value))
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
    e.preventDefault()
    $('filter').focus()
  }
})

if('serviceWorker' in navigator){
  navigator.serviceWorker.getRegistrations().then(regs=>{
    for(const reg of regs){
      if(new URL(reg.scope).pathname==='/')reg.unregister()
    }
  }).catch(()=>{})
}
