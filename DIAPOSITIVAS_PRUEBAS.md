# Diapositivas para exponer las pruebas de RestauranteJS

**Duración sugerida:** 8 a 12 minutos  
**Distribución:** 4 expositores, 3 diapositivas por persona

## Expositor 1 — Proyecto y pruebas unitarias

### Diapositiva 1. Evaluación de calidad de RestauranteJS

- Aplicación basada en Node.js, Express y MongoDB.
- Evaluación enfocada en pruebas automatizadas, extremo a extremo, carga y seguridad.
- La exposición presenta resultados comprobados y separa las pruebas pendientes.

**Guion:** “Vamos a mostrar qué validaciones tiene el proyecto, qué resultados están guardados y qué falta ejecutar para completar la evaluación.”

### Diapositiva 2. Niveles de prueba y herramientas

- Jest y Supertest: backend, rutas, controladores, middleware y utilidades.
- Playwright: recorridos completos en el navegador con Chromium y Firefox.
- JMeter: prueba de carga pendiente.
- OWASP ZAP: análisis dinámico pendiente.

**Guion:** “Cada herramienta cubre un objetivo diferente. Tener Jest aprobado no reemplaza una prueba de navegador, de carga ni un análisis dinámico de seguridad.”

### Diapositiva 3. Jest: cobertura y resultado

- 19 suites aprobadas y 245 pruebas aprobadas según las capturas recibidas.
- 100% de sentencias, ramas, funciones y líneas en el resumen guardado.
- Umbral global de Jest configurado en 100%.
- Evidencia visual: `informe_pruebas/capturas/03-jest-resumen-pruebas.jpg`.

**Guion:** “El resumen de cobertura cubre los archivos JavaScript incluidos en la configuración de Jest. Es una métrica de ejecución del código, no una garantía de que no existan defectos.”

## Expositor 2 — Pruebas de navegador

### Diapositiva 4. Alcance E2E con Playwright

- Proyectos configurados: Chromium y Firefox.
- 12 escenarios descritos en `PRUEBAS_E2E.md`, ejecutados en dos navegadores según la documentación.
- El reporte HTML confirma 24 ejecuciones aprobadas, sin fallos, resultados inestables ni omisiones.

**Guion:** “Playwright automatiza el navegador y valida cómo colaboran la interfaz y el backend en recorridos reales.”

### Diapositiva 5. Flujos funcionales cubiertos

- Inicio y cierre de sesión, permisos de administrador y cajero.
- Creación, edición y eliminación de empresas y platos.
- Validaciones de RUC y precio.
- Facturación completa, comprobante, historial y registro del cliente.

**Guion:** “La suite no se limita a abrir pantallas: también valida reglas negativas y recorre la emisión de una factura hasta su consulta posterior.”

### Diapositiva 6. Evidencia y límites de Playwright

- El proyecto conserva el reporte HTML y el estado `.last-run.json`.
- La configuración captura pantalla automáticamente en caso de fallo.
- Se obtuvo una captura del reporte HTML guardado, sin volver a ejecutar las pruebas.
- La nota histórica de `INFORME.md` sobre ausencia de E2E ya fue aclarada.

**Guion:** “El reporte guardado confirma 24 ejecuciones aprobadas. La captura muestra ese HTML existente y no implica que hayamos vuelto a ejecutar la suite.”

## Expositor 3 — Rendimiento

### Diapositiva 7. JMeter y objetivo de la prueba

- JMeter permitiría medir cómo responde el sistema con solicitudes concurrentes.
- Se deben definir los flujos, datos, usuarios virtuales y duración antes de ejecutar.
- No se encontró un plan `.jmx` en el repositorio.

**Guion:** “La prueba de carga aún no tiene resultados. Primero se debe fijar un escenario reproducible y ejecutarlo en un entorno de pruebas.”

### Diapositiva 8. Métricas que se deben reportar

- Usuarios concurrentes y duración de cada fase.
- Solicitudes por segundo y tasa de error.
- Latencia promedio y percentiles, como p90 y p95.
- Uso de CPU y memoria del servidor durante la prueba.

**Guion:** “Estas mediciones ayudarán a describir el comportamiento bajo la carga aplicada. No se debe extrapolar el resultado a cargas mayores que las probadas.”

### Diapositiva 9. Estado de rendimiento

- Resultado actual: pendiente de ejecución.
- Evidencia faltante: archivo `.jmx`, reporte HTML/CSV y capturas del resumen.
- Conclusión actual: no hay base para afirmar un límite de usuarios o tiempos de respuesta.

**Guion:** “No reportamos números de rendimiento porque no hay una ejecución registrada. El siguiente paso es correr el plan y adjuntar sus datos.”

## Expositor 4 — Seguridad y cierre

### Diapositiva 10. OWASP ZAP y alcance

- ZAP se usaría para analizar dinámicamente una instancia de prueba de la aplicación.
- El repositorio no contiene reporte, sesión ni capturas del escaneo.
- Controles descritos en el código/documentación: sesión y permisos, CSRF, bcrypt y validaciones.

**Guion:** “La presencia de controles en el código no equivale a un escaneo ZAP. El análisis dinámico sigue pendiente.”

### Diapositiva 11. Hallazgos disponibles y trabajo pendiente

- Jest: 100% de cobertura en las métricas configuradas.
- Playwright: ejecución guardada como aprobada; 12 escenarios descritos para dos navegadores.
- JMeter: sin resultados.
- OWASP ZAP: sin resultados.

**Guion:** “Tenemos evidencia sólida para pruebas automatizadas de código y navegador, pero la evaluación aún no cubre rendimiento ni seguridad dinámica.”

### Diapositiva 12. Conclusión y siguientes pasos

- Mantener el umbral de cobertura y volver a ejecutar Jest en cada cambio.
- Mantener la documentación sincronizada con los reportes y la versión del código.
- Ejecutar JMeter y adjuntar el plan y las métricas.
- Ejecutar OWASP ZAP en entorno autorizado y documentar alertas verificadas.

**Guion:** “La calidad debe presentarse por evidencia. El cierre completo requiere ejecutar las dos pruebas pendientes y actualizar el informe con sus resultados reales.”

## Material visual recomendado

- En la diapositiva 3, usar `informe_pruebas/capturas/03-jest-resumen-pruebas.jpg` y `informe_pruebas/capturas/05-jest-ejecucion-y-cobertura.jpg`.
- En la diapositiva 6, mostrar `informe_pruebas/capturas/07-playwright-reporte-guardado.png`, obtenida del reporte HTML existente.
- En las diapositivas 7 a 10, agregar capturas únicamente cuando JMeter y ZAP se hayan ejecutado.
