import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

/**
 * La demo se publica bajo un subdirectorio de ctgcode.com
 * (`/automatizacion-control-acceso`), así que la base llega por entorno.
 * En local, sin variable, cuelga de la raíz.
 */
const basePath = process.env.BASE_PATH || '/';

/**
 * Sin sitemap a propósito. Esto es una demo de un negocio que no existe: sale
 * con `noindex` (ver Layout.astro) y anunciarla en un sitemap sería pedir lo
 * contrario en el mismo despliegue. `PUBLIC_DEMO` se lee vía `import.meta.env`
 * en el Layout y en robots.txt.ts.
 */
export default defineConfig({
  site: 'https://ctgcode.com',
  base: basePath,
  trailingSlash: 'never',
  build: {
    format: 'directory',
    /**
     * La hoja es pequeña y pedirla aparte costaba un viaje de red que bloquea
     * el render. Inlinearla la saca de la ruta crítica.
     */
    inlineStylesheets: 'always',
  },
  integrations: [react()],
  vite: {
    plugins: [tailwindcss()],
  },
});
