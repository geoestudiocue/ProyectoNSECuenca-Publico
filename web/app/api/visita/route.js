import {enabled,session,setSession,record} from '../../../lib/metricas'
export async function POST(req){
 if(!enabled)return new Response(null,{status:204})
 if(req.headers.get('origin')!=='https://'+req.headers.get('host')||/bot|crawler|spider|preview|headless/i.test(req.headers.get('user-agent')||''))return new Response(null,{status:403})
 const id=session(req)
 if(!id)return new Response(null,{status:401})
 try{
  await record(req,id)
  const headers=new Headers({'Cache-Control':'no-store'})
  setSession(headers,id)
  return new Response(null,{status:204,headers})
 }catch{return new Response(null,{status:503})}
}
