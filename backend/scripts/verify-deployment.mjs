// Read-only checks: no login token or customer information is sent.
const base = new URL(process.argv[2] || 'https://api.alclean.pk');
const site = process.argv[3] || 'alclean';
const platform = process.argv[4] || 'android';
if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password) {
  throw new Error('Use an HTTP(S) backend URL without credentials.');
}
if (!['alclean', 'albizco'].includes(site)) throw new Error('Site must be alclean or albizco.');
if (!['ios', 'android'].includes(platform)) throw new Error('Platform must be ios or android.');
async function check(path, options = {}) {
  const response = await fetch(new URL(path, base), {
    ...options,
    redirect: 'error',
    headers: {
      'User-Agent': 'AlClean-Deployment-Check/1.0',
      Origin: 'https://localhost',
      'Content-Type': 'application/json',
      'X-App-Platform': platform,
      'X-Storefront-Site': site,
    },
    signal: AbortSignal.timeout(10000),
  });
  const body = await response.json().catch(() => null);
  return { status: response.status, body };
}
try {
  const health = await check('/health');
  const storefront = await check('/api/storefront/v1/site');
  const profile = await check('/api/storefront/v1/account');
  console.log(`Backend: ${base.origin}`);
  console.log(`Storefront: ${site}/${platform}`);
  console.log(`Health: HTTP ${health.status}; API version: ${health.body?.apiVersion || 'unknown'}`);
  console.log(`Site: HTTP ${storefront.status}; code: ${storefront.body?.site?.code || 'unknown'}; channel: ${storefront.body?.site?.channel || 'unknown'}`);
  console.log(`Profile route without login: HTTP ${profile.status} (expected 401)`);
  const capabilities = health.body?.capabilities;
  const siteConfigured = health.body?.services?.erp?.sites?.[site]?.configured;
  if (health.status !== 200 || !capabilities?.erpStorefront || !capabilities?.mobileOtp ||
      !capabilities?.profileUpdate || !capabilities?.accountDeletion || !siteConfigured ||
      storefront.status !== 200 || storefront.body?.site?.code !== site ||
      storefront.body?.site?.channel !== platform || profile.status !== 401) {
    console.error('FAIL: This URL is not serving the ERP storefront/account build.');
    console.error('Build in the PM2 process working directory, restart that process, and check again.');
    process.exitCode = 1;
  } else {
    console.log(`PASS: ${site}/${platform} ERP storefront and protected account routes are deployed.`);
    console.log('Next, verify iOS/Android site channels, OTP, COD order placement, and account deletion in the app.');
  }
} catch (error) {
  console.error(`FAIL: Could not verify deployment: ${error.message}`);
  process.exitCode = 1;
}
