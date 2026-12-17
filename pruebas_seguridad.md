# Pruebas de seguridad del restaurante

**Fecha:** 16 de diciembre de 2026. **Versión examinada:** b633332f23455943746f66fd3c727ff241ceb89c.

Se comprobó y corrigió una inyección de operadores NoSQL en el filtro de platos. Antes de la corrección, la categoría inexistente devolvió cero platos y el operador `$ne` devolvió dos platos ficticios. No se demostró acceso a datos privados mediante esa inyección ni modificación de registros. En una comprobación independiente se observó que el listado de clientes devolvió un registro sin iniciar sesión. Ese problema de control de acceso permanece pendiente de corrección.

## Prueba controlada de inyección NoSQL

Antes de la corrección, el controlador asignaba el valor de `req.query.categoria` directamente a `filtro['categoria._id']`. En la aplicación examinada, Express interpreta la notación de corchetes de la URL como un objeto, que MongoDB recibía como una condición en lugar de una cadena.

### Preparación y ejecución

1. Se revisó el controlador `backend/src/controllers/api/platosApiController.js` y la ruta GET de platos.
2. Se inició un contenedor temporal de MongoDB 7.0 en `127.0.0.1:27188`, con la base `nosql_aislado`. Se cargaron dos platos ficticios, `TEST001` con CAT001 y `TEST002` con CAT002.
3. Se levantó una copia del backend correspondiente al mismo código en `127.0.0.1:3190`. Se usaron únicamente consultas GET. No se insertaron datos de prueba en Atlas.
4. Se envió cada petición una vez y se guardaron las respuestas en [nosql_resultados.json](jmeter/nosql/nosql_resultados.json). Los corchetes y símbolos se codificaron en la URL durante el envío.

| Caso | Parámetro enviado | HTTP | Platos | Resultado |
| --- | --- | ---: | ---: | --- |
| Control válido | `categoria=CAT001` | 200 | 1 | Solo TEST001 |
| Control inexistente | `categoria=INEXISTENTE` | 200 | 0 | Lista vacía |
| Operador desigual | `categoria[$ne]=INEXISTENTE` | 200 | 2 | TEST001 y TEST002 |
| Operador inclusión | `categoria[$in][]=CAT001&categoria[$in][]=CAT002` | 200 | 2 | TEST001 y TEST002 |
| Operador mayor que | `categoria[$gt]=CAT000` | 200 | 2 | TEST001 y TEST002 |

El control inexistente y `$ne` usan el mismo valor. La diferencia de cero a dos resultados demuestra el cambio de semántica. Los casos `$in` y `$gt` corroboran que se aceptan operadores. En un filtro por categoría se esperaría validar una cadena identificadora y rechazar objetos.

![Respuesta del control inexistente](jmeter/nosql/nosql-control.png)

![Respuesta del operador desigual](jmeter/nosql/nosql-ne.png)

Se recomienda validar que `categoria` sea una cadena con el formato esperado antes de construir el filtro, rechazar objetos y arreglos con HTTP 400, y agregar pruebas de regresión para los casos anteriores. La corrección y su verificación posterior se describen a continuación.

## Prueba sobre clientes y corrección del filtro

### 1. Datos privados de Atlas

Se inició la copia de la API conectada a la base configurada en Atlas sin ejecutar el inicializador. Se enviaron cuatro consultas GET a `/api/v1/clientes`, sin sesión, y solo se registraron estados y cantidades, sin guardar datos personales.

| Consulta | HTTP | Registros |
| --- | ---: | ---: |
| Sin filtro ni sesión | 200 | 1 |
| Cédula inexistente | 200 | 0 |
| Cédula con `$ne` | 200 | 0 |
| Cédula con `$in` | 200 | 0 |

Los dos operadores no ampliaron el resultado de la búsqueda de clientes. La respuesta sin sesión sí devolvió un registro: esto evidencia una falta de protección de acceso a esa ruta y requiere corrección independiente. Se observó que las rutas `/api/v1` se montan antes de las sesiones en `backend/src/app.js`. No se intentó modificar ni eliminar registros.

![Resumen sin datos personales de las consultas a clientes](jmeter/nosql/privados-resumen.png)

### 2. Corrección aplicada

En `backend/src/controllers/api/platosApiController.js` se valida `categoria` antes de consultar MongoDB. Si se recibe y no es una cadena, se devuelve HTTP 400 con `success: false`. Los filtros de texto y las consultas sin filtro siguen el comportamiento anterior. La corrección cubre el filtro GET de platos investigado y no constituye una revisión completa de todas las rutas.

### 3. Repetición y pruebas automatizadas

Se inició nuevamente MongoDB local aislado con los dos platos ficticios y el backend corregido. Se repitieron los mismos casos. El filtro CAT001 devolvió un plato, el control inexistente devolvió cero y `$ne`, `$in` y `$gt` recibieron HTTP 400. Los resultados completos con datos ficticios están en [nosql_corregido.json](jmeter/nosql/nosql_corregido.json).

![Respuesta del filtro corregido ante $ne](jmeter/nosql/nosql-corregido.png)

Se añadió `backend/test/api/platos-nosql.jest.js` para comprobar filtro válido, ausencia de filtro, los tres operadores y parámetros repetidos. Se ejecutaron esa suite y la suite existente de platos con `npm.cmd run test:jest -- --runTestsByPath test/api/platos.test.js test/api/platos-nosql.jest.js`: **14 pruebas aprobadas**. ESLint aprobó los archivos modificados y `git diff --check` no reportó errores de espacios.

### 4. Cierre

La base ficticia se ejecutó en un contenedor temporal. Tras las pruebas se detuvieron ese contenedor y los servidores usados. Los datos de clientes de Atlas no se incluyeron en capturas, archivos ni informe. Las evidencias muestran únicamente cantidades y códigos HTTP.

## Simulación acotada con ZAP

Tras cerrar la serie de carga, se utilizó ZAP 2.17.0. Se solicitó el filtro `GET /api/v1/platos?categoria=CAT001` y se limitó el contexto a esa ruta de lectura. Se activaron únicamente las reglas 40012 de XSS reflejado y 40018 de inyección SQL, con intensidad baja, umbral medio, un hilo, 100 ms de demora, un minuto máximo por regla y tres minutos por escaneo.

El registro confirmó que XSS envió 5 mensajes y SQL 7. Ambas reglas terminaron sin alertas activas. El análisis pasivo detectó una alerta de riesgo bajo y confianza media por la ausencia de `X-Content-Type-Options` en esa respuesta. Se recomienda añadir `X-Content-Type-Options: nosniff` y comprobar el resultado nuevamente. La regla SQL no equivale a una revisión completa de inyección NoSQL en MongoDB. El escaneo abarcó una sola ruta y no prueba la ausencia de otras vulnerabilidades.

ZAP informó que la instalación era antigua y que no pudo crear un perfil de Firefox. La ejecución HTTP no utilizó ese perfil y el plan finalizó correctamente. Después de las pruebas, las colecciones consultadas seguían con 7 categorías y 0 platos.

## Alcance y evidencias

La inyección NoSQL se probó en MongoDB local aislado porque el catálogo de Atlas observado estaba vacío. ZAP se ejecutó previamente sobre la API conectada a Atlas. Las pruebas son acotadas a las rutas y entradas indicadas y no constituyen una auditoría integral.

El [archivo Word](<Adjuntos de pruebas estres y seguridad.docx>) contiene las capturas. Los resultados están en [jmeter/nosql](jmeter/nosql), mientras que los reportes de ZAP están en [jmeter/atlas](jmeter/atlas).
