export function errorHandler(err, req, res, _next) {
  const statusCode = err.statusCode || 500;
  const code = err.code || 'INTERNAL_ERROR';

  // Never log secret credentials
  console.error(`[API Error] ${req.method} ${req.originalUrl} -> ${statusCode}: ${err.message}`);

  res.status(statusCode).json({
    success: false,
    error: {
      code,
      message: err.message || 'An unexpected error occurred.',
    },
  });
}
