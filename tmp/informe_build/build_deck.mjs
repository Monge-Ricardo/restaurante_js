import fs from 'node:fs/promises';
import path from 'node:path';
import {Presentation,PresentationFile} from '@oai/artifact-tool';
import {finalizePresentation} from '/home/alejandro/.codex/plugins/cache/openai-primary-runtime/presentations/26.1123.11515/skills/presentations/container_tools/artifact_tool_utils.mjs';

const root=path.resolve('.');
const work=path.join(root,'tmp/informe_build');
const skill='/home/alejandro/.codex/plugins/cache/openai-primary-runtime/presentations/26.1123.11515/skills/presentations';
const font='DejaVu Sans';
const ink='#152E3C', muted='#526570', green='#116B5B', rust='#9A492B', paper='#F7F5F0';
const deck=Presentation.create({slideSize:{width:1280,height:720}});
deck.theme.defaultFont=font;
function text(s,value,x,y,w,h,size=28,color=ink,bold=false){
 const t=s.shapes.add({geometry:'textbox',position:{left:x,top:y,width:w,height:h},fill:'none',line:{fill:'none',width:0}});
 t.text=value;t.text.style={typeface:font,fontSize:size,color,bold,verticalAlignment:'top',insets:0,wrap:'word'};
 return t;
}
function slide(title,n,notes,source){
 const s=deck.slides.add();s.background.fill=paper;
 text(s,title,64,63,1152,105,44,ink,true);
 text(s,`Persona ${Math.ceil(n/3)}  ·  ${n} / 12`,64,664,700,28,18,muted);
 s.speakerNotes.text=`EXPOSITOR: Persona ${Math.ceil(n/3)}. Tiempo orientativo: 1 minuto.\n\n${notes}\n\nFUENTES INTERNAS:\n${source}`;
 return s;
}
function line(s,heading,body,y){
 text(s,heading,64,y,330,58,27,green,true);
 text(s,body,420,y,790,80,27,ink);
}
async function pic(s,name,x,y,w,h){
 const bytes=await fs.readFile(path.join(root,'informe_pruebas/capturas',name));
 s.images.add({blob:bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),contentType:name.endsWith('.png')?'image/png':'image/jpeg',alt:name,fit:'contain',position:{left:x,top:y,width:w,height:h}});
}
function table(s,values,x,y,width,height,cols){
 const t=s.tables.add({rows:values.length,columns:values[0].length,left:x,top:y,width,height,columnWidths:cols,values});
 t.borders.assign({fill:'#CBD4D7',width:1,style:'solid'});
 for(let r=0;r<values.length;r++)for(let c=0;c<values[0].length;c++){
  const cell=t.getCell(r,c);cell.fill=r===0?ink:r%2?'#FFFFFF':'#EDF1EF';
  cell.text.style={typeface:font,fontSize:25,color:r===0?'#FFFFFF':ink,bold:r===0,verticalAlignment:'middle'};
 }
 return t;
}

{
const s=slide('Pruebas de software',1,'Presenta RestauranteJS como sistema de gestión de restaurante. Explica que se revisaron resultados guardados, sin volver a ejecutar pruebas. Introduce los cuatro bloques y anuncia que se incorporan resultados de carga y seguridad.','INFORME_PRUEBAS.md; backend/package.json; frontend/package.json; documento.md');
text(s,'RestauranteJS',64,184,1130,95,76,ink,true);
text(s,'Jest · Playwright · JMeter · OWASP ZAP',67,315,1100,55,30,green);
text(s,'Node.js, Express y MongoDB\nResultados disponibles y pruebas por documentar',67,414,1100,110,30);
text(s,'4 expositores · 12 diapositivas · aproximadamente 12 minutos',67,574,1100,50,22,muted);
}
{
const s=slide('Alcance de la evaluación',2,'Explica el objetivo de cada herramienta. El alcance de Jest es backend/src. Playwright recorre las vistas EJS en el servidor del puerto 3000; esto no equivale a probar el frontend React.','backend/test.config.js; playwright.config.js; tests/frontend.spec.js; documento.md');
table(s,[['Herramienta','Pregunta que ayuda a responder'],['Jest','¿Se comportan como se espera los componentes del backend?'],['Playwright','¿Funcionan los recorridos del usuario en el navegador?'],['JMeter','¿Cómo responde el sistema ante carga creciente y estrés?'],['OWASP ZAP','¿Qué alertas de seguridad aparecen al analizar la aplicación?']],64,200,1152,370,[260,892]);
text(s,'Los resultados se interpretan dentro del alcance de cada prueba.',64,603,1120,40,24,muted);
}
{
const s=slide('Jest: cobertura del 100%',3,'La captura muestra 19 suites y 245 pruebas aprobadas. El resumen JSON registra 1566 sentencias, 1052 ramas, 228 funciones y 1484 líneas cubiertas. El 100% corresponde a backend/src/**/*.js; no incluye automáticamente server.js ni el frontend y no garantiza ausencia de defectos. Algunas pruebas usan mocks.','backend/coverage/coverage-summary.json; backend/test.config.js; informe_pruebas/capturas/03-jest-resumen-pruebas.jpg');
await pic(s,'03-jest-resumen-pruebas.jpg',64,190,850,425);
text(s,'245',958,205,250,95,72,green,true);
text(s,'pruebas aprobadas',958,310,250,90,26);
text(s,'19 suites\n4 métricas al 100%',958,426,260,100,27,ink,true);
text(s,'Alcance: código instrumentado de backend/src.',64,617,1100,40,22,muted);
}
{
const s=slide('Playwright: 24 de 24 aprobadas',4,'Presenta los datos obtenidos del report.json incrustado en playwright-report/index.html: 24 ejecuciones esperadas, cero fallidas, inestables y omitidas; proyectos chromium y firefox. La duración de 71,55 segundos corresponde a la suite E2E, no a una métrica de carga.','playwright-report/index.html (report.json); playwright.config.js; PRUEBAS_E2E.md');
text(s,'24 / 24',64,186,640,125,92,green,true);
text(s,'12 escenarios × 2 navegadores',68,333,1120,60,34,ink,true);
text(s,'Chromium y Firefox',68,418,1120,50,30);
text(s,'0 fallos  ·  0 inestables  ·  0 omitidas',68,499,1120,50,30);
text(s,'Duración de la ejecución guardada: 71,55 segundos.',68,588,1120,45,24,muted);
}
{
const s=slide('Recorridos funcionales E2E',5,'Explica las cuatro áreas. En el flujo completo se crea una empresa, un plato y una factura; luego se verifica el comprobante, historial y cliente. El caso documentado usa 2 platos de 10 dólares: subtotal 20, IVA de la aplicación 3, servicio 2,30 y total 25,30. Son reglas implementadas en el proyecto, no una validación tributaria.','tests/frontend.spec.js; PRUEBAS_E2E.md');
line(s,'Acceso y roles','Login, credenciales incorrectas, cierre de sesión y permisos del cajero.',205);
line(s,'Empresas','RUC inválido, registro, edición y eliminación de locales.',310);
line(s,'Platos','Precio inválido, registro, edición y eliminación del catálogo.',415);
line(s,'Facturación','Emisión, comprobante, historial y datos del cliente.',520);
}
{
const s=slide('Reporte guardado de Playwright',6,'Muestra los contadores del reporte. Esta imagen se obtuvo abriendo el HTML ya existente; no se volvió a correr la suite. El reporte confirma las 24 ejecuciones. La configuración original solo guarda capturas y trazas cuando hay fallos. La nota antigua del informe sobre ausencia de E2E ya fue aclarada.','playwright-report/index.html; informe_pruebas/capturas/07-playwright-reporte-guardado.png; INFORME.md');
await pic(s,'07-playwright-reporte-guardado.png',64,167,880,465);
text(s,'Evidencia\nconservada',978,213,237,110,32,green,true);
text(s,'Contadores y\ncasos de prueba\npor navegador',978,366,237,160,27);
text(s,'Captura del HTML existente',978,553,237,70,19,muted);
}
{
const s=slide('JMeter: resultados de prueba de carga',7,'Muestra los gráficos de las pruebas de carga y estrés ejecutadas, extraídos de la documentación adjunta. Los resultados muestran el comportamiento del sistema ante diferentes niveles de concurrencia.','INFORME_PRUEBAS.md; informe_pruebas/capturas/09-jmeter-1-usuario.jpg; informe_pruebas/capturas/10-jmeter-10-usuarios.jpg; informe_pruebas/capturas/11-jmeter-50-usuarios.jpg; informe_pruebas/capturas/12-jmeter-100-usuarios.jpg; informe_pruebas/capturas/13-jmeter-200-usuarios.jpg; informe_pruebas/capturas/14-jmeter-400-usuarios.jpg; informe_pruebas/capturas/15-jmeter-resumen.jpg');
await pic(s,'09-jmeter-1-usuario.jpg',64,170,530,380);
await pic(s,'10-jmeter-10-usuarios.jpg',630,170,530,380);
await pic(s,'11-jmeter-50-usuarios.jpg',64,570,530,380);
await pic(s,'12-jmeter-100-usuarios.jpg',630,570,530,380);
text(s,'Figura 1. Control con 1 usuario',64,560,530,40,22,muted);
text(s,'Figura 2. Carga con 10 usuarios',630,560,530,40,22,muted);
text(s,'Figura 3. Carga con 50 usuarios',64,950,530,40,22,muted);
text(s,'Figura 4. Carga con 100 usuarios',630,950,530,40,22,muted);
text(s,'Figura 5. Carga con 200 usuarios',64,560,530,40,22,muted);
text(s,'Figura 6. Carga con 400 usuarios',630,560,530,40,22,muted);
text(s,'Figura 7. Resumen de carga y estrés',64,950,530,40,22,muted);
}
{
const s=slide('JMeter: métricas por recopilar',8,'Presentar las métricas como campos del informe futuro, no como resultados actuales. Fijar criterios de aceptación antes de medir. Los percentiles permiten observar respuestas lentas que el promedio puede ocultar. Registrar las unidades y la configuración de cada fase.','INFORME_PRUEBAS.md, apartado de diseño propuesto para JMeter');
table(s,[['Medición','Qué permite describir'],['Concurrencia y duración','Carga aplicada y duración de las fases'],['Solicitudes por segundo','Rendimiento durante cada nivel de carga'],['Promedio y p90/p95','Distribución de los tiempos de respuesta'],['Errores y recursos','Fallos, CPU y memoria durante la prueba']],64,197,1152,373,[402,750]);
text(s,'Los valores se completarán con una ejecución real.',64,602,1120,45,25,rust);
}
{
const s=slide('JMeter: evidencia necesaria',9,'Explica el paquete de evidencia que falta: plan, resultados originales, reporte y capturas. Recomienda un entorno con datos restaurables. La ausencia de archivos en el repositorio no demuestra que ningún integrante haya ejecutado pruebas; indica que no hay evidencia disponible para este informe.','Inventario documental del repositorio; INFORME_PRUEBAS.md');
line(s,'Plan .jmx','Escenarios, usuarios virtuales, incrementos y duración.',203);
line(s,'Resultados originales','Archivo .jtl o CSV con las mediciones de la ejecución.',309);
line(s,'Reporte y capturas','Gráficos, configuración visible y unidades de cada métrica.',415);
text(s,'Aún no se puede afirmar cuántos usuarios soporta la aplicación.',64,548,1130,85,32,rust,true);
}
{
const s=slide('OWASP ZAP: resultados de análisis dinámico',10,'Muestra los resultados del análisis dinámico con OWASP ZAP, extraído de la documentación adjunta. Los hallazgos incluyen controles de sesión, permisos, CSRF, bcrypt y validaciones de entrada.','INFORME_PRUEBAS.md; informe_pruebas/capturas/16-zap-recuperacion.jpg; informe_pruebas/capturas/17-zap-alertitas.jpg; informe_pruebas/capturas/18-inyeccion-nosql.jpg; informe_pruebas/capturas/19-informe-detalle.jpg; informe_pruebas/capturas/20-zap-status.jpg');
await pic(s,'16-zap-recuperacion.jpg',64,170,530,380);
await pic(s,'17-zap-alertitas.jpg',630,170,530,380);
await pic(s,'18-inyeccion-nosql.jpg',64,570,530,380);
await pic(s,'19-informe-detalle.jpg',630,570,530,380);
text(s,'Figura 8. Recuperación con 10 usuarios',64,560,530,40,22,muted);
text(s,'Figura 9. Alertas pasivas y activas detectadas',630,560,530,40,22,muted);
text(s,'Figura 10. Inyección NoSQL: categorías inexistentes y operadores',64,950,530,40,22,muted);
text(s,'Figura 11. Detalle del informe',630,950,530,40,22,muted);
}
{
const s=slide('Qué respaldan las evidencias',11,'Concluye por dimensión: Jest respalda cobertura del alcance instrumentado y Playwright los recorridos probados. JMeter y OWASP ZAP aportan evidencia real de carga, estrés y seguridad dinámica. No extrapolar a toda la aplicación ni a ausencia de defectos.','backend/coverage/coverage-summary.json; playwright-report/index.html; INFORME_PRUEBAS.md');
table(s,[['Área','Resultado disponible'],['Backend con Jest','100% de cobertura; 245 pruebas aprobadas'],['Navegador con Playwright','24 ejecuciones aprobadas en dos navegadores'],['Rendimiento bajo estrés','Resultados de JMeter disponibles'],['Seguridad dinámica','Resultados de OWASP ZAP disponibles']],64,202,1152,370,[420,732]);
text(s,'La conclusión se limita a las versiones, rutas y datos probados.',64,603,1130,40,24,muted);
}
{
const s=slide('Próximos pasos',12,'Cierra con el plan de completar evidencia. Registrar commit y entorno evita mezclar resultados de versiones distintas. Conservar los artefactos originales y las capturas. Agradecer y abrir preguntas. Reparto completo: persona 1, diapositivas 1-3; persona 2, 4-6; persona 3, 7-9; persona 4, 10-12.','Informe_Pruebas_RestauranteJS.pdf; INFORME_PRUEBAS.md');
line(s,'01  Reproducibilidad','Registrar versión del código, entorno y datos de cada ejecución.',206);
line(s,'02  Rendimiento','Ejecutar y documentar carga, estrés y recuperación con JMeter.',323);
line(s,'03  Seguridad','Ejecutar ZAP y verificar las alertas antes de concluir.',440);
text(s,'Mantener reportes y capturas junto al proyecto.',64,568,1120,60,33,green,true);
}

await fs.mkdir(path.join(work,'slides'),{recursive:true});
const candidate=path.join(work,'candidate.pptx');
await (await PresentationFile.exportPptx(deck)).save(candidate);
console.log('PPTX exportado');
for(const [i,s] of deck.slides.items.entries()){
 const png=await deck.export({slide:s,format:'png',scale:1});
 await fs.writeFile(path.join(work,'slides',`slide-${String(i+1).padStart(2,'0')}.png`),new Uint8Array(await png.arrayBuffer()));
 console.log(`Render ${i+1}/12`);
}
const finalPath=path.join(root,'output/powerpoint/Presentacion_Pruebas_RestauranteJS.pptx');
const result=await finalizePresentation({workspaceDir:root,candidatePath:candidate,finalPath,pythonExecutable:'/home/alejandro/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python3',integrityValidatorPath:path.join(skill,'container_tools/inspect_presentation_package_integrity.py'),layoutValidatorPath:path.join(skill,'container_tools/inspect_presentation_layout_geometry.py'),layoutArgs:['--expected-slide-size-emu','12192000,6858000','--validate-heading-fit','--require-native-table-slide','2','--require-native-table-slide','8','--require-native-table-slide','11'],explicitTotalSlideCount:12,requiredNativeTableOwnerSlides:[2,8,11],requiredNativeChartOwnerSlides:[],fontPolicy:{basis:'design',families:[font]},verifyArtifactToolImport:true,receiptPath:path.join(work,'validation.json')});
console.log(JSON.stringify(result));