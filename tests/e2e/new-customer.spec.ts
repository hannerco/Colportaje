// HU-PAN-CLI-03 · Nuevo cliente, de punta a punta en móvil y escritorio (TESTING.md, flujo 3). Ronda 35 (#57): el
// cliente solo existe al guardarlo.
// Los libros se agregan con HU-PAN-CLI-04; aquí la ficha nueva lleva nombre, teléfono y cuota inicial.
import { expect, test, type Page } from '@playwright/test';

test('flujo 3: «Guardar cliente» guarda todo de una vez y lleva a su ficha', async ({ page }, testInfo) => {
  const name = `Lucía Fernanda Mejía ${testInfo.project.name}`;
  await page.goto('/clientes/nuevo');
  await expect(page.getByRole('heading', { name: 'Nuevo cliente' })).toBeVisible();
  // Vacía: no hay nada que guardar.
  await expect(page.getByRole('button', { name: 'Guardar cliente' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );

  await page.getByLabel('Nombre del cliente').fill(name);
  await page.getByLabel('Teléfono').fill('301 557 9032');
  await page.getByLabel('Valor', { exact: true }).fill('30000');
  await page.getByRole('radio', { name: 'Efectivo' }).click();

  // CA-1: Guardar muestra el resumen y, al confirmar, el Aviso y la ficha del cliente.
  await page.getByRole('button', { name: 'Guardar cliente' }).click();
  const summary = page.getByRole('alertdialog');
  await expect(summary).toContainText('Resumen');
  await summary.getByRole('button', { name: 'Guardar cliente' }).click();
  await expect(page.getByText('Cliente guardado')).toBeVisible();
  await expect(page).toHaveURL(/\/clientes\/[0-9a-f-]+$/);
  await expect(page.getByRole('heading', { name }).first()).toBeVisible();
  // Lo escrito quedó guardado: teléfono y la cuota inicial cobrada en efectivo.
  await expect(page.getByText('301 557 9032').first()).toBeVisible();
  await expect(page.getByText('Cuota inicial')).toBeVisible();
  await expect(page.getByText('Efectivo').first()).toBeVisible();
});

/** «Nuevo cliente» de la lista: el botón flotante en móvil; el del encabezado en escritorio. */
const newCustomerButton = (page: Page) =>
  page.viewportSize()!.width < 768
    ? page.getByRole('button', { name: 'Nuevo cliente' }).last()
    : page.getByRole('main').getByRole('button', { name: 'Nuevo cliente' }).first();
const unsavedSection = (page: Page) =>
  page.locator('section').filter({ has: page.getByRole('heading', { name: 'Sin guardar' }) });

test('ronda 44: lo escrito queda sin guardar; salir no pregunta, sobrevive a cerrar la app y se continúa', async ({
  page,
}, testInfo) => {
  const first = `Marina${testInfo.project.name}${Date.now()}`;
  const name = `${first} Gómez`;
  await page.goto('/clientes');
  await newCustomerButton(page).click();
  await expect(page).toHaveURL(/\/clientes\/nuevo$/);
  await page.getByLabel('Nombre del cliente').fill(name);
  await page.getByLabel('Teléfono').fill('310 555 0123');
  // Se guarda solo (en el teléfono y en la nube) y la dirección pasa a ser la del borrador.
  await expect(page.getByRole('status', { name: 'Sin guardar, guardado en la nube' })).toBeVisible();
  await expect(page).toHaveURL(/\/clientes\/nuevo\?borrador=[0-9a-f-]+$/);

  // Se cierra la app (o Android la cierra al abrir la cámara): al volver, todo sigue escrito.
  await page.reload();
  await expect(page.getByLabel('Nombre del cliente')).toHaveValue(name);
  await expect(page.getByLabel('Teléfono')).toHaveValue('310 555 0123');

  // «Atrás» del celular: sale sin preguntar y avisa.
  await page.goBack();
  await expect(page).toHaveURL(/\/clientes$/);
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await expect(page.getByText(`${first} quedó sin guardar`)).toBeVisible();
  await expect(unsavedSection(page)).toContainText(name);
  await expect(unsavedSection(page)).toContainText('310 555 0123');

  // «Nuevo cliente» pregunta primero; «Crear otro cliente» pregunta otra vez y abre uno en blanco.
  await newCustomerButton(page).click();
  const question = page.getByRole('alertdialog', { name: 'Tienes un cliente sin guardar' });
  await expect(question).toContainText(name);
  await question.getByRole('button', { name: 'Crear otro cliente' }).click();
  const again = page.getByRole('alertdialog', {
    name: `¿Dejar a ${first} sin guardar y crear otro cliente?`,
  });
  await again.getByRole('button', { name: 'Crear otro cliente' }).click();
  await expect(page).toHaveURL(/\/clientes\/nuevo\?otro=1$/);
  await expect(page.getByLabel('Nombre del cliente')).toHaveValue('');

  // Volver y continuar el que quedó: trae todo lo escrito.
  await page.goto('/clientes');
  await newCustomerButton(page).click();
  await page
    .getByRole('alertdialog', { name: 'Tienes un cliente sin guardar' })
    .getByRole('button', { name: `Continuar con ${first}` })
    .click();
  await expect(page.getByLabel('Nombre del cliente')).toHaveValue(name);

  // «Descartar» pregunta y lo borra: ya no aparece en Clientes.
  await page.getByRole('button', { name: 'Descartar' }).click();
  const discard = page.getByRole('alertdialog', { name: `¿Descartar a ${first}?` });
  await expect(discard).toContainText('Se borra lo que escribiste y sus fotos.');
  await discard.getByRole('button', { name: 'Descartar' }).click();
  await expect(page).toHaveURL(/\/clientes$/);
  await expect(unsavedSection(page)).toHaveCount(0);
});

test('ronda 44: al guardar un cliente sin guardar, deja de estar «Sin guardar» y existe como cliente', async ({
  page,
}, testInfo) => {
  const name = `Guardada${testInfo.project.name}${Date.now()}`;
  await page.goto('/clientes/nuevo');
  await page.getByLabel('Nombre del cliente').fill(name);
  await expect(page.getByRole('status', { name: 'Sin guardar, guardado en la nube' })).toBeVisible();
  await page.goto('/clientes');
  await expect(unsavedSection(page)).toContainText(name);
  await unsavedSection(page)
    .getByRole('link')
    .filter({ hasText: name })
    .or(unsavedSection(page).getByRole('link', { name: `Continuar con ${name}, sin guardar` }))
    .first()
    .click();
  await expect(page.getByLabel('Nombre del cliente')).toHaveValue(name);
  await page.getByRole('button', { name: 'Guardar cliente' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Guardar cliente' }).click();
  await expect(page).toHaveURL(/\/clientes\/[0-9a-f-]+$/);
  await page.goto(`/clientes?q=${encodeURIComponent(name)}`);
  await expect(unsavedSection(page)).toHaveCount(0);
  await expect(page.getByRole('main').getByText(name).first()).toBeVisible();
});

/** Una imagen PNG de 1×1 para la factura. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

test('ADR-0054: la foto de la factura no se pierde aunque no suba y se cierre la app', async ({
  page,
}, testInfo) => {
  const name = `Con factura ${testInfo.project.name} ${Date.now()}`;
  await page.goto('/clientes/nuevo');
  await page.getByLabel('Nombre del cliente').fill(name);
  await page
    .getByLabel('Foto de la factura')
    .setInputFiles({ name: 'factura.png', mimeType: 'image/png', buffer: PNG });
  await page.getByLabel('N.º de factura').fill('0042');

  // La red no deja subir fotos (como sin señal en la calle): el cliente se guarda igual.
  await page.route('**/storage/v1/object/**', (route) => route.abort('internetdisconnected'));
  await page.getByRole('button', { name: 'Guardar cliente' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Guardar cliente' }).click();
  await expect(page).toHaveURL(/\/clientes\/[0-9a-f-]+$/);
  const customerUrl = page.url();
  // La ficha dice que la foto quedó guardada en el teléfono.
  await expect(
    page.getByText('1 foto guardada en este teléfono. Se sube sola cuando haya señal.'),
  ).toBeVisible();

  // Se cierra la app y se vuelve a abrir con señal: la foto se sube sola y la factura aparece con su N.º.
  await page.unroute('**/storage/v1/object/**');
  await page.goto('about:blank');
  await page.goto(customerUrl);
  await expect(page.getByRole('img', { name: /Foto 1|Factura/ }).first()).toBeVisible();
  await expect(page.getByLabel('N.º de factura').first()).toHaveValue('0042');
  await expect(page.getByText(/guardada en este teléfono|Subiendo 1 foto/)).toHaveCount(0);
});
