class Logger {
  constructor() {
    this.logs = [];
    this.maxLogs = 200;
  }

  log(level, module, message, data = null) {
    const entry = {
      timestamp: new Date().toISOString(),
      level,
      module,
      message,
      data
    };
    this.logs.unshift(entry);
    if (this.logs.length > this.maxLogs) {
      this.logs.pop();
    }

    if (level === 'error') {
      console.error(`[${module}] ${message}`, data || '');
    } else if (level === 'warn') {
      console.warn(`[${module}] ${message}`, data || '');
    } else {
      console.log(`[${module}] ${message}`, data || '');
    }
  }

  info(module, message, data) { this.log('info', module, message, data); }
  warn(module, message, data) { this.log('warn', module, message, data); }
  error(module, message, data) { this.log('error', module, message, data); }

  getRecentLogs() {
    return [...this.logs];
  }

  clear() {
    this.logs = [];
  }
}

export const logger = new Logger();
