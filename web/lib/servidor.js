import "server-only"
import pg from 'pg'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'

const pool = new pg.Pool({
  host:process.env.PGHOST, port:Number(process.env.PGPORT||6543),
  user:process.env.PGUSER, password:process.env.PGPASSWORD,
  database:process.env.PGDATABASE||'postgres', ssl:{rejectUnauthorized:true,ca:readFileSync(join(process.cwd(),'lib/supabase.crt'),'utf8')},
  max:4, connectionTimeoutMillis:12000, idleTimeoutMillis:20000
})
pool.on('error',err=>console.warn('Conexión inactiva',err.code))
async function read(sql,values=[]){
  if(!process.env.PGHOST || !process.env.PGPASSWORD) throw Error('Configuración incompleta')
  const client=await pool.connect()
  try{
    await client.query('BEGIN READ ONLY')
    await client.query("SET LOCAL statement_timeout='20s'")
    const result=await client.query(sql,values)
    await client.query('COMMIT')
    return result.rows
  }catch(error){
    await client.query('ROLLBACK').catch(()=>{})
    throw error
  }finally{client.release()}
}

// Una versión opaca por fila permite detectar ediciones, altas y bajas.
const version="md5(gid::text || ':' || xmin::text || ':' || ctid::text)"
export async function estado(previous){
  // Solo se transfiere el inventario cuando cambia la huella de la capa.
  const [result]=await read(`WITH versiones AS MATERIALIZED (
    SELECT gid,${version} AS v FROM public.sector
  ), resumen AS (
    SELECT md5(coalesce(string_agg(v,'' ORDER BY gid),'')) AS firma FROM versiones
  )
  SELECT firma,CASE WHEN firma IS DISTINCT FROM $1::text THEN
    (SELECT coalesce(json_agg(json_build_array(gid,v) ORDER BY gid),'[]') FROM versiones)
    END AS items FROM resumen`,[previous])
  return result
}

export async function sectores(ids){
  const data=await read(`SELECT gid, ${version} AS v, sec, nom_par, anio, ___nsepredom AS nse,
    ARRAY["___a(alto)","___b(medioal","___c+(medio)","___c-(mediob","___d(bajo)",
          ___hombres,___mujeres,___totpoblac]::float8[] AS cifras,
    extensions.ST_AsGeoJSON(geom,7,0) AS geo
    FROM public.sector WHERE gid=ANY($1::int[]) ORDER BY gid`,[ids])
  return {type:'FeatureCollection',features:data.map(({geo,gid,...properties})=>({
    type:'Feature',id:gid,geometry:JSON.parse(geo),properties
  }))}
}
export async function responder(fn){
  const headers={'Cache-Control':'private, no-store'}
  try{return Response.json(await fn(),{headers})}
  catch(e){
    console.error('Consulta sector',e.code || e.name)
    return Response.json({error:'Capa temporalmente no disponible'},{status:503,headers})
  }
}

