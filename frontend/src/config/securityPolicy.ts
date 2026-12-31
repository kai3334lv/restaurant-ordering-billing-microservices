// What the built pages are allowed to load. The browser refuses everything else, so text that
// slips into a page cannot run as a script or send data to another website.

/** The policy for a build that talks to `apiBaseUrl`: a path, a full address, or nothing. */
export function securityPolicy(apiBaseUrl: string | null): string {
  // A path such as /api is on our own website, which 'self' already covers.
  const elsewhere = apiBaseUrl?.startsWith('http') ? [new URL(apiBaseUrl).origin] : [];
  const rules: [string, ...string[]][] = [
    ['default-src', "'self'"],
    ['script-src', "'self'"],
    ['style-src', "'self'"],
    // Restaurant logos and cover pictures may be kept on another https address.
    ['img-src', "'self'", 'data:', 'https:'],
    ['connect-src', "'self'", ...elsewhere],
    ['object-src', "'none'"],
    ['base-uri', "'self'"],
    ['form-action', "'self'"],
  ];
  return rules.map((rule) => rule.join(' ')).join('; ');
}
