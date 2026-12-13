// Throwaway sign-in used only by the end-to-end tests. Not the real login.
export const TEST_EMAIL = 'team@test.local';
export const TEST_PASSWORD = 'test-password-2026';

export const TEST_AUTH_ENV = {
  NP_LOGIN_EMAIL: TEST_EMAIL,
  NP_LOGIN_PASSWORD_HASH: 'pbkdf2$sha256$10000$z5PzDRRstxSjq7RkJvpZ6Q$VNoIM4TRCHdm_E7Dgi3CfmnDYftyJvrUxkBEhdcC9ZU',
  NP_SESSION_SECRET: 'e2e-only-session-secret-not-for-production-0123456789',
};
