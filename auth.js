/**
 * Auth — Session management for the Predictions App.
 * Uses sessionStorage to track the currently logged-in user.
 */

const Auth = {
  SESSION_KEY: 'predictions_session',

  /**
   * Attempt to log in with username and password.
   * Returns { success: true, user } or { success: false, error }.
   */
  async login(username, password) {
    try {
      const result = await db.authenticateUser(username, password);
      if (result && !result.error) {
        sessionStorage.setItem(this.SESSION_KEY, JSON.stringify({
          userId: result.id,
          username: result.username,
          role: result.role,
          status: result.status
        }));
        return { success: true, user: result };
      }
      return { success: false, error: result?.error || 'Invalid credentials' };
    } catch (e) {
      console.error('Auth.login error:', e);
      return { success: false, error: 'An unexpected error occurred.' };
    }
  },

  /**
   * Register a new user and automatically log them in.
   * Returns { success: true, user } or { success: false, error }.
   */
  async register(username, email, password) {
    try {
      // Detect IP via free API (best-effort)
      let ip = '0.0.0.0';
      let country = '';
      try {
        const resp = await fetch('https://api.ipify.org?format=json');
        if (resp.ok) {
          const data = await resp.json();
          ip = data.ip || '0.0.0.0';
        }
      } catch (_) {
        // IP detection failed — proceed without it
      }

      const userAgent = navigator.userAgent || '';
      const user = await db.createUser(username, email, password, ip, userAgent);

      // Auto-login after registration
      sessionStorage.setItem(this.SESSION_KEY, JSON.stringify({
        userId: user.id,
        username: user.username,
        role: user.role,
        status: user.status
      }));

      return { success: true, user };
    } catch (e) {
      return { success: false, error: e.message || 'Registration failed.' };
    }
  },

  /**
   * Log out the current user and clear session.
   */
  logout() {
    sessionStorage.removeItem(this.SESSION_KEY);
  },

  /**
   * Get the full user object for the currently logged-in user.
   * Returns the user object or null if not logged in.
   */
  getCurrentUser() {
    const session = sessionStorage.getItem(this.SESSION_KEY);
    if (!session) return null;
    try {
      const data = JSON.parse(session);
      return db.getUserById(data.userId);
    } catch (e) {
      this.logout();
      return null;
    }
  },

  /**
   * Get the raw session data (lightweight, no DB lookup).
   */
  getSession() {
    const session = sessionStorage.getItem(this.SESSION_KEY);
    if (!session) return null;
    try {
      return JSON.parse(session);
    } catch (e) {
      this.logout();
      return null;
    }
  },

  /**
   * Check if a user is currently logged in.
   */
  isLoggedIn() {
    return !!sessionStorage.getItem(this.SESSION_KEY);
  },

  /**
   * Check if the current user is an admin.
   */
  isAdmin() {
    const session = sessionStorage.getItem(this.SESSION_KEY);
    if (!session) return false;
    try {
      return JSON.parse(session).role === 'admin';
    } catch (e) {
      return false;
    }
  },

  /**
   * Guard: redirects to login if not authenticated.
   * Returns true if authenticated, false otherwise.
   */
  requireAuth() {
    if (!this.isLoggedIn()) {
      window.location.hash = '#/login';
      return false;
    }
    return true;
  },

  /**
   * Guard: redirects to home if not an admin.
   * Returns true if admin, false otherwise.
   */
  requireAdmin() {
    if (!this.isAdmin()) {
      window.location.hash = '#/';
      return false;
    }
    return true;
  },

  /**
   * Refresh the session data from the database (e.g., after profile update).
   */
  refreshSession() {
    const user = this.getCurrentUser();
    if (user) {
      sessionStorage.setItem(this.SESSION_KEY, JSON.stringify({
        userId: user.id,
        username: user.username,
        role: user.role,
        status: user.status
      }));
    }
  }
};

window.Auth = Auth;
