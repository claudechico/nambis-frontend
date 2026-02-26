/**
 * Token and Idle Timeout Manager
 * Handles token expiration and idle timeout (1 hour)
 */

const IDLE_TIMEOUT = 60 * 60 * 1000; // 1 hour in milliseconds
const LAST_ACTIVITY_KEY = 'lastActivity';
const TOKEN_EXPIRY_KEY = 'tokenExpiry';

/**
 * Store last activity timestamp
 */
export const updateLastActivity = (): void => {
  localStorage.setItem(LAST_ACTIVITY_KEY, Date.now().toString());
};

/**
 * Get last activity timestamp
 */
export const getLastActivity = (): number | null => {
  const lastActivity = localStorage.getItem(LAST_ACTIVITY_KEY);
  return lastActivity ? parseInt(lastActivity, 10) : null;
};

/**
 * Check if user has been idle for more than 1 hour
 */
export const isIdleTimeoutExceeded = (): boolean => {
  const lastActivity = getLastActivity();
  if (!lastActivity) return true;
  
  const timeSinceLastActivity = Date.now() - lastActivity;
  return timeSinceLastActivity >= IDLE_TIMEOUT;
};

/**
 * Store token expiration time
 */
export const setTokenExpiry = (expiresIn: string): void => {
  // expiresIn is like '1d', '24h', etc.
  // Calculate expiry timestamp
  const now = Date.now();
  let expiryTime = now;
  
  if (expiresIn.includes('d')) {
    const days = parseInt(expiresIn.replace('d', ''), 10);
    expiryTime = now + (days * 24 * 60 * 60 * 1000);
  } else if (expiresIn.includes('h')) {
    const hours = parseInt(expiresIn.replace('h', ''), 10);
    expiryTime = now + (hours * 60 * 60 * 1000);
  } else if (expiresIn.includes('m')) {
    const minutes = parseInt(expiresIn.replace('m', ''), 10);
    expiryTime = now + (minutes * 60 * 1000);
  } else if (expiresIn.includes('s')) {
    const seconds = parseInt(expiresIn.replace('s', ''), 10);
    expiryTime = now + (seconds * 1000);
  }
  
  localStorage.setItem(TOKEN_EXPIRY_KEY, expiryTime.toString());
};

/**
 * Check if token is expired
 */
export const isTokenExpired = (): boolean => {
  const tokenExpiry = localStorage.getItem(TOKEN_EXPIRY_KEY);
  if (!tokenExpiry) return true;
  
  const expiryTime = parseInt(tokenExpiry, 10);
  return Date.now() >= expiryTime;
};

/**
 * Clear all auth-related localStorage items
 */
export const clearAuthStorage = (): void => {
  localStorage.removeItem(LAST_ACTIVITY_KEY);
  localStorage.removeItem(TOKEN_EXPIRY_KEY);
};

/**
 * Decode JWT token to get expiration (fallback method)
 */
export const getTokenExpiryFromJWT = (token: string): number | null => {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    if (payload.exp) {
      return payload.exp * 1000; // Convert to milliseconds
    }
    return null;
  } catch (error) {
    console.error('Error decoding token:', error);
    return null;
  }
};

/**
 * Check if token is expired based on JWT payload
 */
export const isJWTTokenExpired = (token: string): boolean => {
  const expiryTime = getTokenExpiryFromJWT(token);
  if (!expiryTime) return true;
  return Date.now() >= expiryTime;
};
