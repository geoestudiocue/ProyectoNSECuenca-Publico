import {copyFileSync,cpSync} from 'node:fs'
for(const file of ['leaflet.js','leaflet.css','images'])cpSync('node_modules/leaflet/dist/'+file,'public/'+file,{recursive:true})
copyFileSync('node_modules/leaflet/LICENSE','public/leaflet-LICENSE.txt')
copyFileSync('visor.js','public/visor.js')
