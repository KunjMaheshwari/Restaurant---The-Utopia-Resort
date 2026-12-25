const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const isValidUuid = (id) => typeof id === 'string' && UUID_REGEX.test(id.trim());

// Alias kept for readability across migrated controllers
export const isValidObjectId = isValidUuid;
