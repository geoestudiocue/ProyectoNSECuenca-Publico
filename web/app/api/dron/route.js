const mapUrl='https://api.ellipsis-drive.com/v3/ogc/wms/953c95df-65d1-481a-8533-01af7f61b2e8?service=WMS&request=GetMap&version=1.3.0&layers=240860be-a86a-4ffb-bb94-52155265c34a_7b08c308-b5e3-4ba7-b9c1-cc72b29aea3b&styles=&crs=EPSG:3857&bbox=-8796561.89724656,-324384.7093577095,-8796338.145070065,-324097.2899247188&width=768&height=987&format=image/png&transparent=true'
const unavailable=()=>new Response(null,{status:503,headers:{'Cache-Control':'no-store'}})

export async function GET(){
 const token=process.env.ELLIPSIS_TOKEN
 if(!token)return unavailable()
 try{
  const response=await fetch(mapUrl+'&token='+encodeURIComponent(token),{
   cache:'no-store',redirect:'error',signal:AbortSignal.timeout(20000)
  })
  if(!response.ok||!response.headers.get('content-type')?.startsWith('image/png'))return unavailable()
  const bytes=Buffer.from(await response.arrayBuffer())
  if(bytes.length<24||bytes.readUInt32BE(0)!==0x89504e47||
     bytes.readUInt32BE(16)!==768||bytes.readUInt32BE(20)!==987)return unavailable()
  return new Response(bytes,{headers:{
   'Content-Type':'image/png','X-Content-Type-Options':'nosniff',
   'Cache-Control':'public, max-age=300, s-maxage=900, stale-while-revalidate=60'
  }})
 }catch{return unavailable()}
}
