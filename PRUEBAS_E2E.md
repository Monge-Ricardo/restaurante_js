# Guía y Documentación de Pruebas End-to-End (E2E) — RestauranteJS

Este documento detalla la configuración de **Playwright** (en **Chromium** y **Firefox**) realizada tomando como referencia la estructura de `Lab4`, el listado completo de las pruebas End-to-End implementadas sobre el frontend de **RestauranteJS**, y los comandos para que puedas ejecutarlas, inspeccionarlas en vivo y abrir el reporte HTML por tu cuenta.

---

## 1. Estructura y Configuración (Basada en `Lab4`)

Al igual que en `Lab4`, la configuración E2E se ubica en la raíz de `restaurante_js`:

```text
restaurante_js/
├─ package.json              # Scripts npm para ejecutar Playwright E2E
├─ playwright.config.js      # Configuración de Chromium, Firefox, reportes y webServer
├─ PRUEBAS_E2E.md            # Esta guía de ejecución y catálogo de pruebas
├─ playwright-report/        # Reporte HTML autogenerado tras correr las pruebas
└─ tests/
   └─ frontend.spec.js       # Suite de 12 pruebas E2E (24 ejecuciones en total)
```

### Puntos clave de `playwright.config.js`
- **Navegadores configurados (`projects`)**:
  - `chromium` (`Desktop Chrome`)
  - `firefox` (`Desktop Firefox`)
- **Servidor automático (`webServer`)**: Levanta automáticamente `node backend/server.js` en `http://localhost:3000` si no está corriendo (`reuseExistingServer: true`).
- **Reportes (`reporter`)**: Salida en consola (`list`) y reporte visual (`html` en `playwright-report/`).
- **Evidencias de depuración**: Captura automática de pantalla (`screenshot: 'only-on-failure'`) y traza interactiva (`trace: 'retain-on-failure'`).
- **Ejecución secuencial (`workers: 1`) y limpieza (`afterAll`)**: Evita colisiones de IDs secuenciales (`LOC`, `PLA`, `FAC`, `CLI`) en MongoDB entre navegadores y elimina al finalizar únicamente los registros y archivos temporales con prefijo `E2E `, conservando intactos tus datos reales.

---

## 2. Requisitos Previos

1. Ubicarte en la carpeta `restaurante_js`:
   ```powershell
   cd restaurante_js
   ```
2. Verificar que `backend/.env` tenga configurada la conexión a MongoDB (`MONGODB_URI`) y las contraseñas semilla (`SEED_ADMIN_PASSWORD=admin123`, `SEED_CAJERO_PASSWORD=cajero123`).
3. Si ejecutas el proyecto en una computadora nueva donde aún no estén descargados los navegadores de Playwright:
   ```powershell
   npm install
   npx playwright install chromium firefox
   ```

---

## 3. Cómo Probar y Ejecutar las Pruebas por tu Parte

Desde una terminal dentro de la carpeta `restaurante_js`, tienes disponibles los siguientes comandos:

### A. Ejecutar toda la suite en Chromium y Firefox (Modo Headless)
Ejecuta las **12 pruebas en Chromium** y las **12 pruebas en Firefox** (24 pruebas en total):
```powershell
npm run test:e2e
```
*(Equivalente directo a `npx playwright test`)*

### B. Ejecutar en un solo navegador
Solo en **Chromium**:
```powershell
npm run test:e2e:chromium
```
Solo en **Firefox**:
```powershell
npm run test:e2e:firefox
```

### C. Ver los navegadores ejecutando el flujo en vivo (Modo Headed)
Abre las ventanas reales de Chromium y Firefox para observar cómo Playwright llena los formularios, sube imágenes y emite facturas:
```powershell
npm run test:e2e:headed
```
Si deseas verlo más despacio o en un solo navegador:
```powershell
npx playwright test --project=chromium --headed
```

### D. Modo Interactivo UI de Playwright (Recomendado para revisión y capturas)
Abre el panel visual de Playwright donde puedes ejecutar prueba por prueba, ver la línea de tiempo del DOM y revisar peticiones de red:
```powershell
npm run test:e2e:ui
```

### E. Ejecutar una sola prueba específica
Puedes filtrar cualquier prueba por su número o título con `-g`:
```powershell
npx playwright test -g "Prueba 12"
```

### F. Visualizar el Reporte HTML de resultados
Al terminar `npm run test:e2e`, abre el informe HTML detallado en tu navegador:
```powershell
npm run test:e2e:report
```
*(Equivalente a `npx playwright show-report`)*

---

## 4. Catálogo de Pruebas Implementadas (`tests/frontend.spec.js`)

La suite consta de **12 escenarios End-to-End** que se ejecutan tanto en **Chromium** como en **Firefox** (**24 pruebas ejecutadas**), cubriendo desde el login y la seguridad por roles hasta el flujo transaccional completo de facturación.

| # | Prueba en `frontend.spec.js` | Módulo | Tipo | Qué valida |
|---|---|---|---|---|
| **1** | `Prueba 1: debe mostrar los elementos necesarios para iniciar sesión` | Autenticación (`/Account/Login`) | Interfaz / Smoke | Redirección desde `/` hacia `/Account/Login`, encabezado `Restaurante GR07`, subtítulo `Control de Acceso`, campos `Correo Electrónico`, `Contraseña` y botón `Ingresar Sistema`. |
| **2** | `Prueba 2: debe rechazar credenciales incorrectas` | Autenticación (`/Account/Login`) | Negativa | Ingreso de correo y clave inválidos, visualización de alerta `Correo o contraseña incorrectos` y bloqueo de acceso al panel principal. |
| **3** | `Prueba 3: debe permitir iniciar sesión con credenciales válidas y cerrar sesión` | Autenticación / Panel (`/Home/Index`) | Positiva / Seguridad | Inicio de sesión como `admin@restaurante.com`, saludo `¡Bienvenido al Sistema, Admin Sistema!`, enlaces de navegación habilitados, cierre de sesión (`Cerrar sesión`) y redirección al login al intentar abrir `/Home/Index` sin sesión activa. |
| **4** | `Prueba 4: debe restringir módulos administrativos al rol Cajero (Error 403)` | Seguridad y Roles (`Cajero`) | Seguridad / Autorización | Inicio de sesión como `cajero@restaurante.com`, visibilidad exclusiva de `Facturar` e `Historial FAC`, ocultamiento de `Empresas` y `Menú (Platos)`, y bloqueo con vista `Error 403` (`No tiene permiso para acceder a este recurso.`) al navegar directamente a `/Empresas`. |
| **5** | `Prueba 5: no debe registrar una empresa con un RUC inválido` | Empresas (`/Empresas/Crear`) | Validación Negativa | Validación de RUC ecuatoriano en el frontend (`#errorRuc`: `El número de RUC ingresado no es válido para Ecuador.`) impidiendo el envío de un RUC inválido (`1234567890001`). |
| **6** | `Prueba 6: debe registrar y editar una empresa correctamente` | Empresas (`/Empresas`) | CRUD (Crear + Editar) | Registro de local con RUC ecuatoriano válido (módulo 10), carga de logotipo PNG, previsualización `#vistaPrevia`, alerta `Empresa LOC... registrada correctamente.`, verificación en tabla y posterior edición del Nombre Comercial (`actualizada correctamente`). |
| **7** | `Prueba 7: debe eliminar una empresa correctamente` | Empresas (`/Empresas/Eliminar/:id`) | CRUD (Eliminar) | Creación de local, acceso a vista de confirmación `¿Confirmas eliminar este local?`, confirmación definitiva, alerta de éxito y desaparición del registro en la tabla. |
| **8** | `Prueba 8: no debe registrar un plato con precio menor o igual a cero` | Platos (`/Platos/Crear`) | Validación Negativa | Intento de guardar un plato con precio `0.00`, comprobando que el validador del formulario muestra `#errorPrecio` con `El precio debe ser un número mayor a 0.` sin abandonar la página. |
| **9** | `Prueba 9: debe registrar y editar un plato en el catálogo correctamente` | Platos (`/Platos`) | CRUD (Crear + Editar) | Creación de plato en categoría `Platos Fuertes` con precio `$12.50` y fotografía PNG, previsualización de imagen, agrupación por categoría en catálogo y edición posterior de nombre y precio a `$15.00`. |
| **10** | `Prueba 10: debe eliminar un plato del catálogo correctamente` | Platos (`/Platos/Eliminar/:id`) | CRUD (Eliminar) | Creación de plato temporal, navegación a la pantalla `¿Quitar este plato del menú?`, eliminación definitiva, alerta `fue retirado del menú correctamente` y verificación de ausencia en la tabla. |
| **11** | `Prueba 11: debe validar selección de platos y carga de Consumidor Final en Facturación` | Facturación (`/Facturacion/Crear`) | Funcional / Validación | Acción del botón `Cargar Consumidor Final` (`9999999999`, `Consumidor Final`) y validación del backend al intentar emitir factura con todas las cantidades en `0` (`Debes seleccionar al menos un plato con una cantidad válida.`). |
| **12** | `Prueba 12: debe completar todo el flujo E2E de facturación, historial y registro de cliente` | **Flujo Completo E2E** (`Empresas` → `Platos` → `Facturación` → `VerFactura` → `Historial FAC` → `Clientes`) | **Integración E2E Completa** | Recorre todo el flujo del sistema de principio a fin (detallado abajo). |

---

## 5. Detalle del Flujo Completo del Programa (`Prueba 12`)

La **Prueba 12** valida la integración completa de todos los módulos del frontend y backend:

1. **Autenticación**: Inicia sesión como Administrador (`admin@restaurante.com`).
2. **Alta de Sucursal Emisora**: Crea una nueva empresa en `/Empresas/Crear` con RUC ecuatoriano válido y logotipo.
3. **Alta de Plato en el Menú**: Registra un plato de `$10.00` en la categoría `Platos Fuertes` con fotografía en `/Platos/Crear`.
4. **Búsqueda AJAX de Cliente Nuevo**: En `/Facturacion/Crear`, ingresa una cédula ecuatoriana válida de 10 dígitos y comprueba que la consulta asíncrona (`/Facturacion/BuscarCliente`) responde `Cliente no encontrado. Complete los datos manualmente.`.
5. **Emisión de Factura**: Completa los datos del nuevo cliente, selecciona la sucursal creada, despliega el acordeón Bootstrap de `Platos Fuertes`, asigna cantidad `2` al plato y presiona `Generar Factura`.
6. **Verificación del Comprobante (`/Facturacion/VerFactura/FAC...`)**: Comprueba código secuencial `FAC...`, datos de sucursal y cliente, detalle del plato y cálculos exactos:
   - Subtotal Neto (`2 × $10.00`): **`$20.00`**
   - IVA 15%: **`$3.00`**
   - Tarifa de servicio 10% (sobre `$23.00`): **`$2.30`**
   - **Total a Pagar**: **`$25.30`**
7. **Historial de Facturas (`/Facturacion/FacturasGuardadas`)**: Navega a `Historial FAC` y verifica que el comprobante emitido aparece listado con su sucursal y cliente.
8. **Catálogo de Clientes (`/Clientes`)**: Navega a `Clientes` y comprueba que el nuevo cliente quedó registrado automáticamente con su cédula y nombre completo.
9. **Re-verificación AJAX de Cliente Existente**: Regresa a `Facturar`, digita nuevamente la cédula del cliente recién creado y comprueba que ahora autocompleta sus datos mostrando `Cliente encontrado: ...`.
