import { DEMO_USER } from "../data/demoArtworks.js";

const AUTH_KEY = "artlens.mock.auth.v1";

export function createMockAuthService(storage = globalThis.localStorage) {
  return {
    getCurrentUser() {
      try {
        const value = storage?.getItem(AUTH_KEY);
        return value ? JSON.parse(value) : null;
      } catch {
        return null;
      }
    },
    async signInWithGoogle() {
      const user = { ...DEMO_USER };
      storage?.setItem(AUTH_KEY, JSON.stringify(user));
      return user;
    },
    async signOut() {
      storage?.removeItem(AUTH_KEY);
    }
  };
}
