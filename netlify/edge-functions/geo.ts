/**
 * GET /api/geo → { "country": "TN" }
 *
 * Netlify looks up the visitor's country at the edge and passes it in `context.geo`, for
 * free and with no API key. Only the country code is returned; nothing is logged or stored.
 */
interface GeoContext {
  geo?: { country?: { code?: string } };
}

export default (_request: Request, context: GeoContext): Response =>
  Response.json(
    { country: context.geo?.country?.code ?? null },
    { headers: { 'cache-control': 'private, no-store' } },
  );

export const config = { path: '/api/geo' };
