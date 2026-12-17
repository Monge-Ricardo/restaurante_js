# Pruebas de estrés con Atlas

**Proyecto** RestauranteJS · **Fecha** 16 de diciembre de 2026 · **Versión** b633332f23455943746f66fd3c727ff241ceb89c

En la prueba con MongoDB Atlas, el p95 fue de 151 ms con 10 usuarios y 2.909 ms con 400. Las 18.690 solicitudes fueron correctas. Al volver a 10 usuarios, el p95 fue de 149 ms.

## Preparación del entorno

1. Se utilizó la conexión de `backend/.env`, sin incluir credenciales en los resultados. MongoDB respondió desde la base `Restaurante_GR07`.
2. Se consultaron las colecciones sin inicializar la base. Había 7 categorías y ningún plato. Para evitar cambios, se conectó la copia del backend existente y se usó `createApp` sin ejecutar el inicializador. La API escuchó en `127.0.0.1:3187`.
3. Se verificó la respuesta HTTP de categorías, catálogo y filtro, todas con código 200. El detalle de `PLA001` devolvió 404 porque la colección estaba vacía, por lo que se excluyó del plan de carga.
4. Se preparó un plan de JMeter cuyas aserciones verificaron 7 categorías, la existencia de CAT001 y listas vacías de platos.

## Pruebas de estrés con JMeter

Se empleó JMeter 5.6.3, Java 25 y Node 24.21.0. Cada usuario consultó `GET /api/v1/categorias`, `GET /api/v1/platos` y `GET /api/v1/platos?categoria=CAT001` en ese orden. Cada etapa duró 30 s, con subida de 5 s salvo el control de 1 s. Se usó una pausa de 100 ms antes de cada petición, tiempos máximos de conexión de 2 s y respuesta de 5 s. Las pruebas se ejecutaron con 1, 10, 50, 100, 200 y 400 usuarios, y una recuperación con 10.

Se mantuvo la referencia académica anterior de p95 menor o igual a 250 ms y menos del 1 % de errores. El script se configuró para detener la serie si los errores superaban el 5 %. El p95 se calculó ordenando todos los tiempos JTL y tomando la posición techo del 95 %. La tasa se calculó desde el inicio de la primera petición hasta el final de la última.

| Usuarios | Solicitudes | Media ms | p95 ms | Máx. ms | Solic./s | Errores |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 117 | 144.88 | 147 | 188 | 3.93 | 0 |
| 10 | 1093 | 150.71 | 151 | 1007 | 36.56 | 0 |
| 50 | 3320 | 315.46 | 648 | 1754 | 109.72 | 0 |
| 100 | 3854 | 622.09 | 902 | 2911 | 125.85 | 0 |
| 200 | 4393 | 1179.14 | 1791 | 3914 | 140.72 | 0 |
| 400 | 4789 | 2292.8 | 2909 | 2939 | 148.5 | 0 |
| 10 (rec.) | 1124 | 143.84 | 149 | 188 | 37.73 | 0 |

Las etapas de 1 y 10 usuarios cumplieron la referencia de tiempo. A partir de 50 usuarios el p95 la superó. Los promedios incluyen la subida. Las solicitudes que ya estaban en curso pudieron terminar después del límite de 30 s. Las capturas y paneles HTML de cada etapa están en `jmeter/atlas`.

La API, JMeter y el generador se ejecutaron en el mismo equipo. Atlas es remoto y contiene un catálogo vacío. El ensayo anterior usaba MongoDB local, 100 platos y cuatro consultas, por lo que sus cifras no son directamente comparables. Se realizó una sola ejecución por etapa y no se midieron los recursos de Atlas o del equipo, así que el origen de la demora no queda identificado.

## Archivos de evidencia

Los archivos JTL, registros y paneles están en [jmeter/atlas](jmeter/atlas). Los reportes abren desde `html-1/index.html`, `html-10/index.html`, `html-50/index.html`, `html-100/index.html`, `html-200/index.html`, `html-400/index.html` y `html-recuperacion/index.html`. El [archivo Word](<Adjuntos de pruebas estres y seguridad.docx>) reúne las capturas.

Los planes de ejecución se conservaron fuera del repositorio. Para repetir la prueba hay que verificar la base, los datos y las aserciones antes de generar carga.
