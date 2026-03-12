const isDev = process.env.NODE_ENV !== 'production';

/**
 * Lightweight dev-only logger. All output is suppressed in production.
 * Usage: logger.info('msg', { data }) / logger.warn(...) / logger.error(...)
 */
export const logger = {
  info(message: string, meta?: Record<string, unknown>) {
    if (isDev) console.log(`[INFO] ${message}`, meta ?? '');
  },
  warn(message: string, meta?: Record<string, unknown>) {
    if (isDev) console.warn(`[WARN] ${message}`, meta ?? '');
  },
  error(message: string, meta?: Record<string, unknown>) {
    // Always log errors, even in production
    console.error(`[ERROR] ${message}`, meta ?? '');
  },
};
