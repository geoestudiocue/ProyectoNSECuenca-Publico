# Geoportal NSE de Cuenca

[Abrir el geoportal público](https://proyecto-nse-cuenca.vercel.app/)

Visor de niveles socioeconómicos de Cuenca, Ecuador, desarrollado con Next.js y Leaflet. La capa public.sector proviene de Supabase/PostGIS. Los fondos opcionales son OpenStreetMap e imágenes híbridas de Esri.

## Inicio

Una vez iniciado el servidor, abrir http://localhost:3000/. Mantener la terminal abierta mientras se utiliza el visor.

En una instalación nueva, desde web con Node.js y npm, ejecutar npm ci, npm run build y npm start. Configurar en el entorno del servidor PGHOST, PGPORT, PGDATABASE, PGUSER y PGPASSWORD. Se admite web/.env.local excluido de Git. Para producción usar un rol limitado a la lectura de los campos publicados de sector y verificar el acceso con RLS.

## Edición y consulta

En QGIS editar la tabla PostgreSQL public.sector del proyecto y guardar las ediciones. Conservar gid único, geometría MultiPolygon EPSG:4326 y ___nsepredom con A, B, C+ o C- o D al inicio, separado de la descripción por espacio. El mapa toma la categoría de ese campo. Los recuentos y el NSE son campos independientes. El panel radial suma sectores completos intersectados.

El cliente consulta /api/estado cada 30 segundos con la pestaña visible. /api/capas/sector?ids=1,2 entrega los sectores solicitados. El navegador conserva la última vista si falla la conexión. Ejecutar node web/sync.test.cjs desde la raíz para comprobar la actualización con datos simulados.

## Despliegue automático

Vercel está conectado a este repositorio mediante la integración de GitHub. Al integrar cambios en main, Vercel evalúa el proyecto web/ y publica las compilaciones de producción correctas en [el geoportal](https://proyecto-nse-cuenca.vercel.app/). Los cambios ajenos a web/ pueden omitirse. Revisar el identificador del commit y el estado del despliegue en Vercel.

Antes de subir cambios, ejecutar npm test --prefix web desde la raíz. Las variables de conexión se administran en Vercel. Las ediciones de public.sector desde QGIS se reflejan mediante la consulta periódica del visor, sin desplegar código.
