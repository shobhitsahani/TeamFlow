/** Determine postgres-js SSL option without overriding explicit URL sslmode/ssl params. */
export function pgSslOption(url: string): "prefer" | undefined {
  return /[?&](sslmode|ssl)=/i.test(url) ? undefined : "prefer";
}
