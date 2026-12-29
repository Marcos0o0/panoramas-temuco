type Slot = {date:string, start?:string, end?:string}
type Item = {
  id:string, name:string, category:string, sector:string, address:string, price:number|null,
  indoor:boolean, family:boolean, sessions:Slot[]|null, hours?:string, description:string,
  organizer:string, reviewed:string, source:string, booking?:string
}
const form = document.querySelector('form')!
const results = document.querySelector<HTMLElement>('#results')!
const status = document.querySelector<HTMLElement>('#status')!
const dialog = document.querySelector('dialog')!
const article = dialog.querySelector('article')!
const buttons = document.querySelectorAll<HTMLButtonElement>('[data-mode],[data-day]')
const local = new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Santiago'})
const today = local.format(new Date())
const day = new Date(today).getUTCDay()
const offset = (n:number) => new Date(Date.parse(today)+86400000*n).toISOString().slice(0,10)
const saturday = offset(day===0?-1:6-day)
const sunday = offset(day===0?0:7-day)
let mode = 'agenda'
let period = 'today'
let items:Item[] = []
const normalize = (s:string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
const date = (s:string) => new Date(s+'T12:00:00Z').toLocaleDateString('es-CL',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'})
const price = (p:number|null) => p===null?'Precio por confirmar':p===0?'Gratis':'$'+p.toLocaleString('es-CL')
function add(parent:HTMLElement,tag:string,text:string) {
  const el = document.createElement(tag)
  el.textContent=text
  parent.append(el)
  return el
}
function summary(el:HTMLElement,item:Item,slots:Slot[]) {
  add(el,'small',item.category+' · '+price(item.price))
  add(el,'h2',item.name)
  add(el,'div',item.sector+' · '+item.address)
  if (!item.sessions) add(el,'div',item.hours||'Horario por confirmar')
  for(const s of slots) {
    const time=s.start?.slice(0,5)||'Horario por confirmar'
    add(el,'div',date(s.date)+' · '+time+(s.end?' – '+s.end.slice(0,5):''))
  }
}
function render() {
  const data=new FormData(form)
  const get=(key:string)=>String(data.get(key)||'')
  const places=mode==='places'
  document.querySelectorAll<HTMLElement>('.dated,#days').forEach(el=>el.hidden=places)
  buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode||b.dataset.day===period)))
  results.replaceChildren()
  for(const item of items) {
    if(places!==!item.sessions || (get('category') && item.category!==get('category')) ||
      (get('sector') && item.sector!==get('sector')) || (get('indoor') && String(item.indoor)!==get('indoor')) ||
      (get('family') && !item.family) || (get('free') && item.price!==0) ||
      (get('max') && (item.price===null || item.price>Number(get('max'))))) continue
    if(!normalize([item.name,item.category,item.address,item.sector,item.organizer].join(' ')).includes(normalize(get('q').trim()))) continue
    const slots=(item.sessions||[]).filter(s=>{
      if(get('after') && (!s.start || s.start.slice(0,5)<=get('after'))) return false
      if(get('date')) return s.date===get('date')
      if(period==='today') return s.date===today
      if(period==='tomorrow') return s.date===offset(1)
      if(period==='weekend') return s.date>=saturday && s.date<=sunday
      return true
    })
    if(item.sessions && !slots.length) continue
    const card=document.createElement('a')
    card.className='card'
    card.href='#'+item.id
    summary(card,item,slots)
    results.append(card)
  }
  status.textContent=results.childElementCount ? results.childElementCount+(results.childElementCount===1?' panorama':' panoramas') : 'Sin resultados. Prueba otra fecha o ajusta los filtros.'
}
function detail() {
  const item=items.find(i=>i.id===location.hash.slice(1))
  if(!item) {
    if(dialog.open) dialog.close()
    return
  }
  article.replaceChildren()
  summary(article,item,item.sessions||[])
  article.querySelector('h2')!.id='title'
  add(article,'p',item.description)
  add(article,'p',item.organizer+' · Revisado el '+date(item.reviewed))
  function link(label:string,url:string) {
    const anchor=document.createElement('a')
    anchor.href=url
    anchor.textContent=label
    article.append(anchor,document.createElement('br'))
  }
  link('Cómo llegar','https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(item.address+', Temuco, Chile'))
  link('Fuente original',item.source)
  if(item.booking) link('Reserva o compra',item.booking)
  const share=add(article,'button','Compartir')
  share.onclick=async ()=>{
    if(navigator.share) await navigator.share({url:location.href,title:item.name})
    else {
      await navigator.clipboard.writeText(location.href)
      share.textContent='Enlace copiado'
    }
  }
  if(!dialog.open) dialog.showModal()
}
dialog.onclose=()=>history.replaceState(null,'',location.pathname)
document.querySelector<HTMLButtonElement>('#close')!.onclick=()=>dialog.close()
window.onhashchange=detail
buttons.forEach(b=>b.onclick=()=>{
  if(b.dataset.mode) {
    mode=b.dataset.mode
    form.reset()
  } else {
    period=b.dataset.day!
    form.querySelector<HTMLInputElement>('[name=date]')!.value=''
  }
  render()
})
form.oninput=e=>{
  if((e.target as HTMLInputElement).name==='date') period='custom'
  render()
}
form.onreset=()=>{period='today';queueMicrotask(render)}
form.onsubmit=e=>e.preventDefault()
fetch('/api/panoramas').then(response=>{
  if(!response.ok) throw Error()
  return response.json()
}).then(data=>{
  items=data
  for(const key of ['category','sector'] as const) {
    const select=form.querySelector<HTMLSelectElement>('[name='+key+']')!
    for(const name of [...new Set(items.map(i=>i[key]))].sort()) select.add(new Option(name,name))
  }
  render()
  detail()
}).catch(()=>status.textContent='No se pudo consultar la agenda. Vuelve a cargar la página.')
