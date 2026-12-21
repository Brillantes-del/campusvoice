import { HttpError } from '../errors.js';

export function createRequireAdmin(verifyAdminToken) {
  return async function requireAdmin(request, response, next) {
    const authorization = request.get('authorization') || '';
    const match = authorization.match(/^Bearer\s+([^\s]+)$/i);

    if (!match) {
      return response.status(401).json({
        error: 'ADMIN_AUTH_REQUIRED',
        message: 'A valid administrator sign-in is required.',
      });
    }

    try {
      const administrator = await verifyAdminToken(match[1]);
      if (!administrator) {
        return response.status(403).json({
          error: 'ADMIN_ACCESS_REQUIRED',
          message: 'This action is available to administrators only.',
        });
      }

      request.administrator = administrator;
      return next();
    } catch (error) {
      if (error instanceof HttpError) {
        return next(error);
      }
      return next(new HttpError(503, 'Administrator authentication is temporarily unavailable.', 'AUTH_UNAVAILABLE'));
    }
  };
}
