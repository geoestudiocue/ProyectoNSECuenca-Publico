import { estado,responder } from '../../../lib/servidor'
export const dynamic='force-dynamic'
export async function GET(req){
 const previous=req.headers.get('if-none-match')?.match(/^"([a-f0-9]{32})"$/)?.[1]??null
 const response=await responder(()=>estado(previous))
 if(!response.ok)return response
 const {firma,items}=await response.json()
 const headers={'Cache-Control':'private, no-store',ETag:'"'+firma+'"'}
 return items===null?new Response(null,{status:304,headers}):Response.json(items,{headers})
}
