const $=id=>document.getElementById(id), fmt=n=>n.toLocaleString('de-DE')
const grades=['Alto','Medio alto','Medio','Medio bajo','Bajo'], colors=['#163d73','#087e88','#5bc69c','#ffcf68','#e66c3a']
const map=L.map('map',{zoomControl:false,preferCanvas:true,zoomAnimation:false,maxZoom:19,minZoom:7})
L.control.zoom({position:'bottomleft'}).addTo(map)
L.control.scale({imperial:false,position:'bottomleft'}).addTo(map)
const layout=matchMedia('(max-width:760px),(max-width:1024px) and (max-height:540px)')
let mobile=layout.matches
function drawer(open){
 $('drawer').classList.toggle('open',open)
 $('layers').setAttribute('aria-expanded',String(open))
}
$('layers').onclick=()=>drawer(!$('drawer').classList.contains('open'))
$('map').addEventListener('pointerdown',()=>{if(mobile)drawer(false)})
$('layers').addEventListener('keydown',e=>{if(e.key==='Escape')drawer(false)})
function compact(v){
 $('panel').classList.toggle('compact',v)
 $('toggleInfo').setAttribute('aria-expanded',String(!v))
}
$('toggleInfo').onclick=()=>compact(!$('panel').classList.contains('compact'))
$('dismiss').onclick=()=>mode(false)
new ResizeObserver(()=>map.invalidateSize({animate:false,pan:true})).observe($('map'))
const statusObserver=new MutationObserver(()=>{
 $('loading').textContent=$('sync').textContent
 $('loading').hidden=!!rows.length||$('sync').textContent.startsWith('●')
})
statusObserver.observe($('sync'),{childList:true})
layout.addEventListener('change',e=>{
 const selected=chosen
 if(!e.matches){if(fix&&pos===fix.point)mode(false);forgetLocation()}
 mobile=e.matches
 drawer(false)
 map.closePopup()
 $('panel').hidden=!scan
 if(selected){
  chosen=selected
  showPopup(popupPoint)
 }
 if(scan){pin(mobile);draw()}
})
let active=[],filter=-1,scan=false,locked=false,pos,frame,chosen
const fill=i=>({fillColor:colors[i],fillOpacity:$('opacity').value/100*(filter<0||i===filter?1:.09),weight:.65,color:'#263f49',opacity:.65})
const all=L.featureGroup().addTo(map)
let rows=[],byId=new Map(),popupPoint
map.setView([-2.9,-79.01],12)
function prepare(feature){
 const {id,geometry,properties:p}=feature
 // Admite también las etiquetas históricas durante la migración.
 const name=String(p.nse).trim().replace(/^.*\(([^()]+)\)$/,'$1').toLowerCase()
 const grade=grades.findIndex(label=>label.toLowerCase()===name)
 if(grade<0||!geometry||!geometry.coordinates.length)throw Error('sector '+id)
 const r=[p.sec,p.nom_par,p.anio,grade,p.cifras.map(n=>n??0),geometry.coordinates]
 r.id=id;r.version=p.v
 const shape=r[5].map(poly=>poly.map(ring=>ring.map(([x,y])=>[y,x])))
 r.layer=L.polygon(shape,{...fill(r[3]),smoothFactor:.55,interactive:false})
 const b=r.layer.getBounds()
 r.box=[b.getWest(),b.getSouth(),b.getEast(),b.getNorth()]
 return r
}
function fit(){if(rows.length&&!fix)map.fitBounds(all.getBounds(),{paddingTopLeft:mobile?[10,12]:[290,16],paddingBottomRight:[12,30],animate:false})}
$('city').onclick=()=>{forgetLocation();drawer(false);map.setView([-2.9,-79.01],14);if(mobile&&scan){pos=map.getCenter();draw()}}
$('reset').onclick=()=>{forgetLocation();mode(false);filter=-1;refresh();fit()}
function refresh(){
 rows.forEach(r=>r.layer.setStyle(fill(r[3])))
 for(const [i,b] of [...$('legend').children].entries())b.classList.toggle('on',filter===i)
 if(scan)outline(active);else if(chosen)outline([chosen])
}
$('opacity').oninput=refresh
grades.forEach((g,i)=>{
 const b=document.createElement('button')
 b.innerHTML='<i style="background:'+colors[i]+'"></i>'+g+'<b>'+rows.filter(r=>r[3]===i).length+'</b>'
 b.onclick=()=>{filter=filter===i?-1:i;refresh()}
 $('legend').append(b)
})
const osm=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'})
const esri=name=>L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/'+name+'/MapServer/tile/{z}/{y}/{x}',{maxNativeZoom:18,maxZoom:19,attribution:'Esri, Maxar, Earthstar Geographics, GIS User Community'})
const imagery=esri('World_Imagery'),ref=esri('Reference/World_Boundaries_and_Places'),roads=esri('Reference/World_Transportation')
const unproject=(x,y)=>L.CRS.EPSG3857.unproject(L.point(x,y))
const footprint=L.latLngBounds(
 unproject(-8796561.89724656,-324384.7093577095),
 unproject(-8796338.145070065,-324097.2899247188)
)
map.createPane('dronePane').style.zIndex=350
map.getPane('dronePane').style.pointerEvents='none'
const drone=L.imageOverlay('/api/dron',footprint,{pane:'dronePane',attribution:'ImagenDron · Ellipsis Drive'})
drone.on('error',()=>{
 if(!map.hasLayer(drone))return
 $('warning').hidden=false
 $('warning').textContent='No se pudo cargar la imagen del dron. Pulsa Ver cobertura para reintentar.'
})
drone.on('load',()=>{if(map.hasLayer(drone))$('warning').hidden=true})
function focusDrone(){
 forgetLocation()
 mode(false)
 map.invalidateSize({animate:false})
 map.fitBounds(footprint,{paddingTopLeft:mobile?[14,20]:[300,24],paddingBottomRight:mobile?[14,85]:[28,40],animate:false})
}
$('droneFocus').onclick=()=>{
 if(drone.getElement()?.complete && drone.getElement().naturalWidth===0)drone.setUrl('/api/dron')
 focusDrone()
}
const bases={osm:[osm],sat:[imagery,roads,ref],drone:[drone],none:[]}
for(const layer of [...bases.osm,...bases.sat])layer.on('tileerror',()=>{if(map.hasLayer(layer)){$('warning').hidden=false;$('warning').textContent='Fondo incompleto. Revisa internet o cambia de fondo.'}})
$('base').onchange=()=>{
 Object.values(bases).flat().forEach(l=>map.removeLayer(l))
 $('warning').hidden=true
 bases[$('base').value].forEach(l=>l.addTo(map))
 const aerial=$('base').value==='drone'
 $('droneFocus').hidden=!aerial
 if(aerial)$('droneFocus').onclick()
 $('opacity').value=aerial?12:$('base').value==='none'?78:43
 refresh()
}
function summary(items,single=false){
 const v=Array(8).fill(0)
 for(const r of items)r[4].forEach((n,i)=>v[i]+=n)
 const h=v.slice(0,5),total=h.reduce((a,b)=>a+b),max=Math.max(...h)
 const winners=grades.filter((_,i)=>single?i===items[0][3]:h[i]===max)
 let title=total?winners.join(' / '):'Sin hogares'
 return '<div class="hero"><small>Nivel socioeconómico que predomina</small>'+title+'</div>'+
 (!total&&single?'<p>La fuente registra '+grades[items[0][3]]+', sin hogares observados.</p>':'')+
 '<strong>Hogares · '+fmt(total)+'</strong>'+h.map((n,i)=>'<div class="stat">'+grades[i]+'<div class="bar"><i style="background:'+colors[i]+';width:'+100*n/(max||1)+'%"></i></div><b>'+fmt(n)+'</b></div>').join('')+
 '<hr><div class="pop">'+['Hombres','Mujeres','Población'].map((s,i)=>'<span>'+s+'<strong>'+fmt(v[i+5])+'</strong></span>').join('')+'</div>'
}
// Local tangent plane in metres. Test ring crossings and nearest point on each edge.
function nearby(p,radius){
 const sy=6371000*Math.PI/180,sx=sy*Math.cos(p.lat*Math.PI/180)
 const dx=radius/sx,dy=radius/sy
 return rows.filter(r=>{
  const [w,s,e,n]=r.box
  if(w>p.lng+dx||e<p.lng-dx||s>p.lat+dy||n<p.lat-dy)return false
  return r[5].some(poly=>{
   let inside=false
   for(const ring of poly){
    let x=(ring[0][0]-p.lng)*sx,y=(ring[0][1]-p.lat)*sy
    for(let j=1;j<ring.length;j++){
     const u=(ring[j][0]-p.lng)*sx,v=(ring[j][1]-p.lat)*sy,a=u-x,b=v-y
     if((y>0)!==(v>0)&&x-y*a/b>0)inside=!inside
     const t=Math.max(0,Math.min(1,-(x*a+y*b)/(a*a+b*b||1)))
     if((x+t*a)**2+(y+t*b)**2<=radius*radius)return true
     x=u;y=v
    }
   }
   return inside
  })
 })
}
const circle=L.circle([0,0],{interactive:false,color:'#5522ad',weight:2,dashArray:'7 5',fillOpacity:.07,pane:'markerPane',renderer:L.svg({pane:'markerPane'})})
function outline(list){for(const r of list)r.layer.setStyle({color:'#9e0e87',weight:2.5,opacity:1})}
function clearSelection(){
 for(const r of active)r.layer.setStyle(fill(r[3]))
 active=[]
 if(chosen)chosen.layer.setStyle(fill(chosen[3]))
 chosen=null
}
// Una lectura por toque. Las coordenadas permanecen en memoria en esta pestaña.
let fix=null, requestId=0, gpsLayers=null
function geoNotice(text,canAnalyze=false){
 $('geo').hidden=false
 $('geoText').textContent=text
 $('useHere').hidden=!canAnalyze
}
function forgetLocation(){
 requestId++
 if(gpsLayers)gpsLayers.remove()
 gpsLayers=null
 fix=null
 $('locate').disabled=false
 $('locate').classList.remove('found')
 $('geo').hidden=true
 $('geoText').textContent=''
}
function locationStatus(){
 if(!fix||$('locate').disabled)return
 const centered=scan&&pos===fix.point
 const precision='Precisión aprox. '+fmt(Math.ceil(fix.accuracy))+' m'
 const warning=centered&&fix.accuracy>circle.getRadius()?' · El margen de error supera el radio.':''
 const outside=rows.length&&!nearby(fix.point,0).length
 geoNotice((outside?'Fuera de los sectores. ':'')+precision+warning,!centered)
}
function frameLocation(){
 if(!fix)return
 map.invalidateSize({animate:false})
 const r=scan&&pos===fix.point?circle.getRadius():500
 const zoom=map.getBoundsZoom(fix.point.toBounds(r*2),false,[42,42])
 map.setView(fix.point,Math.max(7,Math.min(18,zoom)),{animate:false})
}
function useLocation(){
 if(!fix)return
 mode(true,fix.point)
 requestAnimationFrame(frameLocation)
}
$('useHere').onclick=useLocation
$('clearGeo').onclick=()=>{
 const centered=fix&&scan&&pos===fix.point
 forgetLocation()
 if(centered)mode(false)
}
$('locate').onclick=()=>{
 drawer(false)
 const resumeRadio=scan
 if(scan&&fix&&pos===fix.point)mode(false)
 forgetLocation()
 const current=requestId
 if(!window.isSecureContext||!navigator.geolocation){
  geoNotice('Ubicación no disponible. Abre el sitio por HTTPS o selecciona el punto a mano.')
  return
 }
 $('locate').disabled=true
 geoNotice('Buscando tu ubicación…')
 function failed(error){
  if(current!==requestId)return
  $('locate').disabled=false
  geoNotice(error.code===1?'Permite la ubicación en los ajustes del sitio y vuelve a tocar Ubicarme.':
   error.code===3?'La ubicación tardó demasiado. Vuelve a intentarlo.':
   'No se pudo obtener la ubicación. Revisa si está activada en el celular.')
 }
 function located({coords}){
  if(current!==requestId)return
  $('locate').disabled=false
  const point=L.latLng(coords.latitude,coords.longitude)
  fix={point,accuracy:coords.accuracy}
  $('locate').classList.add('found')
  gpsLayers=L.layerGroup([
   L.circle(point,{radius:fix.accuracy,color:'#1967d2',weight:1,fillOpacity:.10,interactive:false}),
   L.circleMarker(point,{pane:'markerPane',renderer:circle.options.renderer,radius:8,weight:3,color:'white',fillColor:'#0966ec',fillOpacity:1,interactive:false})
  ]).addTo(map)
  if(scan||resumeRadio)useLocation()
  else{mode(false);locationStatus();requestAnimationFrame(frameLocation)}
 }
 try{navigator.geolocation.getCurrentPosition(located,failed,{enableHighAccuracy:true,timeout:15000,maximumAge:0})}
 catch{failed({code:2})}
}
function draw(){
 frame=null;if(!scan)return
 const m=Math.max(10,Math.min(50000,Number($('radius').value)||500))
 circle.setLatLng(pos).setRadius(m).addTo(map)
 locationStatus()
 const list=nearby(pos,m)
 if(list.length!==active.length||list.some((r,i)=>active[i]!==r)){clearSelection();active=list;outline(active)}
 $('caption').textContent=fmt(m)+' m · '+list.length+(list.length===1?' sector':' sectores')
 $('detailsBody').innerHTML='<small>Radio · '+fmt(m)+' m</small><h2>'+fmt(list.length)+' sectores intersectados</h2>'+
 (!rows.length?'<p>Esperando datos de sectores…</p>':list.length?summary(list):'<p>Sin sectores en esta ubicación.</p>')+
 '<p>Suma de sectores completos que tocan el círculo. Incluye hogares y personas fuera del radio. Predomina el estrato con más hogares.</p>'
}
function pin(v){locked=v;$('pin').textContent=v?'Liberar':'Fijar'}
function sectorPanel(open){
 $('panel').classList.toggle('sectorOpen',open)
 $('surveyButton').hidden=!open
 $('panel').hidden=!open
}
function mode(v,center){
 sectorPanel(false)
 drawer(false);compact(false);map.closePopup();clearSelection();scan=v;pin(v&&mobile)
 $('map').classList.toggle('scan',v)
 $('single').classList.toggle('on',!v);$('scan').classList.toggle('on',v)
 $('tools').hidden=$('panel').hidden=!v
 if(v){pos=center||map.getCenter();draw()}else{pos=null;circle.remove();locationStatus()}
}
$('scan').onclick=()=>fix?useLocation():mode(true);$('single').onclick=()=>mode(false)
$('pin').onclick=()=>pin(!locked)
$('radius').oninput=()=>{if($('radius').value)draw()}
$('radius').onchange=()=>{$('radius').value=circle.getRadius();if(fix&&pos===fix.point)frameLocation()}
map.on('mousemove',e=>{if(scan&&!locked&&!mobile){pos=e.latlng;if(!frame)frame=requestAnimationFrame(draw)}})
map.on('popupclose',()=>{if(!scan)clearSelection()})
map.on('click',e=>{
 if(mobile&&$('drawer').classList.contains('open')){drawer(false);return}
 if(scan){if(!locked||mobile){pos=e.latlng;draw()}pin(mobile||!locked);return}
 map.closePopup();clearSelection()
 sectorPanel(false);compact(false)
 chosen=nearby(e.latlng,0)[0]
 if(!chosen)return
 showPopup(e.latlng)
})
function showPopup(point){
 popupPoint=point
 outline([chosen])
 const node=document.createElement('div')
 node.innerHTML='<small></small><h2></h2>'+summary([chosen],true)
 node.querySelector('small').textContent='Sector '+chosen[0]+' · '+chosen[2]
 node.querySelector('h2').textContent=chosen[1]
 sectorPanel(true)
 mountResults(node,chosen)
 $('toggleInfo').setAttribute('aria-label','Ampliar o reducir ficha')
 if(mobile){
  $('caption').textContent=chosen[1]+' · '+grades[chosen[3]]+' · '+fmt(chosen[4][7])+' hab.'
  $('detailsBody').replaceChildren(node)
  $('detailsBody').scrollTop=0
  $('panel').hidden=false
  requestAnimationFrame(()=>{
   map.invalidateSize({animate:false})
   map.panInside(point,{padding:[24,24],animate:false})
  })
  return
 }
 $('detailsBody').replaceChildren(node)
 $('panel').scrollTop=0
 requestAnimationFrame(()=>{
  if(!chosen||mobile)return
  map.invalidateSize({animate:false})
  const left=Math.ceil(document.querySelector('aside').getBoundingClientRect().right)+12
  map.panInside(point,{paddingTopLeft:[left,24],paddingBottomRight:[24,24],animate:false})
 })
}

const survey=$('survey'),form=$('surveyForm'),feedback=$('surveyStatus')
let target=null,sending=false
$('surveyButton').onclick=()=>{
 if(!chosen||scan)return
 target={id:crypto.randomUUID(),gid:chosen.id,codigo:chosen[0]}
 form.reset()
 $('questions').hidden=false
 $('surveyLocation').textContent=chosen[1]+' · Sector '+target.codigo
 feedback.textContent=''
 feedback.className=''
 $('submitSurvey').hidden=false
 $('cancelSurvey').textContent='Cancelar'
 survey.showModal()
 survey.scrollTop=0
}
$('cancelSurvey').onclick=()=>survey.close()
survey.addEventListener('cancel',e=>{if(sending)e.preventDefault()})
form.onsubmit=async e=>{
 e.preventDefault()
 if(sending||!target)return
 const data=new FormData(form)
 const needs=data.getAll('necesidades')
 if(!needs.length){
  feedback.textContent='Elige al menos una necesidad del sector.'
  form.querySelector('input').focus()
  return
 }
 const payload={...target,economia:data.get('economia'),seguridad:data.get('seguridad'),necesidades:needs,observaciones:data.get('observaciones')}
 sending=true
 for(const id of ['questions','submitSurvey','cancelSurvey'])$(id).disabled=true
 feedback.textContent='Enviando…'
 try{
  const post=()=>fetch('/api/encuesta',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(15000)})
  let response=await post()
  if(response.status===401){
   await fetch('/',{cache:'no-store',signal:AbortSignal.timeout(10000)})
   response=await post()
  }
  const {code}=await response.json()
  if(code==='ok'||code==='duplicate'){
   feedback.textContent=code==='ok'?'Gracias. Tu respuesta quedó registrada.':'Ya registraste una respuesta para este sector en esta sesión.'
   feedback.className='done'
   if(chosen?.id===target.gid)refreshResults(true)
   $('questions').hidden=true
   $('submitSurvey').hidden=true
   $('cancelSurvey').textContent='Cerrar'
   target=null
  }else{
   feedback.textContent=({sector:'El sector cambió. Vuelve a seleccionarlo.',limit:'Has alcanzado el límite temporal de respuestas.',invalid:'Revisa las opciones seleccionadas.',session:'Permite las cookies del sitio para enviar.'})[code]||'No se pudo guardar. Intenta nuevamente.'
  }
 }catch{feedback.textContent='No se pudo confirmar el envío. Reintenta sin cerrar la encuesta.'}
 finally{
  sending=false
  for(const id of ['questions','submitSurvey','cancelSurvey'])$(id).disabled=false
  feedback.scrollIntoView({block:'nearest'})
 }
}

function applySnapshot(next){
 const first=!rows.length,selected=chosen?.id
 if(chosen){map.closePopup();if(!next.has(selected))sectorPanel(false)}
 clearSelection()
 for(const r of rows)if(next.get(r.id)!==r)all.removeLayer(r.layer)
 for(const r of next.values())if(byId.get(r.id)!==r)r.layer.setStyle(fill(r[3])).addTo(all)
 byId=next
 rows=[...next.values()]
 for(const [i,b] of [...$('legend').children].entries())b.querySelector('b').textContent=rows.filter(r=>r[3]===i).length
 $('count').textContent=fmt(rows.length)+' sectores · '+[...new Set(rows.map(r=>r[2]))].sort().join(' y ')
 if(first&&$('base')?.value!=='drone')fit()
 if(mobile&&!scan)locationStatus()
 if(scan)draw()
 else if(next.has(selected)){chosen=next.get(selected);showPopup(popupPoint)}
}
async function request(url,etag){
 const res=await fetch(url,{cache:'no-store',headers:etag?{'If-None-Match':etag}:{},signal:AbortSignal.timeout(30000)})
 if(res.status===304)return null
 if(!res.ok)throw Error('HTTP '+res.status)
 return {data:await res.json(),tag:res.headers.get('etag')}
}
let tag='',busy=false,timer
async function sync(){
 if(busy)return
 clearTimeout(timer)
 if(document.hidden)return
 busy=true
 let delay=30000
 try{
  const result=await request('/api/estado',tag)
  if(result){
   const manifest=new Map(result.data)
   const pending=[...manifest.keys()].filter(id=>byId.get(id)?.version!==manifest.get(id))
   const loaded=new Map()
   let cursor=0
   async function worker(){
    while(cursor<pending.length){
     const ids=pending.slice(cursor,cursor+=40)
     const {data}=await request('/api/capas/sector?ids='+ids.join(','))
     for(const f of data.features)loaded.set(f.id,prepare(f))
     $('sync').textContent='Actualizando · '+loaded.size+' de '+pending.length
    }
   }
   const work=await Promise.allSettled([worker(),worker(),worker()])
   if(work.some(w=>w.status==='rejected'))throw Error('Error de descarga o geometría')
   const next=new Map()
   for(const [id,v] of manifest){
    const r=loaded.get(id)||byId.get(id)
    if(!r||r.version!==v)throw Error('Edición simultánea')
    next.set(id,r)
   }
   applySnapshot(next)
   tag=result.tag
  }
  $('sync').textContent='● Supabase · '+new Date().toLocaleTimeString('es-EC')
 }catch(e){
  console.warn(e.message)
  $('sync').textContent='Sin actualizar · reintentando en 5 s'
  delay=5000
 }finally{
  busy=false
  timer=setTimeout(sync,delay)
 }
}
document.addEventListener('visibilitychange',sync)
sync()

// Una visita por sesión visible. La sincronización del mapa no cuenta como actividad.
if(location.protocol==='https:'){
 let last=0
 async function activity(){
  if(document.hidden||Date.now()-last<300000)return
  last=Date.now()
  try{
   const ping=()=>fetch('/api/visita',{method:'POST',cache:'no-store',keepalive:true})
   const response=await ping()
   if(response.status===401){
    await fetch('/',{cache:'no-store'})
    await ping()
   }
  }catch{}
 }
 document.addEventListener('visibilitychange',activity)
 for(const type of ['pointerdown','keydown','wheel'])document.addEventListener(type,activity,{passive:true})
 activity()
}


let refreshResults=()=>{}
function mountResults(node,row){
 const box=document.createElement('details')
 box.className='poll'
 box.open=!mobile
 box.innerHTML='<summary>Encuestas del sector <span>…</span></summary><div></div><p role="status">Consultando resultados…</p>'
 node.append(box)
 const badge=box.querySelector('span'),body=box.querySelector('div'),status=box.querySelector('p')
 const url='/api/encuesta?'+new URLSearchParams({gid:row.id,codigo:row[0]})
 let last='',timer,controller
 const current=()=>chosen===row&&box.isConnected&&!scan
 async function update(reveal=false){
  clearTimeout(timer)
  controller?.abort()
  if(!current())return
  if(reveal)box.open=true
  const request=new AbortController()
  controller=request
  try{
   if(document.hidden)return
   const res=await fetch(url,{cache:'no-store',signal:AbortSignal.any([request.signal,AbortSignal.timeout(10000)])})
   if(!res.ok)throw Error()
   const data=await res.json()
   if(!current()||request.signal.aborted)return
   const key=JSON.stringify(data)
   status.textContent=data.total?'':'Todavía no hay respuestas. Puedes participar con el botón Encuesta.'
   if(last!==key){
    badge.textContent=fmt(data.total)+(data.total===1?' respuesta':' respuestas')
    body.replaceChildren()
    if(data.total){
     const group=(title,counts,labels)=>{
      const h=document.createElement('h4')
      h.textContent=title
      body.append(h)
      for(const label of labels){
       const n=counts[label]||0,percent=100*n/data.total
       const bar=document.createElement('div')
       bar.className='vote'
       bar.innerHTML='<span></span><strong></strong><i><em></em></i>'
       bar.querySelector('span').textContent=label
       bar.querySelector('strong').textContent=fmt(n)+' · '+Math.round(percent)+' %'
       bar.querySelector('em').style.width=percent+'%'
       body.append(bar)
      }
     }
     group('Situación económica',data.economia,['Muy favorable','Favorable','Regular','Desfavorable','Muy desfavorable'])
     group('Seguridad',data.seguridad,['Alta','Media','Baja'])
     group('Necesidades · selección múltiple',data.necesidades,Object.keys(data.necesidades).sort((a,b)=>data.necesidades[b]-data.necesidades[a]))
     const note=document.createElement('p')
     note.textContent='Porcentaje de encuestas que mencionan cada necesidad. La suma puede superar el 100 %.'
     body.append(note)
    }
    last=key
   }
   if(reveal)box.scrollIntoView({block:'start'})
  }catch{
   if(!request.signal.aborted)status.textContent='No se pudo actualizar. Reintentando…'
  }finally{
   if(current()&&!request.signal.aborted)timer=setTimeout(update,5000)
  }
 }
 refreshResults=update
 queueMicrotask(update)
}
