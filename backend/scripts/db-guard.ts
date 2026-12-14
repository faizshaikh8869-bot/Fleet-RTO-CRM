export function assertAllowedTestDb(): { hostname: string; username: string } {
  const allowedRef = process.env.TEST_DB_PROJECT_REF;
  if (!allowedRef) {
    throw new Error('TEST_DB_PROJECT_REF is not set in .env. Refusing to run.');
  }
  const rawUrl = process.env.DATABASE_URL;
  if (!rawUrl) {
    throw new Error('DATABASE_URL is not set. Refusing to run.');
  }
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error('DATABASE_URL is not a valid URL. Refusing to run.');
  }
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) {
    throw new Error(`Refusing to run: unexpected DATABASE_URL protocol ${url.protocol}.`);
  }
  console.log(`Target database host: ${url.hostname} (username: ${url.username})`);
  if (!url.hostname.includes(allowedRef) && !url.username.includes(allowedRef)) {
    throw new Error(
      `Refusing to run: DATABASE_URL does not point to allowed project ${allowedRef}. ` +
        `Host: ${url.hostname}; username: ${url.username}`
    );
  }
  return { hostname: url.hostname, username: url.username };
}
