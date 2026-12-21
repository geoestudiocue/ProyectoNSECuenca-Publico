import { createHmac } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import pg from 'pg'
import { after } from 'next/server'
import { session, send } from '../../../lib/metricas'

const env=process.env
const pool=env.ENCUESTA_USER && env.ENCUESTA_PASSWORD ? new pg.Pool({
 host:env.PGHOST,port:Number(env.PGPORT||6543),database:env.PGDATABASE,
 user:env.ENCUESTA_USER,password:env.ENCUESTA_PASSWORD,
 ssl:{rejectUnauthorized:true,ca:readFileSync(join(process.cwd(),'lib/supabase.crt'),'utf8')},
 max:2,connectionTimeoutMillis:8000,idleTimeoutMillis:12000,query_timeout:10000
}):null
pool?.on('error',()=>console.warn('Conexión de encuesta interrumpida'))
const needs=new Set(['Vialidad','Salud','Educación','Seguridad','Empleo','Transporte','Espacios recreativos'])
function valid(d){
 return d && typeof d.id==='string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(d.id)
 && Number.isSafeInteger(d.gid) && typeof d.codigo==='string' && d.codigo.length===12
 && ['Muy favorable','Favorable','Regular','Desfavorable','Muy desfavorable'].includes(d.economia)
 && ['Alta','Media','Baja'].includes(d.seguridad)
 && Array.isArray(d.necesidades) && d.necesidades.length>0 && d.necesidades.length<=7
 && d.necesidades.every(n=>needs.has(n)) && new Set(d.necesidades).size===d.necesidades.length
 && typeof d.observaciones==='string' && d.observaciones.length<=1000 && !d.observaciones.includes('\0')
}
const reply=(status,code)=>Response.json({code},{status,headers:{'Cache-Control':'no-store'}})
export async function POST(req){
 if(!pool||!env.TELEGRAM_WEBHOOK_SECRET)return reply(503,'offline')
 if(req.headers.get('origin')!=='https://'+req.headers.get('host'))return reply(403,'origin')
 const key=session(req)
 if(!key)return reply(401,'session')
 if(req.headers.get('content-type')!=='application/json'||Number(req.headers.get('content-length'))>8192)return reply(400,'invalid')
 const d=await req.json().catch(()=>null)
 if(!valid(d))return reply(400,'invalid')
 const hash=createHmac('sha256',env.ENCUESTA_PASSWORD).update(key).digest('hex')
 try{
  const {rows:[{result}]}=await pool.query('SELECT nse_encuestas.registrar_alerta($1,$2,$3,$4,$5,$6,$7,$8) AS result',
   [d.id,d.gid,d.codigo,d.economia,d.seguridad,d.necesidades,d.observaciones.trim(),hash])
  if(result==='repeat')return reply(200,'ok')
  if(result==='ok' && env.VERCEL_ENV==='production'){
   const message=[
    '📋 Nueva encuesta · Cuenca',
    '📍 Sector '+d.codigo,
    'Economía · '+d.economia,
    'Seguridad · '+d.seguridad,
    'Necesidades · '+d.necesidades.join(', ')
   ].join('\n')
   after(async()=>{
    try{await send(message)}
    catch{console.warn('Encuesta registrada sin confirmación de Telegram')}
   })
  }
  return reply(({ok:200,duplicate:409,sector:409,limit:429})[result]||400,result)
 }catch{return reply(503,'offline')}
}
export async function GET(req){
 const params=new URL(req.url).searchParams
 const gid=Number(params.get('gid')),codigo=params.get('codigo')
 if(!Number.isInteger(gid)||gid<1||gid>2147483647||!/^\d{12}$/.test(codigo))return reply(400,'invalid')
 if(!pool)return reply(503,'offline')
 try{
  const {rows}=await pool.query('SELECT nse_encuestas.resumen($1,$2) AS data',[gid,codigo])
  return Response.json(rows[0].data,{headers:{'Cache-Control':'no-store'}})
 }catch{return reply(503,'offline')}
}
