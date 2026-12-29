const $=id=>document.getElementById(id)
const STORAGE_KEY='student-hub-resume-v1'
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
}
applyTheme(getSavedTheme())
themeQuery.addEventListener('change',()=>{if(!getSavedTheme())applyTheme()})
$('themeToggle').onclick=()=>{
  const next=document.documentElement.dataset.theme==='dark'?'light':'dark'
  saveTheme(next)
  applyTheme(next)
}

const emptyData=()=>({
  template:'classic',
  name:'',role:'',email:'',phone:'',location:'',links:'',summary:'',skills:'',achievements:'',
  education:[{degree:'',school:'',dates:'',gpa:''}],
  projects:[{title:'',stack:'',bullets:''}],
  experience:[{role:'',company:'',dates:'',bullets:''}]
})

const sampleData=()=>({
  template:'classic',
  name:'Aarav Sharma',
  role:'B.Tech Computer Science Student · Full-Stack Developer',
  email:'aarav.sharma@example.com',
  phone:'+91 98765 43210',
  location:'Bengaluru, India',
  links:'github.com/aaravsharma · linkedin.com/in/aaravsharma',
  summary:'Final-year Computer Science undergraduate with hands-on experience building peer-to-peer web tools, REST APIs, and responsive interfaces. Strong foundation in data structures, databases, and modern JavaScript.',
  skills:'JavaScript, TypeScript, Python, Node.js, React, HTML/CSS, PostgreSQL, Git, Docker',
  achievements:'Winner, Smart India Hackathon 2025 (Software Edition)\nSolved 350+ algorithmic problems on LeetCode\nAWS Certified Cloud Practitioner',
  education:[
    {degree:'B.Tech in Computer Science & Engineering',school:'National Institute of Technology',dates:'2023 – 2027',gpa:'8.9 / 10 CGPA'}
  ],
  projects:[
    {title:'Airparcel – P2P File Transfer',stack:'WebRTC, Node.js, Service Workers',bullets:'Built zero-cloud browser-to-browser file transfer supporting 4-digit pairing and offline QR codes.\nImplemented chunked streaming with automatic resume after network drops.'},
    {title:'Campus Notes Search',stack:'Python, FastAPI, SQLite FTS5',bullets:'Indexed 1,200+ lecture PDFs with sub-50ms full-text search for classmates.'}
  ],
  experience:[
    {role:'Software Engineering Intern',company:'TechNova Labs',dates:'May 2026 – Jul 2026',bullets:'Reduced dashboard API latency by 35% by adding query batching and caching.\nWrote end-to-end Playwright tests covering core checkout flows.'}
  ]
})

function loadState(){
  try{
    const saved=JSON.parse(localStorage.getItem(STORAGE_KEY))
    if(saved && typeof saved==='object')return {...emptyData(),...saved}
  }catch{}
  return sampleData()
}

let state=loadState()
let persistTimer=null
function persist(){
  clearTimeout(persistTimer)
  persistTimer=setTimeout(()=>{
    try{localStorage.setItem(STORAGE_KEY,JSON.stringify(state))}catch{}
  },250)
}
let previewRaf=0
function schedulePreview(){
  if(previewRaf)return
  previewRaf=requestAnimationFrame(()=>{
    previewRaf=0
    renderPreview()
  })
}

const esc=s=>String(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))
const lines=s=>String(s||'').split('\n').map(x=>x.trim()).filter(Boolean)

const TEMPLATES=[
  {id:'classic',name:'Classic',tag:'ATS Friendly',desc:'Clean single-column layout with crisp section rules.'},
  {id:'sidebar',name:'Modern Sidebar',tag:'2-Column',desc:'Tinted left sidebar for contact, skills & education.'},
  {id:'executive',name:'Executive Banner',tag:'2-Column',desc:'Dark header banner with structured two-column body.'},
  {id:'altacv',name:'Crimson Accent',tag:'2-Column',desc:'Crimson accents, skill pills & right-hand sidebar.'},
  {id:'deedy',name:'Tech Split',tag:'2-Column',desc:'Lightweight uppercase header with 35/65 split.'},
  {id:'academic',name:'Academic',tag:'Serif',desc:'Classic serif headings tailored for research & CS.'},
  {id:'teal',name:'Teal Modern',tag:'Modern',desc:'Left-bordered header with rounded teal skill badges.'},
  {id:'minimal',name:'Minimal',tag:'Serif',desc:'Centered typography-first layout with subtle dividers.'},
  {id:'compact',name:'Compact 1-Page',tag:'Dense',desc:'Tighter spacing to fit everything on a single page.'}
]

function buildResumeHTML(data,tpl){
  const contact=[data.email,data.phone,data.location,data.links].map(x=>x.trim()).filter(Boolean)
  const edu=data.education.filter(e=>e.degree||e.school)
  const proj=data.projects.filter(x=>x.title||x.bullets)
  const exp=data.experience.filter(e=>e.role||e.company)
  const ach=lines(data.achievements)
  const skillList=data.skills.split(',').map(s=>s.trim()).filter(Boolean)
  const sideContact=tpl==='sidebar'||tpl==='executive'||tpl==='altacv'

  const headerHtml=`
    <div class="r-header">
      <h1>${esc(data.name||'Your Name')}</h1>
      ${data.role?`<div class="r-role">${esc(data.role)}</div>`:''}
      ${!sideContact&&contact.length?`<div class="r-contact">${contact.map(c=>`<span>${esc(c)}</span>`).join('')}</div>`:''}
    </div>
  `
  const summaryHtml=data.summary?`<div class="r-section"><h3>Summary</h3><p class="r-summary">${esc(data.summary)}</p></div>`:''
  const eduHtml=edu.length?`<div class="r-section"><h3>Education</h3>${edu.map(e=>`
    <div class="r-entry">
      <div class="r-entry-head"><span>${esc(e.degree)}</span><span>${esc(e.dates)}</span></div>
      <div class="r-entry-sub"><span>${esc(e.school)}</span><span>${esc(e.gpa)}</span></div>
    </div>`).join('')}</div>`:''
  const skillsHtml=skillList.length?`<div class="r-section"><h3>Skills</h3>${
    tpl==='altacv'||tpl==='teal'
      ?`<div class="r-skill-pills">${skillList.map(s=>`<span class="r-pill">${esc(s)}</span>`).join('')}</div>`
      :`<p class="r-skills">${esc(data.skills)}</p>`
  }</div>`:''
  const projHtml=proj.length?`<div class="r-section"><h3>Projects</h3>${proj.map(x=>`
    <div class="r-entry">
      <div class="r-entry-head"><span>${esc(x.title)}</span><span>${esc(x.stack)}</span></div>
      ${lines(x.bullets).length?`<ul>${lines(x.bullets).map(b=>`<li>${esc(b)}</li>`).join('')}</ul>`:''}
    </div>`).join('')}</div>`:''
  const expHtml=exp.length?`<div class="r-section"><h3>Experience</h3>${exp.map(e=>`
    <div class="r-entry">
      <div class="r-entry-head"><span>${esc(e.role)}</span><span>${esc(e.dates)}</span></div>
      <div class="r-entry-sub"><span>${esc(e.company)}</span></div>
      ${lines(e.bullets).length?`<ul>${lines(e.bullets).map(b=>`<li>${esc(b)}</li>`).join('')}</ul>`:''}
    </div>`).join('')}</div>`:''
  const achHtml=ach.length?`<div class="r-section"><h3>Achievements & Certifications</h3><ul>${ach.map(a=>`<li>${esc(a)}</li>`).join('')}</ul></div>`:''

  if(tpl==='altacv'){
    const contactSide=contact.length?`<div class="r-section"><h3>Contact</h3><div class="r-contact">${contact.map(c=>`<span>${esc(c)}</span>`).join('')}</div></div>`:''
    return `
      ${headerHtml}
      <div class="r-main">${summaryHtml}${expHtml}${projHtml}</div>
      <div class="r-side">${contactSide}${skillsHtml}${eduHtml}${achHtml}</div>
    `
  }
  if(tpl==='sidebar'||tpl==='executive'||tpl==='deedy'){
    const contactSide=sideContact&&contact.length?`<div class="r-section"><h3>Contact</h3><div class="r-contact">${contact.map(c=>`<span>${esc(c)}</span>`).join('')}</div></div>`:''
    return `
      ${headerHtml}
      <div class="r-side">${contactSide}${skillsHtml}${eduHtml}${achHtml}</div>
      <div class="r-main">${summaryHtml}${expHtml}${projHtml}</div>
    `
  }
  return headerHtml+summaryHtml+eduHtml+skillsHtml+projHtml+expHtml+achHtml
}

function renderPreview(){
  const p=$('paper')
  const tpl=state.template||'classic'
  p.className='paper tpl-'+tpl
  p.innerHTML=buildResumeHTML(state,tpl)
  fitPreview()
}

function openTemplateGallery(){
  const grid=$('tplGrid')
  const previewData=state.name||state.summary||state.skills?state:sampleData()
  grid.replaceChildren()
  for(const tpl of TEMPLATES){
    const active=(state.template||'classic')===tpl.id
    const btn=document.createElement('button')
    btn.type='button'
    btn.className='tpl-card'+(active?' active':'')
    btn.innerHTML=`
      <div class="tpl-thumb"><div class="paper tpl-${tpl.id}">${buildResumeHTML(previewData,tpl.id)}</div></div>
      <div class="tpl-meta"><strong>${esc(tpl.name)}</strong><span class="tpl-tag">${active?'Selected':esc(tpl.tag)}</span></div>
      <p class="tpl-desc">${esc(tpl.desc)}</p>
    `
    btn.onclick=()=>{
      state.template=tpl.id
      persist()
      renderPreview()
      $('tplDialog').close()
    }
    grid.append(btn)
  }
  $('tplDialog').showModal()
  requestAnimationFrame(()=>{
    for(const thumb of grid.querySelectorAll('.tpl-thumb')){
      const paper=thumb.querySelector('.paper')
      if(paper)paper.style.transform=`scale(${(thumb.clientWidth/794).toFixed(4)})`
    }
  })
}

function renderRepeat(containerId,listKey,fields,labelPrefix){
  const host=$(containerId)
  host.replaceChildren()
  state[listKey].forEach((item,idx)=>{
    const box=document.createElement('div')
    box.className='repeat-item'
    const top=document.createElement('div')
    top.className='repeat-top'
    top.innerHTML=`<span>${labelPrefix} #${idx+1}</span>`
    const rm=document.createElement('button')
    rm.type='button'
    rm.className='btn-remove'
    rm.textContent='Remove'
    rm.onclick=()=>{
      state[listKey].splice(idx,1)
      if(!state[listKey].length)state[listKey].push(Object.fromEntries(fields.map(f=>[f.key,''])))
      persist();renderRepeat(containerId,listKey,fields,labelPrefix);renderPreview()
    }
    top.append(rm)
    box.append(top)

    const grid=document.createElement('div')
    grid.className='grid-2'
    for(const f of fields){
      const lbl=document.createElement('label')
      lbl.textContent=f.label
      const input=document.createElement(f.textarea?'textarea':'input')
      if(f.textarea)input.rows=3
      input.placeholder=f.placeholder
      input.value=item[f.key]||''
      input.oninput=()=>{item[f.key]=input.value;persist();schedulePreview()}
      lbl.append(input)
      if(f.full)box.append(lbl)
      else grid.append(lbl)
    }
    if(grid.children.length)box.insertBefore(grid,top.nextSibling)
    host.append(box)
  })
}

const simpleFields=['name','role','email','phone','location','links','summary','skills','achievements']
for(const id of simpleFields){
  $(id).value=state[id]||''
  $(id).oninput=()=>{state[id]=$(id).value;persist();schedulePreview()}
}

const eduFields=[
  {key:'degree',label:'Degree',placeholder:'B.Tech CSE'},
  {key:'school',label:'Institution',placeholder:'NIT / University'},
  {key:'dates',label:'Dates',placeholder:'2023 – 2027'},
  {key:'gpa',label:'GPA / %',placeholder:'8.9 / 10'}
]
const projFields=[
  {key:'title',label:'Project title',placeholder:'Airparcel'},
  {key:'stack',label:'Tech stack',placeholder:'Node.js, WebRTC'},
  {key:'bullets',label:'Highlights (one per line)',placeholder:'Built P2P file transfer...',textarea:true,full:true}
]
const expFields=[
  {key:'role',label:'Role',placeholder:'SWE Intern'},
  {key:'company',label:'Company',placeholder:'TechNova Labs'},
  {key:'dates',label:'Dates',placeholder:'May 2026 – Jul 2026'},
  {key:'bullets',label:'Responsibilities (one per line)',placeholder:'Improved API speed by 35%...',textarea:true,full:true}
]

let fitRaf=0
function fitPreview(){
  if(fitRaf)return
  fitRaf=requestAnimationFrame(()=>{
    fitRaf=0
    const wrap=document.querySelector('.preview-wrap')
    const paper=$('paper')
    if(!wrap||!paper)return
    const ratio=innerWidth<=960?0.96:0.9
    const scale=Math.min((wrap.clientWidth*ratio)/794,1.15)
    paper.style.setProperty('--paper-zoom',Math.max(0.35,scale).toFixed(3))
  })
}
window.addEventListener('resize',fitPreview)

function syncAll(){
  for(const id of simpleFields)$(id).value=state[id]||''
  renderRepeat('eduList','education',eduFields,'Education')
  renderRepeat('projList','projects',projFields,'Project')
  renderRepeat('expList','experience',expFields,'Experience')
  renderPreview()
}

$('templatesBtn').onclick=openTemplateGallery
$('closeTpl').onclick=()=>$('tplDialog').close()
$('tplDialog').onclick=e=>{if(e.target===$('tplDialog'))$('tplDialog').close()}
$('addEdu').onclick=()=>{state.education.push({degree:'',school:'',dates:'',gpa:''});persist();syncAll()}
$('addProj').onclick=()=>{state.projects.push({title:'',stack:'',bullets:''});persist();syncAll()}
$('addExp').onclick=()=>{state.experience.push({role:'',company:'',dates:'',bullets:''});persist();syncAll()}

$('sampleBtn').onclick=()=>{state=sampleData();persist();syncAll()}
$('resetBtn').onclick=()=>{state=emptyData();persist();syncAll()}
$('printBtn').onclick=()=>window.print()
$('modalPrintBtn').onclick=()=>{$('previewDialog').close();window.print()}
$('closePreview').onclick=()=>$('previewDialog').close()
$('previewDialog').onclick=e=>{if(e.target===$('previewDialog'))$('previewDialog').close()}
$('previewBtn').onclick=()=>{
  const tpl=state.template||'classic'
  const mp=$('modalPaper')
  mp.className='paper tpl-'+tpl
  mp.innerHTML=buildResumeHTML(state,tpl)
  $('previewDialog').showModal()
  requestAnimationFrame(()=>{
    const wrap=$('modalPaperWrap')
    const scale=Math.min((wrap.clientWidth-4)/794,1)
    mp.style.setProperty('--modal-zoom',Math.max(0.32,scale).toFixed(3))
  })
}

const sectionTabs=$('sectionTabs')
if(sectionTabs){
  sectionTabs.addEventListener('click',e=>{
    const tab=e.target.closest('.sec-tab')
    if(!tab)return
    const sec=tab.dataset.sec
    for(const b of sectionTabs.querySelectorAll('.sec-tab'))b.classList.toggle('active',b===tab)
    for(const c of document.querySelectorAll('.editor .card')){
      const match=c.dataset.sec===sec
      c.classList.toggle('active-sec',match)
      if(match&&innerWidth>960)c.scrollIntoView({behavior:'smooth',block:'nearest'})
    }
  })
}

const workspace=document.querySelector('.workspace')
const resizer=$('resizer')
const SPLIT_KEY='student-hub-resume-split'
try{
  const savedSplit=localStorage.getItem(SPLIT_KEY)
  if(savedSplit)workspace.style.setProperty('--split',savedSplit)
}catch{}

if(resizer&&workspace){
  let splitTimer=null
  const setSplit=pct=>{
    const clamped=Math.max(25,Math.min(75,pct)).toFixed(2)+'%'
    workspace.style.setProperty('--split',clamped)
    clearTimeout(splitTimer)
    splitTimer=setTimeout(()=>{try{localStorage.setItem(SPLIT_KEY,clamped)}catch{}},200)
    fitPreview()
  }
  resizer.addEventListener('pointerdown',e=>{
    e.preventDefault()
    resizer.setPointerCapture(e.pointerId)
    resizer.classList.add('dragging')
    document.body.style.cursor='col-resize'
    const onMove=ev=>{
      const rect=workspace.getBoundingClientRect()
      setSplit(((ev.clientX-rect.left)/rect.width)*100)
    }
    const onUp=()=>{
      resizer.classList.remove('dragging')
      document.body.style.cursor=''
      resizer.removeEventListener('pointermove',onMove)
      resizer.removeEventListener('pointerup',onUp)
      resizer.removeEventListener('pointercancel',onUp)
    }
    resizer.addEventListener('pointermove',onMove)
    resizer.addEventListener('pointerup',onUp)
    resizer.addEventListener('pointercancel',onUp)
  })
  resizer.addEventListener('keydown',e=>{
    if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return
    e.preventDefault()
    const cur=parseFloat(workspace.style.getPropertyValue('--split'))||48
    setSplit(cur+(e.key==='ArrowRight'?2:-2))
  })
}

syncAll()
