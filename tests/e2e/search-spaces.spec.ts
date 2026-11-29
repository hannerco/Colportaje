// Todo buscador de lista deja escribir espacios (2026-11-27): «Solo en el input de cliente puedo poner espacio, en los
// otros no». El texto vive en la URL (`?q=`) y Ejemplares, Dinero y Abibonos lo recortaban al leerlo: el espacio se borraba
// apenas se tecleaba.
import { expect, test } from '@playwright/test';

for (const { route, label } of [
  { route: '/clientes', label: 'Buscar cliente' },
  { route: '/inventario/ejemplares', label: 'Buscar ejemplar' },
  { route: '/dinero', label: undefined },
  { route: '/dinero/abibonos', label: undefined },
]) {
  test(`el buscador de ${route} deja escribir dos palabras`, async ({ page }) => {
    await page.goto(route);
    const box = label ? page.getByRole('searchbox', { name: label }) : page.getByRole('searchbox').first();
    await box.click();
    await page.keyboard.type('salud y', { delay: 40 });
    await expect(box).toHaveValue('salud y');
  });
}
