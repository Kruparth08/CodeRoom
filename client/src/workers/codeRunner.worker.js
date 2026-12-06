function formatArg(arg) {
  if (typeof arg === 'string') return arg;
  if (arg === undefined) return 'undefined';
  if (arg === null) return 'null';
  if (typeof arg === 'function') return `[Function: ${arg.name || 'anonymous'}]`;
  if (arg instanceof Error) return `${arg.name}: ${arg.message}`;
  try {
    return JSON.stringify(arg);
  } catch {
    return String(arg);
  }
}

self.onmessage = (event) => {
  const { code } = event.data || {};
  const logs = [];

  const pushLog = (level, args) => {
    const text = args.map(formatArg).join(' ');
    logs.push({ level, text });
  };

  const sandboxConsole = {
    log: (...args) => pushLog('log', args),
    info: (...args) => pushLog('info', args),
    warn: (...args) => pushLog('warn', args),
    error: (...args) => pushLog('error', args),
  };

  const start = performance.now();

  try {
    const fn = new Function('console', code);
    fn(sandboxConsole);
    const durationMs = Math.round((performance.now() - start) * 100) / 100;

    self.postMessage({
      status: 'success',
      logs,
      durationMs,
    });
  } catch (err) {
    const durationMs = Math.round((performance.now() - start) * 100) / 100;
    self.postMessage({
      status: 'error',
      logs,
      error: err instanceof Error ? `${err.name}: ${err.message}` : String(err),
      durationMs,
    });
  }
};
