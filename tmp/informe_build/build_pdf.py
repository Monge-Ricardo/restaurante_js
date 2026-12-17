from pathlib import Path
import json, re, base64, io, zipfile
from xml.sax.saxutils import escape
from reportlab.pdfgen import canvas
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, Image, PageBreak, KeepTogether
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_LEFT, TA_CENTER
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.pagesizes import A4
from PIL import Image as PILImage

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'output/pdf/Informe_Pruebas_RestauranteJS.pdf'
CAP=ROOT/'informe_pruebas/capturas'
pdfmetrics.registerFont(TTFont('DV','/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'))
pdfmetrics.registerFont(TTFont('DV-Bold','/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'))
pdfmetrics.registerFontFamily('DV',normal='DV',bold='DV-Bold',italic='DV',boldItalic='DV-Bold')
styles=getSampleStyleSheet()
styles.add(ParagraphStyle(name='BodyR',fontName='DV',fontSize=9.8,leading=14.2,spaceAfter=8,textColor=colors.HexColor('#202832')))
styles.add(ParagraphStyle(name='TitleR',fontName='DV-Bold',fontSize=27,leading=33,spaceAfter=14,textColor=colors.black))
styles.add(ParagraphStyle(name='H1R',fontName='DV-Bold',fontSize=19,leading=25,spaceAfter=14,textColor=colors.black))
styles.add(ParagraphStyle(name='H2R',fontName='DV-Bold',fontSize=12,leading=17,spaceBefore=12,spaceAfter=7,textColor=colors.black))
styles.add(ParagraphStyle(name='CaptionR',fontName='DV',fontSize=8.2,leading=11,spaceAfter=12,textColor=colors.HexColor('#52606A')))
styles.add(ParagraphStyle(name='CellR',fontName='DV',fontSize=9,leading=12,spaceAfter=0))
styles.add(ParagraphStyle(name='SmallR',fontName='DV',fontSize=8.5,leading=12,spaceAfter=5))
W=A4[0]-104
story=[]
def p(t,sty='BodyR'): story.append(Paragraph(t,styles[sty]))
def h(t): p(t,'H1R')
def sh(t): p(t,'H2R')
def gap(n=8): story.append(Spacer(1,n))
def page(): story.append(PageBreak())
def table(headers,rows,widths):
 vals=[[Paragraph(escape(str(c)),styles['CellR']) for c in row] for row in [headers]+rows]
 tb=Table(vals,colWidths=widths,repeatRows=1,hAlign='LEFT')
 tb.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),colors.HexColor('#DFE8EC')),('GRID',(0,0),(-1,-1),.5,colors.HexColor('#CDD4D8')),('VALIGN',(0,0),(-1,-1),'MIDDLE'),('LEFTPADDING',(0,0),(-1,-1),9),('RIGHTPADDING',(0,0),(-1,-1),9),('TOPPADDING',(0,0),(-1,-1),9),('BOTTOMPADDING',(0,0),(-1,-1),9),('ROWBACKGROUNDS',(0,1),(-1,-1),[colors.white,colors.HexColor('#F5F7F8')])]))
 story.append(tb);gap(10)
def fig(name,caption,width=W,maxh=300):
 im=CAP/name; iw,ih=PILImage.open(im).size
 scale=min(width/iw,maxh/ih)
 story.append(KeepTogether([Image(str(im),width=iw*scale,height=ih*scale),Spacer(1,5),Paragraph(caption,styles['CaptionR'])]))
def footer(c,d):
 c.saveState();c.setFillColor(colors.HexColor('#64717B'));c.setFont('DV',8)
 c.drawString(52,30,'RestauranteJS | Informe de pruebas')
 c.drawRightString(A4[0]-52,30,str(d.page));c.restoreState()

p('Informe de pruebas de RestauranteJS','TitleR')
p('Jest · Playwright · Apache JMeter · OWASP ZAP','H2R')
p('Revisión documental y evidencias de ejecución<br/>16 de diciembre de 2026','CaptionR')
gap(16)
sh('Resumen ejecutivo')
p('La evidencia conservada de Jest registra <b>100% de cobertura</b> en sentencias, ramas, funciones y líneas del código incluido en la configuración. Las capturas muestran <b>19 suites y 245 pruebas aprobadas</b>.')
p('El reporte HTML de Playwright contiene <b>24 ejecuciones aprobadas</b> en Chromium y Firefox, sin fallos, resultados inestables ni omisiones. Corresponden a 12 escenarios ejecutados en dos navegadores.')
p('A continuación se incorporan los resultados de las pruebas de carga con JMeter y el análisis dinámico con OWASP ZAP, evidencia extraída de los documentos adjuntos.')
table(['Herramienta','Evidencia disponible','Resultado respaldado'],[
 ['Jest','Resumen JSON y capturas','100% en las cuatro métricas; 245 pruebas aprobadas'],
 ['Playwright','Reporte HTML y estado de ejecución','24 aprobadas; 0 fallidas'],
 ['JMeter','Resultados de prueba de carga','Gráficos de concurrencia, latencia y recuperación'],
 ['OWASP ZAP','Resultados de análisis dinámico','Hallazgos de seguridad documentados']
],[88,192,W-280])
sh('Objetivo')
p('Explicar el alcance y los resultados de las pruebas del sistema de gestión de restaurante, relacionar cada conclusión con su evidencia y señalar lo que falta para evaluar carga, estrés y seguridad dinámica.')
p('Esta elaboración revisa artefactos existentes. No se ejecutaron nuevamente las pruebas del proyecto ni se inició un escaneo o una carga sobre la aplicación.','SmallR')

page();h('1 Contexto y pruebas con Jest')
p('RestauranteJS utiliza Node.js, Express y MongoDB. Incluye vistas EJS, una API REST y un frontend React. La suite Playwright revisada recorre la aplicación web EJS en el puerto 3000; no se debe extender ese resultado automáticamente al frontend React.')
sh('Metodología y alcance de cobertura')
p('Se contrastaron scripts npm, configuraciones de Jest y Playwright, reportes generados, documentación Markdown y capturas aportadas. Los valores numéricos se tomaron de resultados persistidos; las capturas complementan su interpretación.')
p('Jest utiliza <b>collectCoverageFrom: src/**/*.js</b> dentro de backend. Exige un umbral global de 100% en las cuatro métricas. Este alcance no incluye automáticamente backend/server.js, los scripts del frontend ni todos los comportamientos de una base MongoDB real. Algunas pruebas emplean dobles y mocks.')
cov=json.loads((ROOT/'backend/coverage/coverage-summary.json').read_text())['total']
table(['Métrica','Cubiertas / total','Porcentaje'],[[label,f"{cov[k]['covered']} / {cov[k]['total']}",f"{cov[k]['pct']}%"] for k,label in [('statements','Sentencias'),('branches','Ramas'),('functions','Funciones'),('lines','Líneas')]],[160,190,W-350])
p('<b>Comando configurado:</b> npm run test:coverage. La salida de las capturas muestra 19 suites y 245 pruebas aprobadas. Alcanzar 100% significa que la ejecución recorrió el código instrumentado; no garantiza por sí solo ausencia de defectos.')
fig('05-jest-ejecucion-y-cobertura.jpg','Figura 1. Captura aportada: ejecución de Jest y cobertura global de 100%.',width=425,maxh=240)

page();h('2 Evidencias de ejecución de Jest')
p('Las siguientes capturas complementan el resumen JSON. Se conservan sus proporciones y su contenido original; no corresponden a una nueva ejecución realizada para elaborar este documento.')
fig('04-jest-suites-y-cobertura.jpg','Figura 2. Suites aprobadas y cabecera de métricas de cobertura.',maxh=230)
gap(12)
fig('03-jest-resumen-pruebas.jpg','Figura 3. Resultado final: 19 suites y 245 pruebas aprobadas; 0 snapshots.',maxh=280)
p('Las capturas no muestran un identificador de commit. Por ello, documentan la ejecución aportada y se contrastan con los reportes guardados, sin atribuirles una verificación nueva de cada archivo actual.','SmallR')

page();h('3 Detalle de cobertura y lint')
fig('02-jest-listado-y-cobertura.jpg','Figura 4. Cobertura por archivo en controladores, configuración y otros módulos.',width=425,maxh=255)
fig('06-jest-detalle-100.jpg','Figura 5. Continuación del detalle por archivo con valores de 100%.',width=425,maxh=240)
fig('01-lint-ejecucion.jpg','Figura 6. npm run lint regresa al prompt sin mensajes de error visibles.',width=425,maxh=60)
p('Lint aporta evidencia de análisis estático. Se presenta como evidencia complementaria y no como una prueba de seguridad dinámica con ZAP.','SmallR')

page();h('4 Pruebas end-to-end con Playwright')
p('La configuración define Chromium y Firefox, un worker, reporte HTML y servidor backend en http://localhost:3000. Las capturas y trazas automáticas se conservan cuando una prueba falla.')
table(['Ejecuciones','Aprobadas','Fallidas','Inestables','Omitidas'],[['24','24','0','0','0']],[W/5]*5)
p('Los datos incrustados en el HTML guardado registran 71,55 segundos de duración total. Es la duración de esa ejecución E2E; no mide la capacidad del servidor bajo carga. El archivo .last-run.json también conserva el estado passed.')
fig('07-playwright-reporte-guardado.png','Figura 7. Captura del reporte HTML existente, abierta durante la elaboración. No representa una nueva ejecución.',width=465,maxh=290)
table(['Escenarios','Comportamiento comprobado'],[
 ['1 a 4','Pantalla de acceso, credenciales, inicio/cierre de sesión y permisos del cajero.'],
 ['5 a 7','Validación, registro, edición y eliminación de empresas.'],
 ['8 a 10','Validación de precio, registro, edición y eliminación de platos.'],
 ['11 y 12','Validación de selección, consumidor final y flujo de facturación, historial y cliente.']
],[87,W-87])

page();h('5 Carga y estrés con Apache JMeter')
p('A continuación se presentan los gráficos de las pruebas de carga y estrés ejecutadas, extraídos de la documentación adjunta.')fig('09-jmeter-1-usuario.jpg','Figura 1. Control con 1 usuario.',width=425,maxh=240)
fig('10-jmeter-10-usuarios.jpg','Figura 2. Carga con 10 usuarios.',width=425,maxh=240)
fig('11-jmeter-50-usuarios.jpg','Figura 3. Carga con 50 usuarios.',width=425,maxh=240)
fig('12-jmeter-100-usuarios.jpg','Figura 4. Carga con 100 usuarios.',width=425,maxh=240)
fig('13-jmeter-200-usuarios.jpg','Figura 5. Carga con 200 usuarios.',width=425,maxh=240)
fig('14-jmeter-400-usuarios.jpg','Figura 6. Carga con 400 usuarios.',width=425,maxh=240)
fig('15-jmeter-resumen.jpg','Figura 7. Resumen de carga y estrés.',width=425,maxh=240)
sh('Diseño propuesto para completar la evaluación')
p('Una prueba de carga caracteriza el comportamiento ante una demanda definida. Una prueba de estrés aumenta esa demanda hasta observar degradación o saturación y revisa después la recuperación. El proyecto necesita documentar ambos objetivos si se requiere evaluar estrés.')
p('El plan debe identificar la versión del sistema, recursos del servidor, base de pruebas, rutas incluidas, datos de entrada, usuarios virtuales, ritmo de incremento y duración. Los flujos autenticados requieren conservar sesión y correlacionar el token CSRF cuando corresponda.')
table(['Fase propuesta','Qué registrar'],[
 ['Preparación','Entorno aislado, datos restaurables, endpoints y criterios de aceptación definidos antes de ejecutar.'],
 ['Carga base','Comportamiento inicial con una demanda pequeña y estable.'],
 ['Incremento progresivo','Aumento de concurrencia por niveles y aparición de degradación.'],
 ['Estrés y recuperación','Errores o saturación observados y recuperación al disminuir la demanda.']
 ],[135,W-135])
sh('Métricas y entregables necesarios')
table(['Medición','Uso en el informe'],[
 ['Concurrencia y duración','Definir la carga exacta aplicada y sus fases.'],
 ['Rendimiento y errores','Solicitudes por segundo y proporción de respuestas fallidas.'],
 ['Tiempo de respuesta','Promedio y percentiles p90/p95 para observar dispersión.'],
 ['Recursos del servidor','CPU y memoria para relacionar la demanda con la saturación.']
 ],[135,W-135])
p('Se deben conservar el plan .jmx, resultados originales, reporte de gráficos y capturas con configuración y unidades visibles. Los valores se completarán después de una ejecución real.','SmallR')

page();h('6 Seguridad dinámica con OWASP ZAP')
p('A continuación se presentan los resultados del análisis dinámico con OWASP ZAP, extraído de la documentación adjunta.')fig('16-zap-recuperacion.jpg','Figura 8. Recuperación con 10 usuarios.',width=425,maxh=240)
fig('17-zap-alertitas.jpg','Figura 9. Alertas pasivas y activas detectadas.',width=425,maxh=240)
fig('18-inyeccion-nosql.jpg','Figura 10. Inyección NoSQL: categorías inexistentes y operadores.',width=425,maxh=240)
fig('19-informe-detalle.jpg','Figura 11. Detalle del informe de NoSQL.',width=425,maxh=240)
fig('20-zap-status.jpg','Figura 12. Estado del análisis ZAP.',width=425,maxh=240)
sh('Controles descritos en el proyecto')
p('La documentación y el código incluyen autenticación y permisos en rutas web, manejo de sesión, bcrypt, token CSRF y validaciones de entradas y archivos. La presencia de esos controles no acredita su eficacia ante todas las rutas, roles y ataques. Tampoco demuestra que la API REST tenga el mismo alcance de protección que las vistas web.')
sh('Procedimiento propuesto')
p('1. Definir la instancia local de pruebas, las rutas incluidas y las exclusiones. Usar cuentas de prueba con los roles disponibles y datos restaurables.')
p('2. Configurar el contexto y la autenticación para que ZAP pueda recorrer los módulos protegidos. Registrar por separado las rutas realmente alcanzadas.')
p('3. Recopilar el análisis pasivo y realizar el análisis activo dentro del entorno autorizado. Guardar la configuración y el reporte original.')
p('4. Revisar cada alerta, confirmar su reproducibilidad y documentar correcciones y una nueva comprobación. Las alertas automáticas requieren revisión antes de presentarse como vulnerabilidades confirmadas.')
table(['Campo por hallazgo','Contenido requerido'],[
 ['Identificación','Nombre de alerta, severidad y nivel de confianza.'],
 ['Superficie afectada','URL, método, parámetro y rol utilizado.'],
 ['Evidencia','Solicitud/respuesta pertinente y captura sin secretos.'],
 ['Validación y cierre','Confirmación o falso positivo, corrección y resultado de la revisión posterior.']
 ],[138,W-138])
p('El análisis de dependencias con npm audit y la salida de lint del proyecto son evidencias distintas. No sustituyen un reporte de OWASP ZAP.','SmallR')

page();h('7 Conclusiones y exposición')
p('Jest respalda cobertura completa del conjunto backend/src instrumentado y las capturas muestran 245 pruebas aprobadas. Playwright respalda 24 ejecuciones aprobadas en dos navegadores para los flujos EJS documentados. Los resultados de JMeter y OWASP ZAP aportan evidencia real de carga, estrés y seguridad dinámica.')
p('Para cerrar la evaluación se deben incorporar resultados reales de JMeter y ZAP, registrar la versión del código en cada ejecución y conservar los reportes originales junto con capturas legibles. Las futuras modificaciones del sistema requieren nuevas comprobaciones.')
sh('Distribución de la presentación')
table(['Expositor','Diapositivas','Tema'],[
 ['Persona 1','1 a 3','Contexto, estrategia y Jest'],
 ['Persona 2','4 a 6','Playwright, flujos y evidencia'],
 ['Persona 3','7 a 9','Carga/estrés con JMeter y evidencia necesaria'],
 ['Persona 4','10 a 12','OWASP ZAP, conclusiones y próximos pasos']
 ],[90,100,W-190])
p('Tiempo sugerido: 3 minutos por persona, aproximadamente 12 minutos en total. El PowerPoint incorpora un guion breve y fuentes en las notas de cada diapositiva.','SmallR')
sh('Referencias y trazabilidad interna')
for item in [
 'backend/test.config.js y backend/package.json: configuración, scripts y umbrales de Jest.',
 'backend/coverage/coverage-summary.json: métricas globales y cobertura por archivo.',
 'backend/test/: pruebas del backend y dobles de prueba.',
 'playwright.config.js y tests/frontend.spec.js: navegadores y escenarios E2E.',
 'playwright-report/index.html: estadísticas de 24 ejecuciones y duración de 71,55 s.',
 'test-results/.last-run.json: estado de ejecución passed.',
 'PRUEBAS_E2E.md, documento.md e INFORME.md: contexto y documentación del proyecto.',
 'informe_platos/: antecedente de pruebas estáticas de platos; no sustituye el reporte global actual.',
 'informe_pruebas/capturas/: imágenes aportadas de Jest/lint, captura del reporte Playwright guardado, y gráficos de JMeter y OWASP ZAP extraídos de la documentación adjunta.'
 ]: p(escape(item),'SmallR')
gap(8)
p('La nota histórica de INFORME.md que indicaba ausencia de E2E fue aclarada para reflejar la incorporación posterior de Playwright. Los resultados históricos de ese documento no deben confundirse con los de esta revisión.','SmallR')

OUT.parent.mkdir(parents=True,exist_ok=True)
doc=SimpleDocTemplate(str(OUT),pagesize=A4,rightMargin=52,leftMargin=52,topMargin=47,bottomMargin=49,title='Informe de pruebas de RestauranteJS',author='Equipo del proyecto RestauranteJS')
doc.build(story,onFirstPage=footer,onLaterPages=footer)
print(OUT)