import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {enabled,session,setSession} from '../lib/metricas'
export const dynamic='force-dynamic'
export function GET(req){
  const headers=new Headers({'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store'})
  if(enabled)setSession(headers,session(req)||undefined)
  return new Response(readFileSync(join(process.cwd(),'visor.html'),'utf8'),{headers})
}
