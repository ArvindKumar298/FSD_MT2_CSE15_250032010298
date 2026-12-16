const mongoose = require("mongoose");

/**
 * Custom operational error with HTTP status code.
 */
class AppError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
    this.name = "AppError";
  }
}

/**
 * Wrap async route handlers so errors forward to Express error middleware.
 */
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/**
 * Validate that a value is a valid MongoDB ObjectId.
 */
function assertValidObjectId(id, label = "ID") {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(`Invalid ${label} format`, 400);
  }
}

/**
 * Validate that a string field is present and non-empty.
 */
function assertNonEmptyString(value, fieldName) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new AppError(`${fieldName} is required and must be a non-empty string`, 400);
  }
  return value.trim();
}

/**
 * Validate that a numeric value is a positive integer (> 0).
 */
function assertPositiveInteger(value, fieldName = "quantity") {
  const num = Number(value);
  if (value === undefined || value === null || !Number.isInteger(num) || num <= 0) {
    throw new AppError(`${fieldName} must be an integer greater than zero`, 400);
  }
  return num;
}

/**
 * Parse optional page/limit query parameters for paginated endpoints.
 * Returns null when neither parameter is provided.
 */
function parsePagination(query) {
  const hasPage = query.page !== undefined && query.page !== "";
  const hasLimit = query.limit !== undefined && query.limit !== "";

  if (!hasPage && !hasLimit) {
    return null;
  }

  const page = hasPage ? assertPositiveInteger(query.page, "page") : 1;
  const limit = hasLimit ? assertPositiveInteger(query.limit, "limit") : 10;
  if (limit > 100) {
    throw new AppError("limit cannot exceed 100", 400);
  }

  return {
    page,
    limit,
    skip: (page - 1) * limit,
  };
}

module.exports = {
  AppError,
  asyncHandler,
  assertValidObjectId,
  assertNonEmptyString,
  assertPositiveInteger,
  parsePagination,
};
