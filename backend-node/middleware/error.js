class HttpError extends Error {
  constructor(statusCode, message) {
    super(message)
    this.statusCode = statusCode
  }
}

function notFoundHandler(req, _res, next) {
  next(new HttpError(404, `Route not found: ${req.method} ${req.path}`))
}

function errorHandler(error, _req, res, _next) {
  const statusCode = error.statusCode || 500
  res.status(statusCode).json({
    ok: false,
    error: statusCode >= 500 ? 'Internal server error.' : error.message,
  })
}

module.exports = { HttpError, notFoundHandler, errorHandler }
