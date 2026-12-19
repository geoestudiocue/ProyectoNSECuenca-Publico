import {enabled,report,send} from '../../../lib/metricas'
export async function POST(req){
 if(!enabled||req.headers.get('x-telegram-bot-api-secret-token')!==process.env.TELEGRAM_WEBHOOK_SECRET)return new Response(null,{status:403})
 const m=(await req.json().catch(()=>null))?.message
 const owner=process.env.TELEGRAM_CHAT_ID
 if(m?.chat?.type!=='private'||String(m.chat.id)!==owner||String(m.from?.id)!==owner)return new Response(null,{status:204})
 const cmd=m.text?.split(/\s|@/)[0]
 try{
  if(['/hoy','/mes','/total','/reporte','/paises','/ciudades','/estado'].includes(cmd))
   await send('Geoportal NSE Cuenca · '+(cmd==='/estado'?'contador operativo':'estadísticas')+'\n'+await report(cmd))
  else if(cmd==='/start'||cmd==='/ayuda')await send('Visitas de Cuenca\n/hoy  /mes  /total  /reporte\n/paises  /ciudades  /estado')
  return new Response(null,{status:204})
 }catch{return new Response(null,{status:503})}
}
