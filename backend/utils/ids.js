import crypto from 'crypto';

export function generatePublicId(prefix) {
  const rand = crypto.randomBytes(4).toString('hex').toUpperCase();
  const ts = Date.now().toString(36).toUpperCase().slice(-4);
  return `${prefix}-${ts}${rand}`;
}

export function generateActionHash(actionName, params) {
  const canonical = JSON.stringify({
    action: actionName,
    params: sortObjectKeys(params || {}),
  });
  return crypto.createHash('sha256').update(canonical).digest('hex');
}

function sortObjectKeys(obj) {
  if (Array.isArray(obj)) {
    return obj.map(sortObjectKeys);
  }
  if (obj && typeof obj === 'object' && !(obj instanceof Date)) {
    return Object.keys(obj)
      .sort()
      .reduce((acc, key) => {
        acc[key] = sortObjectKeys(obj[key]);
        return acc;
      }, {});
  }
  return obj;
}
