import jwt from 'jsonwebtoken';

export function createAccessTokenIssuer({
  getSecret = () => process.env.JWT_SECRET,
  getExpiresIn = () => process.env.JWT_EXPIRES_IN || '1d'
} = {}) {
  return ({ userId, organizationId }) => {
    const secret = getSecret();
    if (typeof secret !== 'string' || secret.length < 32) {
      const error = new Error('Server authentication is not configured with a sufficiently strong secret');
      error.statusCode = 500;
      throw error;
    }

    return jwt.sign(
      organizationId ? { orgId: organizationId } : {},
      secret,
      {
        algorithm: 'HS256',
        subject: userId,
        expiresIn: getExpiresIn()
      }
    );
  };
}
