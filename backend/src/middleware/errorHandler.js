export class HttpError extends Error {
  constructor(statusCode, message, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
}

export function notFoundHandler(req, res, next) {
  if (req.path.startsWith('/api/')) {
    next(new HttpError(404, `API route not found: ${req.method} ${req.originalUrl}`));
    return;
  }
  next();
}

export function errorHandler(err, req, res, _next) {
  const status = err.statusCode || 500;
  const payload = {
    error: status >= 500 ? 'Internal Server Error' : err.message,
  };

  if (err.details) {
    payload.details = err.details;
  }

  if (status >= 500) {
    console.error('[API Error]', err);
  }

  res.status(status).json(payload);
}
