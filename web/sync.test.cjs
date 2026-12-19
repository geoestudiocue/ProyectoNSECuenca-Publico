const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const code=fs.readFileSync(__dirname+'/visor.js','utf8')
let manifest=[[1,'a']],calls=[],layers=new Set(),panel=0
const ui={legend:{children:[]},count:{},sync:{}}
const ctx=vm.createContext({
 document:{hidden:false},$:id=>ui[id],fmt:String,console,AbortSignal,
 clearTimeout(){},setTimeout(){},fit(){},fill(){},clearSelection(){},
 all:{addLayer:l=>layers.add(l),removeLayer:l=>layers.delete(l)},
 draw(){panel++},prepare:f=>({id:f.id,version:f.v,layer:{setStyle(){return this},addTo(a){a.addLayer(this)}}}),
 async fetch(url){
  if(url==='/api/estado')return {ok:true,json:()=>manifest,headers:{get:()=>'"abc"'}}
  const ids=url.split('=')[1].split(',').map(Number)
  calls.push(ids)
  return {ok:true,json:()=>({features:ids.map(id=>({id,v:new Map(manifest).get(id)}))}),headers:{get(){}}}
 }
})
vm.runInContext('let mobile=false,rows=[],byId=new Map(),scan=true,chosen=null;'+code.slice(code.indexOf('function applySnapshot'),code.indexOf('document.addEventListener')),ctx)
;(async()=>{
 for(const state of [[[1,'a']],[[1,'b'],[2,'c']],[[2,'c']],[]]){
  manifest=state
  await ctx.sync()
  assert.equal(layers.size,state.length)
  assert.equal(vm.runInContext('JSON.stringify(rows.map(r=>[r.id,r.version]))',ctx),JSON.stringify(state))
 }
 assert.equal(JSON.stringify(calls),'[[1],[1,2]]')
 assert.equal(panel,4)
 console.log('OK: alta, edición, baja, capa vacía, refresco del panel y descarga diferencial')
})()
