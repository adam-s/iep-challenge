/* eslint-env detox/detox, jest */

// Shared E2E setup. Loaded via setupFilesAfterEnv in e2e/jest.config.js so
// every spec gets the same launch defaults, URL blacklist, and helpers
// without re-implementing them.
//
// URL blacklist covers two distinct boot-time hangs Detox's sync engine will
// otherwise wait on indefinitely:
//   1. The iep-assessment dev server (TanStack Query background refetches).
//   2. fonts.gstatic.com — App.tsx blocks render on @expo-google-fonts until
//      the font binaries arrive over the network.
// Anything else added here should have a similar "background traffic that
// keeps Main Queue busy past the test's lifetime" justification.

const URL_BLACKLIST = [
  ".*(localhost|127\\.0\\.0\\.1).*3002.*",
  ".*fonts\\.gstatic\\.com.*",
  ".*fonts\\.googleapis\\.com.*",
];

const URL_BLACKLIST_REGEX = `(${URL_BLACKLIST.join("|")})`;

global.E2E = {
  URL_BLACKLIST,
  URL_BLACKLIST_REGEX,
  /**
   * Standard launch for tests that need a clean nav stack. Use sparingly —
   * a single beforeAll launch + reloadReactNative is faster, but on
   * RN 0.81 + new arch + Reanimated 4 reload is unreliable. Prefer this
   * when test isolation matters.
   */
  async launchAppForTest(overrides = {}) {
    await device.launchApp({
      newInstance: true,
      ...overrides,
      launchArgs: {
        detoxURLBlacklistRegex: URL_BLACKLIST_REGEX,
        ...(overrides.launchArgs ?? {}),
      },
    });
  },
};
