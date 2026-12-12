/**
 * Where the concepts are listed: the Academy's Concepts screen. Each concept has one page, its
 * film and its words together, at `/doctrine/<id>` (ADR-0030, 2026-12-12). Kept apart from the
 * concept data so the router can name these addresses without loading every concept.
 */
export const CONCEPTS_ROUTE = "/academy#academy-concepts";
export const conceptRoute = (id: string) => `/doctrine/${id}`;
