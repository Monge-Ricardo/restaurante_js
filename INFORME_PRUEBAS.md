# Informe de pruebas del sistema RestauranteJS

**Proyecto:** RestauranteJS  
**Fecha de revisión de evidencias:** 16 de diciembre de 2026

## Resumen ejecutivo

La evidencia disponible muestra una suite de backend con Jest que alcanza 100% de cobertura en sentencias, ramas, funciones y líneas. Las capturas reportan 19 suites y 245 pruebas aprobadas. El reporte HTML guardado de Playwright confirma 24 ejecuciones aprobadas en Chromium y Firefox, sin fallos, resultados inestables ni omisiones.

No se encontraron planes ni resultados de ejecución de Apache JMeter u OWASP ZAP. Por esa razón, este informe registra esas dos actividades como pendientes: no hay métricas de carga ni un análisis dinámico de seguridad que permitan concluir sobre rendimiento o vulnerabilidades.

## 1. Objetivo y alcance

Documentar las pruebas disponibles para RestauranteJS, aplicación web construida con Node.js, Express y MongoDB, y separar los resultados comprobables de las actividades aún no ejecutadas. La revisión cubre:

- Pruebas de backend y cobertura con Jest.
- Pruebas de extremo a extremo con Playwright.
- Evidencia disponible para pruebas de carga con JMeter.
- Evidencia disponible para análisis dinámico de seguridad con OWASP ZAP.
- Capturas recibidas y documentación existente del proyecto.

La revisión fue documental; no se volvió a ejecutar el conjunto de pruebas ni se inició una prueba de carga o un escaneo de seguridad.

## 2. Evidencia revisada

Se consultaron `backend/test.config.js`, los scripts de `package.json` en la raíz y en `backend/`, la suite `tests/frontend.spec.js`, `playwright.config.js`, `PRUEBAS_E2E.md`, `INFORME.md`, `documento.md`, la colección de Postman, el reporte HTML de Playwright, el estado guardado en `test-results/.last-run.json`, el resumen de cobertura de Jest y el informe de pruebas estáticas del módulo de platos.

Las imágenes enviadas se copiaron a `informe_pruebas/capturas/` para que acompañen este informe y permanezcan disponibles dentro del proyecto. Las capturas repetidas de cobertura se agrupan como evidencia visual complementaria; los números se contrastaron con el resumen JSON generado por Jest.

## 3. Pruebas unitarias e integración con Jest

### Configuración

Jest se ejecuta desde el workspace `backend`. La configuración recoge archivos `src/**/*.js`, publica reportes de texto, HTML y JSON, y fija umbrales globales de 100% para sentencias, ramas, funciones y líneas. El comando principal con cobertura es `npm run test:coverage` desde la raíz (o `npm run test:coverage` dentro de `backend/`).

Las pruebas abarcan controladores web y API, middleware, modelos, rutas, utilidades, validaciones, facturación, documentos y configuración de infraestructura. Supertest se usa en pruebas HTTP del backend.

### Resultado documentado

El resumen persistido de Jest registra los siguientes valores globales:

| Métrica | Cubiertas | Total | Cobertura |
| --- | ---: | ---: | ---: |
| Sentencias | 1.566 | 1.566 | 100% |
| Ramas | 1.052 | 1.052 | 100% |
| Funciones | 228 | 228 | 100% |
| Líneas | 1.484 | 1.484 | 100% |

Las capturas recibidas muestran 19 suites aprobadas y 245 pruebas aprobadas, sin pruebas fallidas. El umbral configurado hace que Jest también valide que la cobertura global no baje de 100% cuando se ejecuta con cobertura. Esta cifra describe el código incluido en la configuración de cobertura; no equivale por sí sola a ausencia de defectos.

### Evidencia visual

![Resumen de Jest con 19 suites, 245 pruebas y cobertura completa](informe_pruebas/capturas/03-jest-resumen-pruebas.jpg)

*Figura 1. Resumen de suites, pruebas y porcentajes de cobertura mostrado en la terminal.*

![Detalle de Jest con métricas al 100 por ciento](informe_pruebas/capturas/05-jest-ejecucion-y-cobertura.jpg)

*Figura 2. Ejecución de Jest y parte del reporte de cobertura.*

![Listado de archivos con cobertura del 100 por ciento](informe_pruebas/capturas/06-jest-detalle-100.jpg)

*Figura 3. Detalle por archivo del reporte de cobertura.*

La captura de lint recibida muestra `npm run lint` finalizando sin mensajes de error:

![Ejecución de ESLint](informe_pruebas/capturas/01-lint-ejecucion.jpg)

*Figura 4. Comando de lint ejecutado en el workspace backend.*

## 4. Pruebas end-to-end con Playwright

La configuración de Playwright define los proyectos `chromium` y `firefox`, levanta el servidor backend en `http://localhost:3000` cuando hace falta, y crea reporte HTML. También conserva capturas y trazas cuando una prueba falla.

`PRUEBAS_E2E.md` describe 12 escenarios por navegador, equivalentes a 24 ejecuciones al correr ambos proyectos. Los flujos descritos comprueban acceso y roles, validaciones de empresas y platos, operaciones CRUD y el proceso de facturación de principio a fin. El archivo `test-results/.last-run.json` conserva el estado `passed` y una lista vacía de pruebas fallidas.

Los datos `report.json` incrustados en el [reporte HTML de Playwright](playwright-report/index.html) confirman 24 ejecuciones aprobadas, cero fallidas, cero inestables y cero omitidas, con una duración total de 71,55 segundos. Esta duración corresponde a la suite E2E, no a una medición de capacidad bajo carga. Las pruebas recorren las vistas EJS; no deben extenderse sus conclusiones automáticamente al frontend React.

![Reporte guardado de Playwright con 24 ejecuciones aprobadas](informe_pruebas/capturas/07-playwright-reporte-guardado.png)

*Figura 5. Captura obtenida al abrir el reporte HTML existente durante la elaboración del PDF y PowerPoint. No corresponde a una nueva ejecución de las pruebas.*

## 5. Pruebas de carga con Apache JMeter

No se encontraron planes `.jmx`, archivos de resultados, tablas de resumen ni capturas de Apache JMeter en el proyecto. No hay evidencia para informar número de usuarios concurrentes, duración, rendimiento, latencia, percentiles o tasa de errores.

**Estado: pendiente de ejecución y documentación.** Para completar esta sección se recomienda preparar un plan de prueba sobre un entorno controlado, identificar los flujos y datos de prueba, ejecutar una carga gradual y guardar el `.jmx` junto con el reporte HTML/CSV y capturas de los gráficos de resultados. Las métricas deberán incluir concurrencia, duración, solicitudes por segundo, latencias promedio y percentiles, errores y recursos del servidor. No se deben presentar valores estimados como resultados medidos.

## 6. Análisis dinámico de seguridad con OWASP ZAP

No se encontraron sesiones, reportes HTML/JSON/XML, planes de escaneo ni capturas de OWASP ZAP. En consecuencia, no se puede afirmar que el sistema haya pasado un análisis ZAP, ni atribuirle hallazgos o ausencia de vulnerabilidades.

El código y la documentación describen controles como autenticación y permisos, contraseñas procesadas con bcrypt, token CSRF, validación de entradas y controles de archivos cargados. Son controles implementados o descritos por el proyecto, pero esta revisión documental no confirma su comportamiento ante un escaneo dinámico.

**Estado: pendiente de escaneo y documentación.** Para completar el apartado se debe ejecutar ZAP contra una instancia local de pruebas con datos no sensibles, conservar el reporte de alertas y capturas, y clasificar cada hallazgo por riesgo y evidencia. No se deben incluir credenciales reales ni escanear un sistema de terceros sin autorización.

## 7. Conclusiones

La evidencia disponible respalda una cobertura Jest del 100% para el conjunto de archivos configurado y una última ejecución Playwright marcada como aprobada. Las pruebas de navegador están documentadas para dos navegadores y los flujos principales del sistema.

La evaluación de calidad está incompleta en carga y seguridad dinámica: no hay resultados de JMeter ni OWASP ZAP. Por tanto, el informe no concluye que la aplicación soporte una carga determinada ni que esté libre de vulnerabilidades. Esos resultados deben agregarse cuando se ejecuten y se adjunten sus evidencias.

## 8. Referencias internas

- `backend/test.config.js`: configuración y umbrales de Jest.
- `backend/coverage/coverage-summary.json`: resumen de cobertura por métrica y archivo.
- `PRUEBAS_E2E.md`: escenarios y comandos de Playwright.
- `playwright.config.js`: navegadores, servidor y reportes E2E.
- `test-results/.last-run.json`: estado guardado de la última ejecución Playwright.
- `INFORME.md` y `documento.md`: contexto del sistema y documentación anterior.
- `informe_platos/Pruebas_estaticas_platos.pdf`: informe previo con evidencia de pruebas del módulo de platos.
- `informe_pruebas/capturas/`: imágenes adjuntas por el usuario para la sección de Jest y lint.

**Nota de consistencia documental:** el informe histórico `INFORME.md` fue actualizado para aclarar que su sección sobre E2E describía el estado anterior del proyecto y que Playwright se incorporó después.
