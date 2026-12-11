const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1', 'localhost']);

function stripZone(ip = '') {
  return ip.split('%')[0];
}

/** Normalize an IP so the same device always maps to the same key. */
export function normalizeIp(ip = '') {
  let out = stripZone(String(ip));
  if (out.startsWith('::ffff:')) out = out.slice('::ffff:'.length);
  return out;
}

export function requestIp(req) {
  return normalizeIp(req.ip || req.socket?.remoteAddress || '');
}

/** Host = request coming from this machine (loopback) only. */
export function isHostRequest(req) {
  const ip = stripZone(req.ip || req.socket?.remoteAddress || '');
  return LOOPBACK.has(ip);
}

export function attachHost(req, _res, next) {
  req.isHost = isHostRequest(req);
  req.requestIp = requestIp(req);
  next();
}

export function requireHost(req, res, next) {
  if (!req.isHost) {
    return res.status(403).json({
      error: 'Host only. Open this app on the server machine (localhost).',
    });
  }
  next();
}
