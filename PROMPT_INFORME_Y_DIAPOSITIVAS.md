# Prompt para elaborar el informe y la exposición

Copia este prompt en el asistente que vaya a revisar el proyecto y adjunta las capturas disponibles:

```text
Actúa como asesor técnico y redactor académico. Revisa de forma integral el proyecto RestauranteJS y los documentos de referencia de mis compañeros. Elabora un informe técnico en español y unas diapositivas para exponerlo entre cuatro personas.

El informe debe cubrir:
1. Pruebas con Jest y cobertura objetivo y obtenida del 100%.
2. Pruebas end-to-end con Playwright.
3. Pruebas de carga/estrés con Apache JMeter.
4. Análisis de seguridad dinámica con OWASP ZAP.

Antes de redactar, inspecciona el código, scripts de package.json, configuraciones, pruebas, reportes, documentos existentes y capturas. Usa las capturas adjuntas como evidencia visual cuando correspondan y coloca cada una junto a la explicación que respalda, con pie de figura legible. No inventes ejecuciones, métricas, hallazgos ni resultados. Distingue claramente entre: (a) evidencia comprobable en archivos o capturas, (b) lo que solo afirma la documentación y (c) pruebas pendientes.

Para Jest, verifica el umbral configurado, el resumen de cobertura más reciente y el conteo de pruebas visible en la salida o captura. Indica qué archivos entran en la cobertura y explica que cobertura de 100% no prueba por sí sola que no existan defectos.

Para Playwright, verifica navegadores, escenarios, comandos, reporte y estado de la última ejecución. Aclara discrepancias entre documentos antiguos y el código actual. No presentes capturas de Jest como si fueran evidencia de Playwright.

Para JMeter y OWASP ZAP, busca archivos de plan, reportes y capturas. Si no hay evidencia, explica que están pendientes y especifica qué debe ejecutarse y qué evidencia falta; no fabriques resultados ni afirmes que el sistema pasó esas pruebas. Para ZAP, limita la explicación a un entorno de pruebas autorizado.

El informe debe incluir portada, resumen ejecutivo, objetivo y alcance, metodología, resultados por herramienta, evidencias con figuras, limitaciones, conclusiones, recomendaciones y referencias a los archivos internos revisados. Escribe en lenguaje claro y formal, adecuado para una exposición universitaria.

Prepara también entre 10 y 12 diapositivas, con poco texto por lámina, notas breves para exponer y una distribución equilibrada de tres diapositivas por persona. Divide la exposición en cuatro bloques: (1) contexto y Jest, (2) Playwright, (3) JMeter, (4) OWASP ZAP, conclusiones y siguientes pasos. Identifica los expositores como Persona 1 a Persona 4 si no se proporcionan nombres. Las diapositivas deben concordar con el informe y usar solo cifras respaldadas por evidencia.

Al final, entrega el informe, las diapositivas y una lista breve de resultados no disponibles que debo recopilar. Si el proyecto ya contiene documentos equivalentes, actualízalos con cuidado o explica qué archivos nuevos creaste. No ejecutes pruebas que puedan modificar datos reales sin comprobar que existe un entorno de pruebas separado.
```
