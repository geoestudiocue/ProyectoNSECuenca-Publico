import { sectores,responder } from '../../../../lib/servidor'
export const dynamic='force-dynamic'
export function GET(req){
  const input=new URL(req.url).searchParams.get('ids')||''
  if(!/^-?\d{1,10}(,-?\d{1,10}){0,39}$/.test(input))return new Response(null,{status:400})
  const ids=input.split(',').map(Number)
  if(ids.some(id=>id>2147483647||id< -2147483648))return new Response(null,{status:400})
  return responder(()=>sectores(ids))
}
