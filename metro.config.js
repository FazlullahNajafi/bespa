const { getSentryExpoConfig } = require('@sentry/react-native/metro');

/**
 * Sentry's wrapper around `expo/metro-config`, written by `npx @sentry/wizard`.
 *
 * It exists to emit a Debug ID into the bundle and its source map, which is how Sentry
 * matches a minified frame from a phone back to a line of TypeScript. Plain
 * `getDefaultConfig` builds an identical bundle with no way to symbolicate it.
 *
 * Safe without a Sentry account: nothing here needs a DSN or a token.
 */
const config = getSentryExpoConfig(__dirname);

// `web/` is the super-admin site: a separate Vite project with its own node_modules
// and its own React. Metro watches the whole project root, so without this it crawls
// that tree on every start — and two copies of React in one haste map is a resolution
// bug that reads like a Metro fault rather than a second package.
const escape = require('escape-string-regexp');
const path = require('path');
config.resolver.blockList = [
  new RegExp(`^${escape(path.resolve(__dirname, 'web'))}\\.*$`),
];

module.exports = config;
