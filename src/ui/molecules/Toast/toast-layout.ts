'use client';

import { useLayoutEffect } from 'react';

/**
 * El Aviso vive en la raíz de la app (HU-UI-15 R4): la plantilla de la pantalla le dice dónde está el contenido.
 * En escritorio sale junto a la barra lateral; en el celular, encima de la barra inferior (a la altura del botón
 * flotante, que sube por encima del aviso mientras se ve, ronda 45). Sin barra inferior (pantalla de una tarea), abajo.
 */
export function useToastLayout(mobile: boolean, bottomBar = true): void {
  useLayoutEffect(() => {
    const root = document.documentElement.style;
    root.setProperty('--layout-content-start', mobile ? '0px' : 'var(--sidebar-width)');
    root.setProperty(
      '--layout-bottom-bar',
      mobile && bottomBar
        ? 'calc(var(--size-bottom-bar-item) + var(--space-2) + var(--bottom-bar-inset))'
        : '0px',
    );
    return () => {
      root.removeProperty('--layout-content-start');
      root.removeProperty('--layout-bottom-bar');
    };
  }, [mobile, bottomBar]);
}
