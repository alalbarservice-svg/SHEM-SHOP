// Entry for the vendored browser bundle. Only what the staging init (assets/sentry/sentry-init.js) needs, plus
// captureMessage/flush/logger for manual checks from the browser console. No replay, no feedback, no profiling:
// they are not imported, so tree-shaking leaves them out (verified by build.sh).
export {
  init,
  browserTracingIntegration,
  captureException,
  captureMessage,
  flush,
  getClient,
  logger,
  setTag,
  SDK_VERSION,
} from '@sentry/browser';
