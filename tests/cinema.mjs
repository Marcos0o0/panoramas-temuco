import {writeFileSync} from 'node:fs'
import {parse} from 'node-html-parser'

const source='https://vamosalcine.tri.cl/cartelera/temuco/hoy/'
const response=await fetch(source,{signal:AbortSignal.timeout(20000)})
if(!response.ok) throw Error('Cartelera inaccesible')
const page=parse(await response.text())
const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Santiago'}).format(new Date())
const date=page.text.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0]
if(date!==today) throw Error('Cartelera fuera de fecha: '+date)
let cinema='', film=''
const drafts=[]
for(const el of page.querySelectorAll('h2,h3,a')) {
  const value=el.text.trim()
  if(el.tagName==='H2') {
    cinema=value
    film=''
  } else if(el.tagName==='H3') film=value
  else if(cinema && film && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) {
    const link=el.getAttribute('href')
    if(!link?.startsWith('https://')) continue
    drafts.push({cinema,film,date,start:value,booking:link,source})
  }
}
if(!drafts.length) throw Error('No se identificaron funciones')
writeFileSync('drafts/cine-'+today+'.json',JSON.stringify(drafts,null,2),{flag:'wx'})
console.log(drafts.length+' funciones pendientes de revisión')
