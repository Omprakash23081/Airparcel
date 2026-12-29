const $=id=>document.getElementById(id)
const STORAGE_KEY='student-hub-resume-v1'
const getSavedTheme=()=>{try{return localStorage.getItem('airparcel-theme')}catch{return null}}
const saveTheme=t=>{try{localStorage.setItem('airparcel-theme',t)}catch{}}

function applyTheme(theme){
  const dark=theme==='dark'
  document.documentElement.dataset.theme=dark?'dark':'light'
  document.querySelector('meta[name=theme-color]').content=dark?'#070b14':'#ffffff'
  const btn=$('themeToggle')
  if(btn){
    btn.setAttribute('aria-pressed',dark)
    btn.setAttribute('aria-label',dark?'Switch to light mode':'Switch to night mode')
    btn.title=dark?'Light mode':'Night mode'
  }
}
applyTheme(getSavedTheme())
$('themeToggle').onclick=()=>{
  const next=document.documentElement.dataset.theme==='dark'?'light':'dark'
  saveTheme(next)
  applyTheme(next)
}

const emptyData=()=>({
  template:'classic',
  name:'',role:'',email:'',phone:'',location:'',links:[],summary:'',skills:'',achievements:'',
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
  links:[
    {label:'GitHub',url:'https://github.com/aaravsharma'},
    {label:'LinkedIn',url:'https://www.linkedin.com/in/aaravsharma'},
    {label:'LeetCode',url:'https://leetcode.com/u/aaravsharma/'}
  ],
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
function persist(){
  try{
    localStorage.setItem(STORAGE_KEY,JSON.stringify(state))
    $('saveState').textContent='Saved locally'
    $('saveState').className=''
  }catch{
    $('saveState').textContent='Not saved · check storage'
    $('saveState').className='error'
  }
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
  {id:'campus',name:'Campus',tag:'Single column',desc:'Centered name, fine rules and serif type for a detailed student CV.'},
  {id:'classic',name:'Meridian',tag:'Single column',desc:'Navy headings and clean rules for internships and first jobs.'},
  {id:'sidebar',name:'Harbor',tag:'Two columns',desc:'A dark contact panel beside your work and projects.'},
  {id:'minimal',name:'Editorial',tag:'Single column',desc:'Centered serif type with quiet, balanced spacing.'},
  {id:'executive',name:'Summit',tag:'Two columns',desc:'A midnight banner and warm brass details.'},
  {id:'teal',name:'Juniper',tag:'Single column',desc:'Green timeline markers and grouped skill tags.'},
  {id:'altacv',name:'Garnet',tag:'Two columns',desc:'A right rail for skills, qualifications and awards.'},
  {id:'academic',name:'Scholar',tag:'Single column',desc:'Education comes first in this traditional academic CV.'},
  {id:'deedy',name:'Blueprint',tag:'Two columns',desc:'A technical layout with a narrow skills column.'},
  {id:'compact',name:'Compact',tag:'Single column',desc:'Tighter spacing for more projects and experience.'}
]

const builtins=['summary','experience','projects','education','skills','achievements']
const twoColumns=tpl=>['sidebar','executive','deedy','altacv'].includes(tpl)
function sectionOrder(data,tpl=data.template){
  const defaults=tpl==='campus'?['summary','skills','education','projects','achievements','experience']:
    tpl==='academic'?['education','summary','projects','experience','achievements','skills']:
    twoColumns(tpl)?['summary','experience','projects','skills','education','achievements']:builtins
  const keys=[...defaults,...(data.custom||[]).map(item=>item.id)]
  return [...new Set([...(data.order||[]),...keys])].filter(key=>keys.includes(key))
}
const sideKeys=data=>data.sidebar||['skills','education','achievements']

function profileURL(raw){
  const value=raw.trim()
  if(!value || /[\s\\]/.test(value))return null
  try{
    const url=new URL(/^[a-z][\w+.-]*:/i.test(value)?value:'https://'+value)
    if(!['https:','http:'].includes(url.protocol)||url.username||url.password||!url.hostname.includes('.'))return null
    return url
  }catch{return null}
}

function profileName(raw){
  const host=profileURL(raw)?.hostname.replace(/^www\./,'')
  return new Map([['github.com','GitHub'],['linkedin.com','LinkedIn'],['leetcode.com','LeetCode'],
    ['codeforces.com','Codeforces'],['codechef.com','CodeChef']]).get(host)||host||''
}

// Older drafts stored all profiles in one text input.
function profilesOf(data){
  if(Array.isArray(data.links))return data.links
  return String(data.links||'').split(/[·|\n]/).map(s=>s.trim()).filter(Boolean)
    .map(url=>({label:profileName(url),url}))
}

function profileHTML({label,url}){
  const href=profileURL(url)
  if(!href)return url.trim()?esc(url):esc(label.trim())
  const text=label.trim()||profileName(url)
  return '<a href="'+esc(href.href)+'" target="_blank" rel="noopener noreferrer">'+esc(text)+'</a>'
}

function renderProfiles(){
  const host=$('profiles')
  state.links=profilesOf(state)
  if(!state.links.length)state.links.push({label:'',url:''})
  host.replaceChildren()
  state.links.forEach((item,i)=>{
    const row=document.createElement('div')
    row.className='profile-edit'
    row.innerHTML='<label>Display name<input placeholder="GitHub"></label>'+
      '<label>Profile URL<input type="url" placeholder="https://github.com/username" spellcheck="false" autocapitalize="none"></label>'+
      '<button type="button" aria-label="Remove profile '+(i+1)+'" title="Remove link">×</button>'+
      '<small hidden>Enter a valid website address. This text is not linked.</small>'
    const [name,url]=row.querySelectorAll('input')
    const warning=row.querySelector('small')
    name.value=item.label
    url.value=item.url
    function validate(){
      const invalid=!!url.value.trim()&&!profileURL(url.value)
      warning.hidden=!invalid
      url.setAttribute('aria-invalid',String(invalid))
      name.placeholder=profileName(url.value)||'GitHub'
    }
    validate()
    name.oninput=url.oninput=()=>{
      item.label=name.value
      item.url=url.value
      validate()
      persist()
      schedulePreview()
    }
    row.querySelector('button').onclick=()=>{
      state.links.splice(i,1)
      renderProfiles()
      persist()
      renderPreview()
    }
    host.append(row)
  })
}
$('addProfile').onclick=()=>{
  state.links.push({label:'',url:''})
  renderProfiles()
  $('profiles').lastElementChild.querySelector('input').focus()
}

function buildResumeHTML(data,tpl){
  const details=[data.email,data.phone,data.location].map(x=>x.trim()).filter(Boolean)
  const links=profilesOf(data).map(profileHTML).filter(Boolean)
  const contact=[...details.map(esc),...links]
  const spans=items=>items.map(c=>`<span>${c}</span>`).join('')
  const contactHTML=tpl==='classic'&&links.length
    ?spans(details.map(esc))+`<span class="profiles profile">${spans(links)}</span>`
    :spans(contact)
  const edu=data.education.filter(e=>e.degree||e.school||e.dates||e.gpa)
  const proj=data.projects.filter(x=>x.title||x.bullets||x.stack)
  const exp=data.experience.filter(e=>e.role||e.company||e.bullets||e.dates)
  const ach=lines(data.achievements)
  const skillList=data.skills.split(',').map(s=>s.trim()).filter(Boolean)
  const sideContact=tpl==='sidebar'||tpl==='executive'||tpl==='altacv'

  const headerHtml=`
    <div class="r-header">
      <h1>${esc(data.name||'Your Name')}</h1>
      ${data.role?`<div class="r-role">${esc(data.role)}</div>`:''}
      ${!sideContact&&contact.length?`<div class="r-contact">${contactHTML}</div>`:''}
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
    <div class="r-entry project">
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

  const sections=new Map(Object.entries({
    summary:summaryHtml,education:eduHtml,skills:skillsHtml,projects:projHtml,
    experience:expHtml,achievements:achHtml
  }))
  for(const item of data.custom||[]){
    const entries=lines(item.text)
    if(!entries.length)continue
    const title=esc(item.title.trim()||'Additional information')
    sections.set(item.id,`<div class="r-section"><h3>${title}</h3><ul>${entries.map(line=>`<li>${esc(line)}</li>`).join('')}</ul></div>`)
  }
  const order=sectionOrder(data,tpl)
  const html=keys=>keys.map(key=>sections.get(key)||'').join('')
  if(!twoColumns(tpl))return headerHtml+html(order)
  const contactSide=sideContact&&contact.length?`<div class="r-section"><h3>Contact</h3><div class="r-contact">${contactHTML}</div></div>`:''
  const main=`<div class="r-main">${html(order.filter(key=>!sideKeys(data).includes(key)))}</div>`
  const side=`<div class="r-side">${contactSide}${html(order.filter(key=>sideKeys(data).includes(key)))}</div>`
  return headerHtml+(tpl==='altacv'?main+side:side+main)
}

// Measure real, unpaginated content at the same width and font sizes as print.
const styleFields=['fontPt','leading','space']
let currentFormat
function setFormat(sheet,format,base){
  sheet.style.setProperty('--type',format.fontPt*4/(3*base))
  sheet.style.setProperty('--leading',format.leading)
  sheet.style.setProperty('--space',format.space/100)
  if(format.ink){
    sheet.style.color=format.ink
    sheet.style.setProperty('--ink',format.ink)
    sheet.classList.add('custom-ink')
  }
  if(format.accent){
    sheet.style.setProperty('--accent',format.accent)
    sheet.style.setProperty('--line',format.accent)
  }
}
function layout(data,tpl,source){
  const probe=source.cloneNode(true)
  probe.className='paper probe tpl-'+tpl
  $('measure').append(probe)
  const computed=getComputedStyle(probe)
  const base=parseFloat(computed.fontSize)
  const options=data.format||{}
  const format={ink:options.ink,accent:options.accent}
  const colors={
    ink:computed.getPropertyValue('--ink').trim(),
    accent:computed.getPropertyValue('--accent').trim()
  }
  if(options.manual){
    for(const key of styleFields)format[key]=options[key]
  }else{
    // Increase text and whitespace together until the last line approaches
    // the bottom margin. Keep a readable minimum even for very long drafts.
    const sizeAt=step=>({
      fontPt:Math.round((9+step*.05)*4)/4,
      leading:Math.round((1.12+step*.005)*100)/100,
      space:50+step
    })
    let low=0,high=100
    while(low<high){
      const mid=Math.ceil((low+high)/2)
      setFormat(probe,sizeAt(mid),base)
      if(probe.offsetHeight<=pageHeight-2)low=mid
      else high=mid-1
    }
    Object.assign(format,sizeAt(low))
    // A wrapped line can leave a gap. Use it for more space between sections.
    let gap=format.space,limit=Math.min(200,gap+45)
    while(gap<limit){
      const mid=Math.ceil((gap+limit)/2)
      probe.style.setProperty('--space',mid/100)
      if(probe.offsetHeight<=pageHeight-2)gap=mid
      else limit=mid-1
    }
    format.space=gap
  }
  probe.remove()
  return {format,base,colors}
}
function displayFormat({format,colors}){
  currentFormat=format
  for(const key of styleFields)$(key).value=format[key]
  $('fontValue').textContent=format.fontPt+' pt'
  $('lineValue').textContent=format.leading.toFixed(2)
  $('spaceValue').textContent=format.space+'%'
  for(const key of ['ink','accent']){
    let value=format[key]||colors[key]
    if(value.length===4)value='#'+[...value.slice(1)].map(c=>c+c).join('')
    $(key).value=value
  }
}
for(const key of [...styleFields,'ink','accent']){
  $(key).oninput=()=>{
    if(styleFields.includes(key)){
      state.format={...currentFormat,...state.format,manual:true}
      for(const field of styleFields)state.format[field]=Number($(field).value)
    }else state.format={...state.format,[key]:$(key).value}
    persist()
    schedulePreview()
  }
}
$('autoFit').onclick=()=>{
  state.format={ink:state.format?.ink,accent:state.format?.accent}
  persist()
  renderPreview()
  views[0].zoom=0
  views[0].whole=true
  fitPreview()
  $('deskView').scrollTo(0,0)
}
$('resetStyle').onclick=()=>{
  delete state.format
  persist()
  renderPreview()
}

// Lay out at print size before scaling. Screen zoom never changes page breaks.
const pageWidth=793, pageHeight=1122
function compose(data,tpl,firstOnly=false){
  const stage=$('measure')
  const source=document.createElement('div')
  source.innerHTML=buildResumeHTML(data,tpl)
  const settings=layout(data,tpl,source)
  if(!firstOnly)displayFormat(settings)
  const split=source.querySelector('.r-side')
  function page(){
    const sheet=document.createElement('article')
    sheet.className='paper tpl-'+tpl
    setFormat(sheet,settings.format,settings.base)
    if(split){
      for(const column of source.querySelectorAll('.r-side,.r-main')){
        sheet.append(column.cloneNode(false))
      }
    }
    stage.append(sheet)
    return sheet
  }
  const first=page()
  first.prepend(source.querySelector('.r-header'))
  const columns=split?[...source.querySelectorAll('.r-side,.r-main')]:[source]
  for(const column of columns){
    let index=0, sheet=first
    const target=()=>split?sheet.querySelector('.'+column.className):sheet
    function advance(){
      index++
      sheet=stage.children[index]||page()
    }
    const overflow=()=>sheet.offsetHeight>pageHeight
    for(const section of [...column.children]){
      if(firstOnly&&index)break
      target().append(section)
      if(!overflow())continue
      section.remove()
      const heading=section.firstElementChild
      // Try whole entries first. Break long lists at bullet boundaries.
      const pieces=[]
      for(const item of [...section.children].slice(1)){
        const list=item.matches('ul')?item:item.querySelector('ul')
        if(!list){
          pieces.push(item)
          continue
        }
        const bullets=[...list.children]
        if(item!==list){
          list.replaceChildren(bullets.shift())
          pieces.push(item)
        }
        for(const li of bullets){
          const part=list.cloneNode(false)
          part.append(li)
          pieces.push(part)
        }
      }
      let block
      function startBlock(){
        block=section.cloneNode(false)
        block.append(heading.cloneNode(true))
        target().append(block)
      }
      startBlock()
      for(const item of pieces){
        block.append(item)
        if(!overflow())continue
        item.remove()
        if(block.childElementCount===1)block.remove()
        if(firstOnly){index++;break}
        if(target().childElementCount||index===0){
          advance()
          startBlock()
        }else if(!block.isConnected)startBlock()
        block.append(item)
      }
    }
  }
  return [...stage.children].map(sheet=>{
    const frame=document.createElement('div')
    frame.className='sheet'
    frame.dataset.height=sheet.offsetHeight
    frame.append(sheet)
    return frame
  })
}

const views=[
  {box:$('deskView'),pages:$('paper'),controls:$('deskZoom')},
  {box:$('modalPaperWrap'),pages:$('modalPaper'),controls:$('fullZoom')}
]
function scalePage(frame,factor){
  frame.style.width=pageWidth*factor+'px'
  frame.style.height=Number(frame.dataset.height)*factor+'px'
  frame.firstElementChild.style.transform='scale('+factor+')'
}
function fitPreview(){
  for(const view of views){
    const {box,pages,controls}=view
    if(!box.clientWidth)continue
    const fit=Math.min(1.15,(box.clientWidth-24)/pageWidth)
    const factor=view.zoom||(view.whole?Math.min(fit,Math.max(.12,(box.clientHeight-24)/pageHeight)):fit)
    view.factor=factor
    for(const frame of pages.children)scalePage(frame,factor)
    const fitButton=controls.querySelector('[data-step="0"]')
    fitButton.title=view.whole?'Fit preview to width':'Show full A4 page'
    fitButton.textContent=view.whole?'Width':'Page'
    controls.querySelector('output').textContent=Math.round(factor*100)+'%'
    controls.firstElementChild.disabled=factor<=0.25
    controls.querySelector('[data-step="1"]').disabled=factor>=2
  }
  for(const thumb of $('tplGrid').querySelectorAll('.tpl-thumb')){
    if(thumb.clientWidth)scalePage(thumb.firstElementChild,thumb.clientWidth/pageWidth)
  }
}
for(const view of views){
  view.controls.innerHTML='<button data-step="-1" aria-label="Zoom out">−</button><output></output><button data-step="1" aria-label="Zoom in">+</button><button data-step="0" title="Fit preview to width">Fit</button>'
  view.controls.onclick=e=>{
    if(!e.target.matches('button'))return
    const step=Number(e.target.dataset.step)
    const box=view.box
    const top=box.scrollTop/view.factor
    view.whole=!step&&!view.whole
    view.zoom=step?Math.max(.25,Math.min(2,Math.round((view.factor+step*.15)*100)/100)):0
    fitPreview()
    box.scrollTop=step?top*view.factor:0
  }
}
const observer=new ResizeObserver(fitPreview)
for(const view of views)observer.observe(view.box)
observer.observe($('tplGrid'))
function renderPreview(){
  const tpl=TEMPLATES.find(t=>t.id===state.template)||TEMPLATES[0]
  const sheets=compose(state,tpl.id)
  $('paper').replaceChildren(...sheets)
  const auto=!state.format?.manual
  const single=sheets.length===1&&Number(sheets[0].dataset.height)<=pageHeight
  $('autoFit').setAttribute('aria-pressed',String(auto&&single))
  $('fitStatus').textContent=single?(auto?'A4 · Auto fit on':'A4 · 1 page'):
    (auto?'Too long for one page at readable size. Try Compact or shorten the text.':'More than one page. Try auto fit.')
  $('layoutName').textContent=tpl.name+' ▾'
  $('pageInfo').textContent=sheets.some(frame=>Number(frame.dataset.height)>pageHeight)
    ?'A4 · Long content':'A4 · '+sheets.length+(sheets.length===1?' page':' pages')
  fitPreview()
}

$('layoutName').onclick=openTemplateGallery
function openTemplateGallery(){
  const grid=$('tplGrid')
  const filters=$('tplFilters')
  filters.replaceChildren()
  grid.replaceChildren()
  const hasDetails=state.links.some(item=>item.label||item.url)||state.custom?.length||simpleFields.some(key=>state[key])||
    [state.education,state.projects,state.experience].some(items=>items.some(item=>Object.values(item).some(Boolean)))
  const data=hasDetails?state:sampleData()
  $('tplTitle').nextElementSibling.textContent=hasDetails
    ?'Compare your first page. Switching keeps your details.'
    :'Sample details show each layout. Your resume stays blank.'
  for(const tpl of TEMPLATES){
    const active=state.template===tpl.id
    const btn=document.createElement('button')
    btn.className='tpl-card'
    btn.setAttribute('aria-pressed',active)
    btn.dataset.layout=tpl.tag
    btn.innerHTML=`<div class="tpl-thumb" aria-hidden="true"></div>
      <div class="tpl-meta"><strong>${esc(tpl.name)}</strong><span>${active?'✓ Selected':esc(tpl.tag)}</span></div>
      <p>${esc(tpl.desc)}</p>`
    const sample=compose(data,tpl.id,true)[0]
    for(const link of sample.querySelectorAll('a'))link.removeAttribute('href')
    btn.firstElementChild.append(sample)
    btn.onclick=()=>{
      state.template=tpl.id
      arrangeEditor()
      persist()
      renderPreview()
      $('deskView').scrollTo(0,0)
      $('tplDialog').close()
    }
    grid.append(btn)
  }
  for(const label of ['All designs','Single column','Two columns']){
    const btn=document.createElement('button')
    btn.textContent=label
    btn.setAttribute('aria-pressed',label==='All designs')
    btn.onclick=()=>{
      for(const item of filters.children)item.setAttribute('aria-pressed',item===btn)
      for(const card of grid.children)card.hidden=label!=='All designs'&&label!==card.dataset.layout
      fitPreview()
    }
    filters.append(btn)
  }
  $('tplDialog').showModal()
  grid.scrollTop=0
  fitPreview()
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

const simpleFields=['name','role','email','phone','location','summary','skills','achievements']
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

function syncAll(){
  renderProfiles()
  arrangeEditor()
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

function replaceResume(create,message){
  if(!confirm(message))return
  state={...create(),template:state.template,format:state.format}
  persist()
  syncAll()
}
$('sampleBtn').onclick=()=>replaceResume(sampleData,'Replace the current resume with sample details?')
$('resetBtn').onclick=()=>replaceResume(emptyData,'Clear all resume details saved in this browser?')
$('printBtn').onclick=()=>{renderPreview();window.print()}
$('modalPrintBtn').onclick=()=>{$('previewDialog').close();window.print()}
$('closePreview').onclick=()=>$('previewDialog').close()
function readMode(on){
  $('reading').hidden=!on
  $('modalPaperWrap').hidden=on
  $('fullZoom').hidden=on
  $('readBtn').textContent=on?'A4 view':'Read'
  $('readBtn').setAttribute('aria-pressed',on)
  if(on){
    $('reading').innerHTML=buildResumeHTML({...state,order:sectionOrder(state)},'classic')
    $('reading').scrollTop=0
  }else fitPreview()
}
$('readBtn').onclick=()=>readMode($('reading').hidden)
$('previewBtn').onclick=()=>{
  views[1].whole=false
  views[1].zoom=0
  readMode(false)
  renderPreview()
  $('modalPaper').replaceChildren(...Array.from($('paper').children,p=>p.cloneNode(true)))
  $('previewDialog').showModal()
  $('modalPaperWrap').scrollTo(0,0)
  fitPreview()
}

const sectionTabs=$('sectionTabs')
const editor=document.querySelector('.editor')
const styleCard=editor.querySelector('.format')
const styleKey='student-hub-hide-format'
try{styleCard.hidden=localStorage.getItem(styleKey)==='yes'}catch{}
function setStyleHidden(hidden){
  styleCard.hidden=hidden
  try{localStorage.setItem(styleKey,hidden?'yes':'no')}catch{}
}
function selectSection(key){
  if(key==='format')setStyleHidden(false)
  if(innerWidth<=960)window.scrollTo(0,0)
  for(const button of sectionTabs.children){
    const active=button.dataset.sec===key
    button.classList.toggle('active',active)
    if(active)button.scrollIntoView({block:'nearest',inline:'nearest'})
  }
  for(const card of editor.children){
    const active=card.dataset.sec===key
    card.classList.toggle('active-sec',active)
    if(active)editor.scrollTop=card.offsetTop
  }
}
sectionTabs.onclick=e=>{
  const tab=e.target.closest('.sec-tab')
  if(tab)selectSection(tab.dataset.sec)
}
$('hideStyle').onclick=()=>{
  setStyleHidden(true)
  selectSection('personal')
}

function arrangeEditor(){
  const active=sectionTabs.querySelector('.active')?.dataset.sec
  for(const item of document.querySelectorAll('.custom-section'))item.remove()
  for(const item of state.custom||[]){
    const tab=document.createElement('button')
    tab.className='sec-tab custom-section'
    tab.type='button'
    tab.dataset.sec=item.id
    const card=document.createElement('div')
    card.className='card custom-section'
    card.dataset.sec=item.id
    card.innerHTML=`<div class="card-head"><h2></h2><button class="btn-remove" type="button">Remove</button></div>
      <label>Section title<input maxlength="80" placeholder="Coding Profiles or Open Source"></label>
      <label>Details · one bullet per line<textarea rows="4" placeholder="Add your contributions, profile links or other details"></textarea></label>`
    const name=card.querySelector('input'),text=card.querySelector('textarea')
    name.value=item.title
    text.value=item.text
    function label(){
      tab.textContent=card.querySelector('h2').textContent=name.value.trim()||'Custom section'
    }
    label()
    name.oninput=text.oninput=()=>{
      item.title=name.value
      item.text=text.value
      label()
      persist()
      schedulePreview()
    }
    card.querySelector('button').onclick=()=>{
      if(!confirm('Remove this section and its details?'))return
      state.custom=state.custom.filter(other=>other!==item)
      if(state.order)state.order=state.order.filter(key=>key!==item.id)
      if(state.sidebar)state.sidebar=state.sidebar.filter(key=>key!==item.id)
      persist()
      arrangeEditor()
      selectSection('personal')
      renderPreview()
    }
    editor.append(card)
    sectionTabs.append(tab)
  }
  for(const key of sectionOrder(state)){
    sectionTabs.append([...sectionTabs.children].find(tab=>tab.dataset.sec===key))
    editor.append([...editor.children].find(card=>card.dataset.sec===key))
  }
  if(active&&active!=='personal'&&active!=='format'){
    const key=sectionOrder(state).includes(active)?active:'personal'
    for(const el of sectionTabs.children)el.classList.toggle('active',el.dataset.sec===key)
    for(const el of editor.children)el.classList.toggle('active-sec',el.dataset.sec===key)
  }
}
function addCustom(){
  if($('orderDialog').open)$('orderDialog').close()
  const id='custom-'+Date.now()
  state.custom??=[]
  state.custom.push({id,title:'',text:''})
  persist()
  arrangeEditor()
  selectSection(id)
  editor.querySelector('.active-sec input').focus()
}
$('addSection').onclick=$('addCustom').onclick=addCustom

function groups(){
  const keys=sectionOrder(state)
  if(!twoColumns(state.template))return [keys]
  const side=sideKeys(state)
  return [keys.filter(key=>!side.includes(key)),keys.filter(key=>side.includes(key))]
}
function moveSection(key,column,index){
  const lists=groups().map(keys=>keys.filter(k=>k!==key))
  lists[column].splice(index,0,key)
  state.order=lists.flat()
  if(lists.length===2)state.sidebar=lists[1]
  arrangeEditor()
  persist()
  renderPreview()
  showOrder()
}
function showOrder(){
  const host=$('orderList')
  host.replaceChildren()
  const lists=groups()
  lists.forEach((keys,column)=>{
    const group=document.createElement('div')
    group.className='order-group'
    group.dataset.column=column
    if(lists.length===2){
      const heading=document.createElement('h3')
      heading.textContent=column?'Sidebar':'Main column'
      group.append(heading)
    }
    keys.forEach((key,index)=>{
      const row=document.createElement('div')
      row.className='order-row'
      row.dataset.key=key
      const label=[...sectionTabs.children].find(el=>el.dataset.sec===key).textContent
      row.innerHTML='<span class="grip" aria-hidden="true">⠿</span><strong></strong>'
      row.querySelector('strong').textContent=label
      row.querySelector('.grip').onpointerdown=e=>startDrag(e,row)
      function action(icon,description,dest,pos,disabled){
        const button=document.createElement('button')
        button.type='button'
        button.textContent=icon
        button.disabled=disabled
        button.title=description
        button.setAttribute('aria-label','Move '+label+' '+description)
        button.onclick=()=>{
          moveSection(key,dest,pos)
          const updated=[...host.querySelectorAll('.order-row')].find(r=>r.dataset.key===key)
          const buttons=[...updated.querySelectorAll('button:not(:disabled)')]
          ;(buttons.find(b=>b.title===description)||buttons[0])?.focus()
        }
        row.append(button)
      }
      if(lists.length===2)action('⇄',column?'to main column':'to sidebar',1-column,lists[1-column].length,false)
      action('↑','up',column,index-1,index===0)
      action('↓','down',column,index+1,index===keys.length-1)
      group.append(row)
    })
    if(!keys.length)group.append('Drop a section here')
    host.append(group)
  })
}
function startDrag(e,row){
  if(e.button!==0||!e.isPrimary)return
  const grip=e.currentTarget, list=$('orderList')
  const start=e.clientY
  let moved=false, y=start, frame
  grip.setPointerCapture(e.pointerId)
  function track(){
    const bounds=list.getBoundingClientRect()
    if(y<bounds.top+30)list.scrollTop-=9
    if(y>bounds.bottom-30)list.scrollTop+=9
    const groups=[...list.children]
    const target=groups.find(g=>g.getBoundingClientRect().bottom>=y)||groups.at(-1)
    const before=[...target.querySelectorAll('.order-row')].find(other=>{
      if(other===row)return false
      const rect=other.getBoundingClientRect()
      return y<rect.top+rect.height/2
    })
    if(marker.parentElement!==target||marker.nextElementSibling!==(before||null))target.insertBefore(marker,before||null)
    row.style.transform='translateY('+(y-start+list.scrollTop-scrollStart)+'px)'
    frame=requestAnimationFrame(track)
  }
  const scrollStart=list.scrollTop
  const marker=document.createElement('div')
  marker.className='drop-marker'
  grip.onpointermove=ev=>{
    y=ev.clientY
    if(!moved&&Math.abs(y-start)>4){
      moved=true
      row.classList.add('dragging')
      track()
    }
  }
  function end(ev){
    cancelAnimationFrame(frame)
    grip.onpointermove=grip.onpointerup=grip.onpointercancel=grip.onlostpointercapture=null
    row.classList.remove('dragging')
    row.style.transform=''
    if(!moved)return
    const group=marker.parentElement
    const index=[...group.children].filter(el=>el!==row&&el.matches('.order-row,.drop-marker')).indexOf(marker)
    marker.remove()
    if(ev.type==='pointerup')moveSection(row.dataset.key,Number(group.dataset.column),index)
  }
  grip.onpointerup=grip.onpointercancel=grip.onlostpointercapture=end
}
$('organize').onclick=()=>{
  showOrder()
  $('orderDialog').showModal()
  $('orderList').scrollTop=0
}
$('doneOrder').onclick=$('closeOrder').onclick=()=>$('orderDialog').close()

const workspace=document.querySelector('.workspace')
const resizer=$('resizer')
const SPLIT_KEY='student-hub-resume-split'
try{
  const savedSplit=localStorage.getItem(SPLIT_KEY)
  if(savedSplit)workspace.style.setProperty('--split',Math.min(65,Math.max(30,parseFloat(savedSplit)))+'%')
}catch{}

if(resizer&&workspace){
  let splitTimer=null
  const setSplit=pct=>{
    const clamped=Math.max(30,Math.min(65,pct)).toFixed(2)+'%'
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
    const cur=parseFloat(workspace.style.getPropertyValue('--split'))||43
    setSplit(cur+(e.key==='ArrowRight'?2:-2))
  })
}

syncAll()
