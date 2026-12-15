const required = ['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_SECRET_KEY'];

export function loadConfig(source = process.env) {
  const missing = required.filter((key) => !String(source[key] || '').trim());
  if (missing.length) {
    const error = new Error(`Missing required API environment variables: ${missing.join(', ')}`);
    error.code = 'CONFIG_INVALID';
    throw error;
  }

  const supabaseUrl = String(source.SUPABASE_URL).replace(/\/$/, '');
  let parsedUrl;
  try { parsedUrl = new URL(supabaseUrl); }
  catch {
    const error = new Error('SUPABASE_URL must be a valid absolute URL.');
    error.code = 'CONFIG_INVALID';
    throw error;
  }
  if (!['https:', 'http:'].includes(parsedUrl.protocol)) {
    const error = new Error('SUPABASE_URL must use HTTP or HTTPS.');
    error.code = 'CONFIG_INVALID';
    throw error;
  }

  const secret = String(source.SUPABASE_SECRET_KEY);
  if (secret.startsWith('sb_publishable_')) {
    const error = new Error('SUPABASE_SECRET_KEY must contain the server-side secret key, not a publishable key.');
    error.code = 'CONFIG_INVALID';
    throw error;
  }

  return Object.freeze({
    port: Number(source.PORT || 3000),
    host: source.HOST || '0.0.0.0',
    webOrigins: String(source.WEB_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173')
      .split(',').map((origin) => origin.trim()).filter(Boolean),
    supabaseUrl,
    supabasePublishableKey: String(source.SUPABASE_PUBLISHABLE_KEY),
    supabaseSecretKey: secret,
    nodeEnv: source.NODE_ENV || 'development',
  });
}
