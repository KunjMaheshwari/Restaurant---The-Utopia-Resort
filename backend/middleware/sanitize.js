/**
 * Strips MongoDB operator injection keys (keys starting with '$' or containing '.')
 * and neutralizes prototype pollution keys ('__proto__', 'constructor', 'prototype')
 * recursively across req.body, req.query, and req.params.
 */
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export const sanitizeValue = (value, depth = 0) => {
  if (depth > 10 || value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const clean = {};
    for (const [key, val] of Object.entries(value)) {
      if (DANGEROUS_KEYS.has(key) || key.startsWith('$') || key.includes('.')) {
        continue;
      }
      clean[key] = sanitizeValue(val, depth + 1);
    }
    return clean;
  }
  return value;
};

export const sanitizeRequest = (req, _res, next) => {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    req.body = sanitizeValue(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    req.query = sanitizeValue(req.query);
  }
  if (req.params && typeof req.params === 'object') {
    req.params = sanitizeValue(req.params);
  }
  return next();
};
