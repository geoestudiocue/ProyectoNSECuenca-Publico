import 'server-only'
import {createHmac,randomUUID,timingSafeEqual} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import pg from 'pg'

const env=process.env
const secret=env.TELEGRAM_WEBHOOK_SECRET
export const enabled=Boolean(env.VERCEL_ENV==='production' && secret && env.METRICAS_PASSWORD && env.METRICAS_USER && env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID)
const pool=enabled?new pg.Pool({
 host:env.PGHOST,port:Number(env.PGPORT||6543),database:env.PGDATABASE,
 user:env.METRICAS_USER,password:env.METRICAS_PASSWORD,
 ssl:{rejectUnauthorized:true,ca:readFileSync(join(process.cwd(),'lib/supabase.crt'),'utf8')},
 max:2,connectionTimeoutMillis:8000,idleTimeoutMillis:12000
}):null
pool?.on('error',()=>console.warn('Conexión de estadísticas interrumpida'))
const cookie='__Host-nse'
const sign=id=>createHmac('sha256',secret).update(id).digest('hex')
export function session(req){
 const value=req.cookies.get(cookie)?.value||''
 const [id,mac]=value.split('.')
 if(!/^[0-9a-f-]{36}$/.test(id)||!mac||!/^[a-f0-9]{64}$/.test(mac))return null
 return timingSafeEqual(Buffer.from(mac),Buffer.from(sign(id)))?id:null
}
export function setSession(headers,id=randomUUID()){
 headers.set('Set-Cookie',cookie+'='+id+'.'+sign(id)+'; Secure; HttpOnly; Path=/; Max-Age=1800; SameSite=Lax')
}
const day="(now() at time zone 'America/Guayaquil')::date"
const fmt=v=>Number(v||0).toLocaleString('de-DE')
export async function report(command=''){
 if(command==='/paises'||command==='/ciudades'){
  const label=command==='/paises'?'pais':"ciudad || ', ' || pais"
  const {rows}=await pool.query('SELECT '+label+' AS lugar,sum(cantidad) AS n FROM nse_metricas.visitas GROUP BY 1 ORDER BY 2 DESC,1 LIMIT 10')
  return 'Visitas por '+command.slice(1)+' · histórico\n'+(rows.map(r=>r.lugar+' · '+fmt(r.n)).join('\n')||'Sin visitas')
 }
 const {rows:[r]}=await pool.query(`SELECT sum(cantidad) FILTER (WHERE dia=${day}) AS hoy,
 sum(cantidad) FILTER (WHERE dia>=date_trunc('month',${day})) AS mes,
 sum(cantidad) AS total FROM nse_metricas.visitas`)
 return 'Hoy · '+fmt(r.hoy)+'\nEste mes · '+fmt(r.mes)+'\nTotal · '+fmt(r.total)
}
export async function send(text){
 const res=await fetch('https://api.telegram.org/bot'+env.TELEGRAM_BOT_TOKEN+'/sendMessage',{
 method:'POST',headers:{'Content-Type':'application/json'},
 body:JSON.stringify({chat_id:env.TELEGRAM_CHAT_ID,text}),signal:AbortSignal.timeout(8000),cache:'no-store'})
 if(!res.ok)throw Error('Telegram no disponible')
}
export async function record(req,id){
 const country=req.headers.get('x-vercel-ip-country')||''
 const pais=/^[A-Z]{2}$/.test(country)?country:'—'
 let ciudad=''
 try{ciudad=decodeURIComponent(req.headers.get('x-vercel-ip-city')||'').replace(/[\x00-\x1f]/g,' ').trim().slice(0,80)}catch{}
 ciudad||='Ciudad desconocida'
 const result=await pool.query('select nse_metricas.registrar($1,$2,$3) as nueva',[id,pais,ciudad])
 if(!result.rows[0].nueva)return
 const time=new Date().toLocaleString('es-EC',{timeZone:'America/Guayaquil'})
 const region=pais==='—'?'País desconocido':new Intl.DisplayNames(['es'],{type:'region'}).of(pais)
 try{await send('🌎 Nueva visita · Geoportal NSE Cuenca\n📍 '+ciudad+', '+region+' (aprox.)\n🕒 '+time+' · Ecuador\n\n'+await report())}
 catch{console.warn('Visita registrada sin confirmación de Telegram')}
}
