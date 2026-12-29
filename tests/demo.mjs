import {writeFileSync} from 'node:fs'
const today = new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Santiago'}).format(new Date())
const day = new Date(today).getUTCDay()
const date = n => new Date(Date.parse(today)+n*86400000).toISOString().slice(0,10)
const weekend = day===0?0:6-day
const demo = {
  sector:'Centro',address:'Dirección ficticia',source:'https://example.org/',
  reviewed:today,description:'Ejemplo para pruebas locales.',organizer:'Demostración',
  family:true,indoor:false,price:0
}
export const items = [
  {...demo,id:'feria',name:'Feria de juegos · Demo',category:'Feria',
    sessions:[{date:date(weekend),start:'11:00'},{date:date(weekend+1),start:'15:00'}]},
  {...demo,id:'cine',name:'Cine del sur · Demo',category:'Cine',price:null,indoor:true,
    sessions:[{date:today,start:'18:00'},{date:today,start:'20:30'}]},
  {...demo,id:'paseo',name:'Paseo por el centro · Demo',category:'Recorrido',price:null,sessions:null}
]
writeFileSync('data/demo.json',JSON.stringify(items,null,2))
