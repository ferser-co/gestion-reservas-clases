import { es } from './es';
import { en } from './en';
import type { Locale } from './types';

/**
 * El idioma se fija en el build (`PUBLIC_LOCALE=es|en`), no en tiempo de
 * ejecución: cada despliegue es un sitio distinto bajo su propia ruta, igual
 * que las plantillas. Al ser una comparación contra un literal que Vite
 * sustituye al compilar, el idioma que no toca se cae del bundle.
 *
 * El módulo lo importan tanto las páginas .astro como la isla de React, así
 * que los textos no cruzan la frontera del island como props (lo que obligaría
 * a que fueran serializables y dejaría fuera las funciones de plural).
 */
export const t: Locale = import.meta.env.PUBLIC_LOCALE === 'en' ? en : es;

export type { Locale };
