const describe = (message, err) => (err ? `${message}: ${(err && (err.message || err)) || err}` : message);
const toLog = (level, message) => {
  try { if (typeof window !== 'undefined' && window.RiffLog) window.RiffLog.add(level, `[server] ${message}`); } catch (e) {}
};
const log = (level, message) => { if (level === 'error' || level === 'warn') toLog(level, message); };
const error = (message, err) => toLog('error', describe(message, err));
const warn = (message, err) => toLog('warn', describe(message, err));
module.exports = { log, error, warn, info: () => {}, tail: () => [], LOG_DIR: '/data/logs' };
