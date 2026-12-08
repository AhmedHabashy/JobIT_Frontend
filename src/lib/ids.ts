const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * True when `value` is a canonical UUID. Used to validate ids taken from the URL
 * before they are used in an API path — the backend only ever issues UUIDs, so
 * anything else (e.g. an encoded `../` segment) is a crafted or broken link.
 */
export function isUuid(value: string): boolean {
  return UUID.test(value);
}
