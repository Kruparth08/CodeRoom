export function parseAllowedOrigins(rawOrigin = process.env.CLIENT_ORIGIN) {
  const value = rawOrigin || 'http://localhost:5173';
  return value
    .split(',')
    .map((item) => item.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

export function createCorsOptions(rawOrigin) {
  const allowedOrigins = parseAllowedOrigins(rawOrigin);

  return {
    origin(requestOrigin, callback) {
      // Allow non-browser requests (health checks, curl, server-to-server)
      if (!requestOrigin) {
        return callback(null, true);
      }

      const normalized = requestOrigin.replace(/\/+$/, '');
      if (allowedOrigins.includes('*') || allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }

      return callback(new Error(`CORS blocked for origin: ${requestOrigin}`));
    },
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
    credentials: true,
  };
}
