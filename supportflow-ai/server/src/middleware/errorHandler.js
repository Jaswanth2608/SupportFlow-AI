export function errorHandler(err, req, res, _next) {
  console.error('Error:', err.message);

  const status = err.status || 500;
  const isDev = process.env.NODE_ENV === 'development';
  const message = status >= 500 && !err.status && !isDev
    ? 'Internal server error'
    : (err.message || 'Internal server error');

  res.status(status).json({
    error: {
      message,
      status,
      ...(isDev && { stack: err.stack }),
    },
  });
}

export function notFound(req, res) {
  res.status(404).json({ error: { message: 'Route not found', status: 404 } });
}

export class AppError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}
