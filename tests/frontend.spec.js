const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const config = require('../backend/src/config');
const { MongoContext } = require('../backend/src/db/mongoContext');

// Imagen PNG 1x1 válida en memoria para pruebas de carga de logos y fotografías
const IMAGEN_PNG_PRUEBA = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64'
);

// Prefijo identificador para limpiar únicamente datos temporales creados por E2E
const PREFIJO_E2E = 'E2E ';
let secuenciaDocumento = Math.floor(Math.random() * 800000) + 100000;

// Generador de cédula ecuatoriana válida (módulo 10) para evitar colisiones entre navegadores
function generarCedulaValida() {
    secuenciaDocumento = (secuenciaDocumento + 1) % 900000;
    const cuerpo = String(secuenciaDocumento + 100000).padStart(6, '0');
    const primerosNueve = `172${cuerpo}`; // Provincia 17 (Pichincha), tercer dígito 2 (< 6)

    let suma = 0;
    for (let i = 0; i < 9; i += 1) {
        let numero = Number.parseInt(primerosNueve.charAt(i), 10);
        if (i % 2 === 0) {
            numero *= 2;
            if (numero > 9) {
                numero -= 9;
            }
        }
        suma += numero;
    }

    const digitoVerificador = (10 - (suma % 10)) % 10;
    return `${primerosNueve}${digitoVerificador}`;
}

// Generador de RUC ecuatoriano válido (persona natural + establecimiento 001)
function generarRucValido() {
    return `${generarCedulaValida()}001`;
}

// Función auxiliar para autenticación como Administrador (guía Lab4)
async function loginAdmin(page) {
    await page.goto('/');

    await page.getByLabel('Correo Electrónico').fill('admin@restaurante.com');
    await page.getByLabel('Contraseña').fill('admin123');

    await page.getByRole('button', {
        name: 'Ingresar Sistema'
    }).click();

    await expect(page.getByRole('heading', {
        name: /Bienvenido al Sistema, Admin Sistema/i
    })).toBeVisible();
}

// Función auxiliar para autenticación como Cajero
async function loginCajero(page) {
    await page.goto('/');

    await page.getByLabel('Correo Electrónico').fill('cajero@restaurante.com');
    await page.getByLabel('Contraseña').fill('cajero123');

    await page.getByRole('button', {
        name: 'Ingresar Sistema'
    }).click();

    await expect(page.getByRole('heading', {
        name: /Bienvenido al Sistema, Carlos Cajero/i
    })).toBeVisible();
}

// Limpieza al finalizar para no dejar archivos ni documentos basura en la base de datos
test.afterAll(async () => {
    let context = null;
    try {
        context = await MongoContext.connect(config.mongoUri, config.mongoDbName, {
            serverSelectionTimeoutMS: config.mongoTimeoutMs
        });

        const regexE2E = { $regex: `^${PREFIJO_E2E}` };
        const empresasE2E = await context.empresas.find({ nombre: regexE2E }).toArray();
        const platosE2E = await context.platos.find({ nombre: regexE2E }).toArray();

        // Eliminar cualquier archivo de imagen temporal subido por las pruebas E2E
        for (const subcarpeta of ['Logos', 'Platos']) {
            const dir = path.join(config.uploadsDir, subcarpeta);
            const archivos = await fs.promises.readdir(dir).catch(() => []);
            for (const archivo of archivos) {
                if (archivo.includes('_e2e-')) {
                    await fs.promises.unlink(path.join(dir, archivo)).catch(() => {});
                }
            }
        }

        await context.facturas.deleteMany({ 'empresa.nombre': regexE2E });
        await context.clientes.deleteMany({ nombre: regexE2E });
        await context.empresas.deleteMany({ nombre: regexE2E });
        await context.platos.deleteMany({ nombre: regexE2E });
    } catch {
        // Si la limpieza no puede conectar, no interrumpe el reporte de pruebas
    } finally {
        if (context) {
            await context.close().catch(() => {});
        }
    }
});

// Prueba 1: Verifica que la interfaz de autenticación se muestre correctamente
test('Prueba 1: debe mostrar los elementos necesarios para iniciar sesión', async ({ page }) => {
    await page.goto('/');

    // Verificar redirección a /Account/Login
    await expect(page).toHaveURL(/\/Account\/Login/);

    // Verificar encabezado y subtítulo
    await expect(page.getByRole('heading', {
        name: 'Restaurante GR07'
    })).toBeVisible();
    await expect(page.getByText('Control de Acceso')).toBeVisible();

    // Verificar campos del formulario y botón
    await expect(page.getByLabel('Correo Electrónico')).toBeVisible();
    await expect(page.getByLabel('Contraseña')).toBeVisible();
    await expect(page.getByRole('button', {
        name: 'Ingresar Sistema'
    })).toBeVisible();
});

// Prueba 2: Intentar iniciar sesión utilizando credenciales incorrectas
test('Prueba 2: debe rechazar credenciales incorrectas', async ({ page }) => {
    await page.goto('/');

    await page.getByLabel('Correo Electrónico').fill('incorrecto@restaurante.com');
    await page.getByLabel('Contraseña').fill('claveIncorrecta123');

    await page.getByRole('button', {
        name: 'Ingresar Sistema'
    }).click();

    // Verificar mensaje de alerta de error
    await expect(page.getByRole('alert')).toContainText('Correo o contraseña incorrectos');

    // Verificar que no ingresó al panel principal
    await expect(page.getByRole('heading', {
        name: /Bienvenido al Sistema/i
    })).not.toBeVisible();
});

// Prueba 3: Permitir iniciar sesión con credenciales válidas y cerrar sesión
test('Prueba 3: debe permitir iniciar sesión con credenciales válidas y cerrar sesión', async ({ page }) => {
    await loginAdmin(page);

    // Verificar rol Administrador y módulos del sistema
    await expect(page.getByRole('heading', {
        name: 'Módulos del Sistema'
    })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Empresas' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Menú (Platos)' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Facturar' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Clientes' })).toBeVisible();

    // Cerrar sesión desde la barra superior
    await page.getByRole('link', { name: 'Cerrar sesión' }).click();
    await expect(page).toHaveURL(/\/Account\/Login/);

    // Intentar volver a una ruta protegida sin sesión debe redirigir al login
    await page.goto('/Home/Index');
    await expect(page).toHaveURL(/\/Account\/Login/);
});

// Prueba 4: Control de permisos por rol (Cajero vs rutas administrativas)
test('Prueba 4: debe restringir módulos administrativos al rol Cajero (Error 403)', async ({ page }) => {
    await loginCajero(page);

    // El cajero puede ver Facturar e Historial FAC
    await expect(page.getByRole('link', { name: 'Facturar' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Historial FAC' })).toBeVisible();

    // El cajero NO debe ver enlaces de administración en la barra de navegación
    await expect(page.getByRole('link', { name: 'Empresas' })).not.toBeVisible();
    await expect(page.getByRole('link', { name: 'Menú (Platos)' })).not.toBeVisible();

    // Si intenta acceder directamente a /Empresas debe recibir Error 403
    await page.goto('/Empresas');
    await expect(page.getByRole('heading', { name: 'Error 403' })).toBeVisible();
    await expect(page.getByText('No tiene permiso para acceder a este recurso.', { exact: true })).toBeVisible();
});

// Prueba 5: Validación de formulario de Empresa con RUC inválido
test('Prueba 5: no debe registrar una empresa con un RUC inválido', async ({ page }) => {
    await loginAdmin(page);

    await page.goto('/Empresas/Crear');

    await page.getByLabel('RUC del Local').fill('1234567890001');
    await page.getByLabel('Nombre Comercial o Razón Social').fill(`${PREFIJO_E2E}Local RUC Invalido`);
    await page.locator('#logoArchivo').setInputFiles({
        name: 'e2e-logo-invalido.png',
        mimeType: 'image/png',
        buffer: IMAGEN_PNG_PRUEBA
    });

    await page.getByRole('button', { name: 'Guardar Empresa' }).click();

    // Comprobar mensaje de validación de RUC en el cliente y permanencia en /Empresas/Crear
    await expect(page.locator('#errorRuc')).toHaveText('El número de RUC ingresado no es válido para Ecuador.');
    await expect(page).toHaveURL(/\/Empresas\/Crear/);
});

// Prueba 6: Registrar y editar correctamente una Empresa / Local
test('Prueba 6: debe registrar y editar una empresa correctamente', async ({ page }, testInfo) => {
    await loginAdmin(page);

    const ruc = generarRucValido();
    const nombreInicial = `${PREFIJO_E2E}Sucursal Norte ${testInfo.project.name}`;
    const nombreEditado = `${PREFIJO_E2E}Sucursal Norte Editada ${testInfo.project.name}`;

    // Navegar desde el listado de Empresas al formulario de creación
    await page.getByRole('link', { name: 'Empresas' }).click();
    await page.getByRole('link', { name: /Registrar Nueva Empresa/i }).click();

    await page.getByLabel('RUC del Local').fill(ruc);
    await page.getByLabel('Nombre Comercial o Razón Social').fill(nombreInicial);
    await page.locator('#logoArchivo').setInputFiles({
        name: 'e2e-logo-empresa.png',
        mimeType: 'image/png',
        buffer: IMAGEN_PNG_PRUEBA
    });

    // Verificar que se activa la previsualización de la imagen
    await expect(page.locator('#vistaPrevia')).not.toHaveClass(/d-none/);

    await page.getByRole('button', { name: 'Guardar Empresa' }).click();

    // Verificar alerta de éxito y presencia en la tabla
    await expect(page.getByRole('alert')).toContainText(/Empresa LOC\d+ registrada correctamente\./);
    const filaEmpresa = page.locator('tbody tr', { hasText: nombreInicial });
    await expect(filaEmpresa).toBeVisible();
    await expect(filaEmpresa).toContainText(ruc);

    // Editar la empresa recién creada
    await filaEmpresa.getByRole('link', { name: /Editar/i }).click();
    await expect(page.getByRole('heading', { name: 'Modificar Empresa / Local' })).toBeVisible();

    await page.getByLabel('Nombre Comercial').fill(nombreEditado);
    await page.getByRole('button', { name: 'Guardar Cambios' }).click();

    await expect(page.getByRole('alert')).toContainText(/Empresa LOC\d+ actualizada correctamente\./);
    await expect(page.locator('tbody tr', { hasText: nombreEditado })).toBeVisible();
});

// Prueba 7: Eliminar una Empresa / Local
test('Prueba 7: debe eliminar una empresa correctamente', async ({ page }, testInfo) => {
    await loginAdmin(page);

    const ruc = generarRucValido();
    const nombreEliminar = `${PREFIJO_E2E}Local Eliminar ${testInfo.project.name}`;

    await page.goto('/Empresas/Crear');
    await page.getByLabel('RUC del Local').fill(ruc);
    await page.getByLabel('Nombre Comercial o Razón Social').fill(nombreEliminar);
    await page.locator('#logoArchivo').setInputFiles({
        name: 'e2e-logo-eliminar.png',
        mimeType: 'image/png',
        buffer: IMAGEN_PNG_PRUEBA
    });
    await page.getByRole('button', { name: 'Guardar Empresa' }).click();

    const fila = page.locator('tbody tr', { hasText: nombreEliminar });
    await expect(fila).toBeVisible();

    // Presionar el botón Eliminar de la fila y confirmar en la pantalla de advertencia
    await fila.getByTitle('Eliminar').click();
    await expect(page.getByRole('heading', { name: /Confirmas eliminar este local/i })).toBeVisible();
    await expect(page.getByText(nombreEliminar)).toBeVisible();

    await page.getByRole('button', { name: 'Sí, Eliminar Definitivamente' }).click();

    await expect(page.getByRole('alert')).toContainText(/Empresa LOC\d+ eliminada correctamente\./);
    await expect(page.locator('tbody tr', { hasText: nombreEliminar })).not.toBeVisible();
});

// Prueba 8: Validación de formulario de Plato con precio cero o inválido
test('Prueba 8: no debe registrar un plato con precio menor o igual a cero', async ({ page }) => {
    await loginAdmin(page);

    await page.goto('/Platos/Crear');

    await page.getByLabel('Nombre del Plato').fill(`${PREFIJO_E2E}Plato Precio Cero`);
    await page.getByLabel('Categoría del Plato').selectOption('CAT001');
    await page.getByLabel('Precio de Venta ($)').fill('0.00');
    await page.getByLabel('Descripción del Plato').fill('Plato de prueba con precio inválido');
    await page.locator('#fotoArchivo').setInputFiles({
        name: 'e2e-plato-invalido.png',
        mimeType: 'image/png',
        buffer: IMAGEN_PNG_PRUEBA
    });

    await page.getByRole('button', { name: 'Guardar Plato' }).click();

    // Verificar mensaje de error del precio en el frontend
    await expect(page.locator('#errorPrecio')).toHaveText('El precio debe ser un número mayor a 0.');
    await expect(page).toHaveURL(/\/Platos\/Crear/);
});

// Prueba 9: Registrar, visualizar por categoría y editar un Plato del menú
test('Prueba 9: debe registrar y editar un plato en el catálogo correctamente', async ({ page }, testInfo) => {
    await loginAdmin(page);

    const nombrePlato = `${PREFIJO_E2E}Churrasco Especial ${testInfo.project.name}`;
    const nombrePlatoEditado = `${PREFIJO_E2E}Churrasco Premium ${testInfo.project.name}`;

    await page.getByRole('link', { name: 'Menú (Platos)' }).click();
    await page.getByRole('link', { name: /Agregar Nuevo Plato/i }).click();

    await page.getByLabel('Nombre del Plato').fill(nombrePlato);
    await page.getByLabel('Categoría del Plato').selectOption({ label: 'Platos Fuertes' });
    await page.getByLabel('Precio de Venta ($)').fill('12.50');
    await page.getByLabel('Descripción del Plato').fill('Carne asada con papas, huevo y ensalada fresca.');
    await page.locator('#fotoArchivo').setInputFiles({
        name: 'e2e-plato-churrasco.png',
        mimeType: 'image/png',
        buffer: IMAGEN_PNG_PRUEBA
    });

    await expect(page.locator('#vistaPrevia')).not.toHaveClass(/d-none/);
    await page.getByRole('button', { name: 'Guardar Plato' }).click();

    // Comprobar alerta y visualización en el grupo Platos Fuertes
    await expect(page.getByRole('alert')).toContainText('creado con éxito');
    const filaPlato = page.locator('tbody tr', { hasText: nombrePlato });
    await expect(filaPlato).toBeVisible();
    await expect(filaPlato).toContainText('$12.50');

    // Editar nombre y precio del plato
    await filaPlato.getByRole('link', { name: /Editar/i }).click();
    await expect(page.getByRole('heading', { name: 'Modificar Plato del Menú' })).toBeVisible();

    await page.getByLabel('Nombre del Plato').fill(nombrePlatoEditado);
    await page.getByLabel('Precio de Venta ($)').fill('15.00');
    await page.getByRole('button', { name: 'Guardar Cambios' }).click();

    await expect(page.getByRole('alert')).toContainText('se actualizó correctamente');
    const filaEditada = page.locator('tbody tr', { hasText: nombrePlatoEditado });
    await expect(filaEditada).toBeVisible();
    await expect(filaEditada).toContainText('$15.00');
});

// Prueba 10: Eliminar un Plato del menú
test('Prueba 10: debe eliminar un plato del catálogo correctamente', async ({ page }, testInfo) => {
    await loginAdmin(page);

    const nombrePlato = `${PREFIJO_E2E}Plato Eliminar ${testInfo.project.name}`;

    await page.goto('/Platos/Crear');
    await page.getByLabel('Nombre del Plato').fill(nombrePlato);
    await page.getByLabel('Categoría del Plato').selectOption('CAT001');
    await page.getByLabel('Precio de Venta ($)').fill('6.00');
    await page.getByLabel('Descripción del Plato').fill('Plato temporal para prueba de eliminación.');
    await page.locator('#fotoArchivo').setInputFiles({
        name: 'e2e-plato-eliminar.png',
        mimeType: 'image/png',
        buffer: IMAGEN_PNG_PRUEBA
    });
    await page.getByRole('button', { name: 'Guardar Plato' }).click();

    const fila = page.locator('tbody tr', { hasText: nombrePlato });
    await expect(fila).toBeVisible();

    await fila.getByRole('link', { name: /Eliminar/i }).click();
    await expect(page.getByRole('heading', { name: /Quitar este plato del menú/i })).toBeVisible();

    await page.getByRole('button', { name: 'Sí, Eliminar Definitivamente' }).click();

    await expect(page.getByRole('alert')).toContainText('fue retirado del menú correctamente');
    await expect(page.locator('tbody tr', { hasText: nombrePlato })).not.toBeVisible();
});

// Prueba 11: Validaciones en Punto de Venta (sin platos seleccionados y botón Consumidor Final)
test('Prueba 11: debe validar selección de platos y carga de Consumidor Final en Facturación', async ({ page }, testInfo) => {
    await loginAdmin(page);

    // Asegurar una empresa disponible para poder enviar el formulario
    const nombreEmpresa = `${PREFIJO_E2E}Matriz Validacion ${testInfo.project.name}`;
    await page.goto('/Empresas/Crear');
    await page.getByLabel('RUC del Local').fill(generarRucValido());
    await page.getByLabel('Nombre Comercial o Razón Social').fill(nombreEmpresa);
    await page.locator('#logoArchivo').setInputFiles({
        name: 'e2e-logo-val.png',
        mimeType: 'image/png',
        buffer: IMAGEN_PNG_PRUEBA
    });
    await page.getByRole('button', { name: 'Guardar Empresa' }).click();
    await expect(page).toHaveURL(/\/Empresas$/);

    // Ir a Facturación
    await page.goto('/Facturacion/Crear');

    // Probar botón "Cargar Consumidor Final"
    await page.getByLabel('Nombre', { exact: true }).fill('Otro');
    await page.getByRole('button', { name: 'Cargar Consumidor Final' }).click();
    await expect(page.getByLabel('Cédula / Identificación')).toHaveValue('9999999999');
    await expect(page.getByLabel('Nombre', { exact: true })).toHaveValue('Consumidor');
    await expect(page.getByLabel('Apellido', { exact: true })).toHaveValue('Final');

    // Seleccionar sucursal pero dejar todas las cantidades en 0
    await page.getByLabel('Sucursal Emisora').selectOption({ label: nombreEmpresa });
    await page.getByRole('button', { name: 'Generar Factura' }).click();

    // Debe mostrar alerta indicando que se requiere al menos un plato con cantidad > 0
    await expect(page.getByRole('alert')).toContainText('Debes seleccionar al menos un plato con una cantidad válida.');
});

// Prueba 12: Flujo End-to-End Completo del Programa (Empresa -> Plato -> Facturación -> Ver Factura -> Historial -> Clientes -> Búsqueda AJAX)
test('Prueba 12: debe completar todo el flujo E2E de facturación, historial y registro de cliente', async ({ page }, testInfo) => {
    await loginAdmin(page);

    const rucEmpresa = generarRucValido();
    const nombreEmpresa = `${PREFIJO_E2E}Sucursal Central ${testInfo.project.name}`;
    const nombrePlato = `${PREFIJO_E2E}Bandeja Completa ${testInfo.project.name}`;
    const cedulaCliente = generarCedulaValida();
    const nombreCliente = `${PREFIJO_E2E}Andrea`;
    const apellidoCliente = 'Morales';
    const correoCliente = `andrea.${testInfo.project.name}@prueba.com`;

    // 1. Registrar Sucursal Emisora
    await page.getByRole('link', { name: 'Empresas' }).click();
    await page.getByRole('link', { name: /Registrar Nueva Empresa/i }).click();
    await page.getByLabel('RUC del Local').fill(rucEmpresa);
    await page.getByLabel('Nombre Comercial o Razón Social').fill(nombreEmpresa);
    await page.locator('#logoArchivo').setInputFiles({
        name: 'e2e-logo-central.png',
        mimeType: 'image/png',
        buffer: IMAGEN_PNG_PRUEBA
    });
    await page.getByRole('button', { name: 'Guardar Empresa' }).click();
    await expect(page.locator('tbody tr', { hasText: nombreEmpresa })).toBeVisible();

    // 2. Registrar Plato de $10.00 en la categoría Platos Fuertes (CAT003)
    await page.getByRole('link', { name: 'Menú (Platos)' }).click();
    await page.getByRole('link', { name: /Agregar Nuevo Plato/i }).click();
    await page.getByLabel('Nombre del Plato').fill(nombrePlato);
    await page.getByLabel('Categoría del Plato').selectOption({ label: 'Platos Fuertes' });
    await page.getByLabel('Precio de Venta ($)').fill('10.00');
    await page.getByLabel('Descripción del Plato').fill('Plato principal para prueba integral de facturación.');
    await page.locator('#fotoArchivo').setInputFiles({
        name: 'e2e-plato-central.png',
        mimeType: 'image/png',
        buffer: IMAGEN_PNG_PRUEBA
    });
    await page.getByRole('button', { name: 'Guardar Plato' }).click();
    await expect(page.locator('tbody tr', { hasText: nombrePlato })).toBeVisible();

    // 3. Emitir Factura en el Punto de Venta con un cliente nuevo
    await page.getByRole('link', { name: 'Facturar' }).click();
    await expect(page.getByRole('heading', { name: 'Módulo de Facturación' })).toBeVisible();

    // Ingresar cédula válida nueva y esperar respuesta de búsqueda automática AJAX
    await page.getByLabel('Cédula / Identificación').fill(cedulaCliente);
    await expect(page.locator('#cedulaHelp')).toContainText('Cliente no encontrado. Complete los datos manualmente.');

    await page.getByLabel('Nombre', { exact: true }).fill(nombreCliente);
    await page.getByLabel('Apellido', { exact: true }).fill(apellidoCliente);
    await page.getByLabel('Teléfono (Opcional)').fill('0998765432');
    await page.getByLabel('Correo Electrónico (Opcional)').fill(correoCliente);
    await page.getByLabel('Sucursal Emisora').selectOption({ label: nombreEmpresa });

    // Desplegar categoría "Platos Fuertes" en el acordeón y seleccionar cantidad = 2
    await page.getByRole('button', { name: /Platos Fuertes/i }).click();
    const inputCantidad = page.getByLabel(`Cantidad de ${nombrePlato}`);
    await expect(inputCantidad).toBeVisible();
    await inputCantidad.fill('2');

    await page.getByRole('button', { name: 'Generar Factura' }).click();

    // 4. Verificar comprobante generado (/Facturacion/VerFactura/FAC...)
    // Cálculos esperados para 2 x $10.00:
    // Subtotal = $20.00 | IVA (15%) = $3.00 | Servicio (10% de 23.00) = $2.30 | Total = $25.30
    await expect(page).toHaveURL(/\/Facturacion\/VerFactura\/FAC\d+/);
    const codigoFactura = (await page.locator('.badge.bg-danger').textContent()).trim();
    expect(codigoFactura).toMatch(/^FAC\d+$/);

    await expect(page.getByRole('heading', { name: nombreEmpresa })).toBeVisible();
    await expect(page.getByText(`${nombreCliente} ${apellidoCliente}`)).toBeVisible();
    await expect(page.getByText(cedulaCliente)).toBeVisible();
    await expect(page.getByText(nombrePlato)).toBeVisible();
    await expect(page.getByText('$25.30').first()).toBeVisible();

    // 5. Verificar que la factura aparece en el Historial de Facturas Guardadas
    await page.getByRole('link', { name: 'Historial FAC' }).click();
    await expect(page.getByRole('heading', { name: 'Facturas Guardadas' })).toBeVisible();
    const filaFactura = page.locator('tbody tr', { hasText: codigoFactura });
    await expect(filaFactura).toBeVisible();
    await expect(filaFactura).toContainText(nombreEmpresa);
    await expect(filaFactura).toContainText(`${nombreCliente} ${apellidoCliente}`);

    // 6. Verificar que el nuevo cliente quedó registrado en el módulo Clientes
    await page.getByRole('link', { name: 'Clientes' }).click();
    await expect(page.getByRole('heading', { name: 'Clientes Registrados' })).toBeVisible();
    const filaCliente = page.locator('tbody tr', { hasText: cedulaCliente });
    await expect(filaCliente).toBeVisible();
    await expect(filaCliente).toContainText(`${nombreCliente} ${apellidoCliente}`);

    // 7. Verificar búsqueda automática AJAX en Facturación para el cliente ya registrado
    await page.getByRole('link', { name: 'Facturar' }).click();
    await page.getByLabel('Cédula / Identificación').fill(cedulaCliente);
    await expect(page.locator('#cedulaHelp')).toContainText(`Cliente encontrado: ${nombreCliente} ${apellidoCliente}`);
    await expect(page.getByLabel('Correo Electrónico (Opcional)')).toHaveValue(correoCliente);
});
