const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs')
const source=fs.readFileSync(__dirname+'/visor.js','utf8')
const ui={},$=id=>ui[id]??={classList:{add(){},remove(){},toggle(){}},value:500}
let success,error,calls=0,removed=0,at,covered=true
const context=vm.createContext({
 $,window:{isSecureContext:true},navigator:{geolocation:{getCurrentPosition(ok,bad,opts){
  calls++; success=ok;error=bad;assert.equal(opts.maximumAge,0)
 }}},requestAnimationFrame:fn=>fn(),
 fmt:String,drawer(){},compact(){},clearSelection(){},pin(){},outline(){},summary(){return ''},
 rows:[{}],mobile:true,scan:false,active:[],chosen:null,locked:false,pos:null,
 frame:null,circle:{options:{},getRadius(){return this.radius},setLatLng(p){this.center=p;return this},setRadius(r){this.radius=r;return this},addTo(){},remove(){}},
 map:{invalidateSize(){},getBoundsZoom(){return 14},setView(p){at=p},closePopup(){},on(){}},
 nearby(){return covered?[{}]:[]},
 L:{latLng:(lat,lng)=>({lat,lng,toBounds(){}}),circle(){},circleMarker(){},
 layerGroup(){return {addTo(){return this},remove(){removed++}}}}
})
vm.runInContext(source.slice(source.indexOf('let fix='),source.indexOf("map.on('mousemove'")),context)
const coords={latitude:-2.9,longitude:-79.01,accuracy:35}
assert.equal(calls,0)
$('locate').onclick();error({code:1});assert.match($('geoText').textContent,/Permite/)
$('locate').onclick();error({code:3});assert.match($('geoText').textContent,/demasiado/)
$('locate').onclick();$('clearGeo').onclick();success({coords});assert.equal(at,undefined)
$('locate').onclick();success({coords})
assert.equal(at.lat,coords.latitude);assert.equal(at.lng,coords.longitude)
$('useHere').onclick()
assert.equal(context.circle.center,at);assert.equal(context.circle.radius,500)
$('radius').value=20;$('radius').oninput()
assert.equal(context.circle.radius,20);assert.match($('geoText').textContent,/margen/)
$('clearGeo').onclick();assert.equal(context.scan,false);assert.equal(removed,1)
covered=false
$('locate').onclick();success({coords});$('scan').onclick()
assert.match($('geoText').textContent,/Fuera/)
assert.match($('detailsBody').innerHTML,/Sin sectores/)
console.log('OK: permiso, tiempo agotado, cancelación, ubicación, radio, precisión y cobertura')
