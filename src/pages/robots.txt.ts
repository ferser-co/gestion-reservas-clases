import type { APIRoute } from 'astro';

/**
 * En modo demo no se anuncia ningún sitemap: la página pide `noindex` y
 * ofrecerle un sitemap al rastreador sería pedir lo contrario en el mismo
 * despliegue. Fuera de la demo tampoco hay sitemap que anunciar —esto es una
 * sola página—, así que el archivo se queda en lo mínimo honesto.
 */
export const GET: APIRoute = () =>
  new Response('User-agent: *\nAllow: /\n', {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
