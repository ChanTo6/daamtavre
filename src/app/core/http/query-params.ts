/**
 * Builds an HttpClient-compatible query param record from an arbitrary params
 * object, dropping any entry whose value is `null`, `undefined`, or an empty
 * string. All surviving values are stringified.
 */
export function buildQueryParams(params: object): Record<string, string> {
  const query: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value == null || value === '') continue;
    query[key] = String(value);
  }
  return query;
}
