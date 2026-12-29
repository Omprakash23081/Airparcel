const $ = id => document.getElementById(id)
const prefix = 'studysharp:note:'
const notes = new Map()
const title = $('title'), body = $('body'), search = $('search')
let id, original, dirty = false, timer

function theme(mode){
  document.documentElement.dataset.theme = mode
  $('themeToggle').ariaLabel = mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
}
try { theme(localStorage.getItem('airparcel-theme') === 'dark' ? 'dark' : 'light') } catch { theme('light') }
$('themeToggle').onclick = () => {
  theme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark')
  try { localStorage.setItem('airparcel-theme', document.documentElement.dataset.theme) } catch {}
}

function status(message, error=false){
  $('status').textContent = message
  $('status').classList.toggle('error',error)
}
function read(){
  try {
    const entries = []
    for(let i=0; i<localStorage.length; i++){
      const key = localStorage.key(i)
      if(!key?.startsWith(prefix)) continue
      const raw = localStorage.getItem(key)
      try {
        const n = JSON.parse(raw)
        if(typeof n.title==='string' && typeof n.body==='string' && Number.isFinite(n.time))
          entries.push([key,{...n,raw}])
      } catch { /* Leave unreadable records untouched. */ }
    }
    notes.clear()
    for(const [key,n] of entries) notes.set(key,n)
    return true
  } catch { return false }
}
const ordered = () => [...notes.keys()].sort((a,b)=>notes.get(b).time-notes.get(a).time)
function render(){
  clearTimeout(timer)
  const query = search.value.trim().toLowerCase()
  const list = $('list')
  list.replaceChildren()
  for(const key of ordered()){
    const note = notes.get(key)
    if(query && ![note.title,note.body].some(v=>v.toLowerCase().includes(query))) continue
    const button = document.createElement('button')
    const label = document.createElement('strong'), detail = document.createElement('small')
    label.textContent = note.title.trim() || note.body.trim().split('\n',1)[0].slice(0,80) || 'Untitled note'
    detail.textContent = new Date(note.time).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})
    button.append(label,detail)
    button.setAttribute('aria-current',String(key===id))
    button.onclick = () => { if(!dirty || save()) openNote(key) }
    list.append(button)
  }
  if(!list.childElementCount) list.textContent = query ? 'No matching notes' : 'Your notes will appear here.'
}
function browse(show){
  document.querySelector('.workspace').classList.toggle('open',show)
  $('browse').setAttribute('aria-expanded',String(show))
}
function update(){
  const words = body.value.match(/\S+/g)?.length || 0
  $('count').textContent = words + (words===1 ? ' word' : ' words')
  $('remove').disabled = !original && !dirty
}
function openNote(key){
  const n = notes.get(key)
  id = key
  original = n?.raw ?? null
  dirty = false
  title.value = n?.title || ''
  body.value = n?.body || ''
  body.scrollTop = 0
  status(n ? 'Saved in this browser' : 'Autosave on')
  browse(false)
  render()
  update()
}
function save(){
  dirty = true
  try {
    // If another tab edited this note, preserve both versions.
    const conflict = id && localStorage.getItem(id)!==original
    const key = !id || conflict ? prefix+Date.now()+'-'+Math.random().toString(36).slice(2) : id
    const note = {title:title.value,body:body.value,time:Date.now()}
    const raw = JSON.stringify(note)
    localStorage.setItem(key,raw)
    if(conflict) read()
    notes.set(key,{...note,raw})
    original = raw
    id = key
    dirty = false
    status(conflict ? 'Saved as a separate copy' : 'Saved in this browser')
    clearTimeout(timer)
    timer = setTimeout(render,150)
    return true
  } catch {
    status('Not saved. Check browser storage or copy your text before leaving.',true)
    return false
  } finally { update() }
}
body.oninput = title.oninput = save
search.oninput = render
$('browse').onclick = () => browse($('browse').getAttribute('aria-expanded')!=='true')
$('new').onclick = () => {
  if(dirty && !save()) return
  search.value = ''
  openNote()
  title.focus()
}
$('remove').onclick = () => {
  if(!confirm('Delete this note permanently from this browser?')) return
  try {
    if(id && localStorage.getItem(id)!==original){
      status('Another tab changed this note. Reopen it before deleting.',true)
      read()
      render()
      return
    }
    if(id) localStorage.removeItem(id)
    notes.delete(id)
    openNote(ordered()[0])
  } catch { status('Could not delete this note.',true) }
}
addEventListener('beforeunload',e=>{
  if(dirty && !save()){ e.preventDefault(); e.returnValue = true }
})
addEventListener('storage',e=>{
  if(e.key!==null && !e.key.startsWith(prefix)) return
  if(!read()) return
  if(id && notes.get(id)?.raw!==original){
    status('Changed elsewhere. Editing here saves a copy.',true)
  }
  render()
})
// Do not accept input until stored notes and the save handlers are ready.
const available = read()
openNote(ordered()[0])
if(!available) status('Browser storage blocked. Notes cannot be saved.',true)
title.disabled = body.disabled = false
