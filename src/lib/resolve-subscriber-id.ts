export function resolveSubscriberId(
  headerValue: string | undefined,
  queryValue: string | undefined,
): string | undefined {
  return queryValue?.trim() || headerValue?.trim() || undefined;
}
