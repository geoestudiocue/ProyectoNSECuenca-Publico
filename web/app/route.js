import {readFileSync} from 'node:fs'
import {join} from 'node:path'
export const dynamic='force-dynamic'
export function GET(){
  return new Response(readFileSync(join(process.cwd(),'visor.html'),'utf8'),{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})
}
