# Documento de flujos principales (Frontend Restaurante)

Este frontend consume **únicamente** los endpoints reales del backend (`/api/v1` y recursos estáticos `/Uploads`) sin modificar el backend.

## Configuración previa
- Backend corriendo en `http://localhost:3000` (o el puerto configurado en `backend/.env`).
- MongoDB disponible y base inicializada (el backend siembra categorías y empleados al iniciar).
- Frontend con la URL del backend en `frontend/.env` (`VITE_API_BASE_URL` y `VITE_BACKEND_ORIGIN`).

## 1) Ver estado del sistema (Dashboard)
1. Abrir la app en el navegador.
2. La pantalla **Inicio** llama a `GET /api/v1/health`.
3. También consulta conteos reales con `GET /api/v1/clientes`, `GET /api/v1/categorias`, `GET /api/v1/platos`, `GET /api/v1/empresas` y `GET /api/v1/facturas`.
4. Si el backend/MongoDB no está disponible, se muestra el error devuelto por la API.

## 2) Gestionar clientes
**Endpoints:** `GET /api/v1/clientes`, `GET /api/v1/clientes?cedula=...`, `GET /api/v1/clientes/:id`, `POST /api/v1/clientes`, `PUT /api/v1/clientes/:id`, `DELETE /api/v1/clientes/:id`.

- **Listar:** entrar a “Clientes”; la tabla se carga con `GET /api/v1/clientes`.
- **Buscar por cédula:** escribir la cédula y pulsar “Buscar” (usa `?cedula=`).
- **Crear:** botón “Nuevo cliente”, completar nombre, apellido, cédula (válida), teléfono/correo opcionales, y guardar (POST).
- **Editar:** botón “Editar” en la fila, modificar datos y guardar (PUT).
- **Eliminar:** botón “Eliminar” (DELETE). Si el cliente tiene facturas, el backend responde conflicto y se muestra el mensaje.

## 3) Gestionar categorías
**Endpoints:** `GET/POST/PUT/DELETE /api/v1/categorias` y `GET /api/v1/categorias/:id`.

- **Listar:** entrar a “Categorías” (GET).
- **Crear:** “Nueva categoría”, ingresar nombre y guardar (POST).
- **Editar:** “Editar”, cambiar nombre y guardar (PUT).
- **Eliminar:** “Eliminar” (DELETE). Si la categoría tiene platos asociados, el backend rechaza la operación y la UI muestra el error.

## 4) Gestionar platos
**Endpoints:** `GET /api/v1/platos`, `GET /api/v1/platos?categoria=CAT...`, `GET /api/v1/platos/:id`, `POST /api/v1/platos`, `PUT /api/v1/platos/:id`, `DELETE /api/v1/platos/:id`.

- **Listar:** entrar a “Platos” (GET). Se pueden filtrar por categoría (`?categoria=`).
- **Crear:** “Nuevo plato”, completar nombre, descripción, precio (> 0), categoría y opcionalmente imagen (cadena URL/ruta). Guardar (POST JSON).
- **Editar:** “Editar”, ajustar campos y guardar (PUT).
- **Eliminar:** “Eliminar” (DELETE).

## 5) Gestionar empresas
**Endpoints:** `GET/POST/PUT/DELETE /api/v1/empresas` y `GET /api/v1/empresas/:id`.

- **Listar:** entrar a “Empresas” (GET). El logo se muestra desde `/Uploads/...` del backend.
- **Crear:** “Nueva empresa”, ingresar RUC (válido), nombre y seleccionar logo (obligatorio). Guardar (POST multipart/form-data con campo `logo`).
- **Editar:** “Editar”, modificar RUC/nombre y opcionalmente subir un nuevo logo. Guardar (PUT multipart; si no se envía logo, el backend conserva el actual).
- **Eliminar:** “Eliminar” (DELETE).

## 6) Emitir una factura (flujo principal)
**Endpoints usados:** `GET /api/v1/clientes`, `GET /api/v1/empresas`, `GET /api/v1/platos`, `POST /api/v1/facturas`.

1. Entrar a “Nueva factura”.
2. Seleccionar **empresa** (cargada desde API).
3. Seleccionar **cliente** (cargado desde API) o buscarlo por cédula.
4. Indicar **ID de empleado** (el API lo exige; ejemplo sembrado por backend: `EMP001`).
5. Agregar platos y cantidades al detalle.
6. Revisar la vista previa local (referencial) y pulsar **Emitir factura**.
7. El frontend envía `POST /api/v1/facturas` con `{ idCliente, idEmpresa, idEmpleado, detalles: [{ idPlato, cantidad }] }`.
8. El backend calcula subtotal/IVA/servicio/total, guarda la factura y responde la factura real emitida; la UI la muestra.

## 7) Consultar y anular facturas
**Endpoints:** `GET /api/v1/facturas`, `GET /api/v1/facturas?desde=&hasta=`, `GET /api/v1/facturas/:id`, `DELETE /api/v1/facturas/:id`.

- **Listar:** entrar a “Facturas” (GET).
- **Filtrar por fechas:** indicar `Desde`/`Hasta` y aplicar (GET con query params).
- **Ver detalle:** botón “Ver” (GET por id). Se muestra cliente, empresa, empleado, detalle y totales reales.
- **Anular:** botón “Anular” (DELETE). El backend marca la factura como `ANULADA` y la UI refresca el listado/detalle.

## Notas de cobertura
- El frontend cubre todos los endpoints REST expuestos en `/api/v1`: health, clientes, categorías, platos, empresas y facturación.
- El backend no expone un endpoint API para listar empleados; por eso el ID de empleado se ingresa manualmente en la factura (usando IDs reales existentes, p. ej. `EMP001`).
- La autenticación web del backend (sesión/EJS en `/Account/Login`) es independiente de la API REST; este frontend usa la API REST real.
