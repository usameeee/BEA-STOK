const LEVEL_LABEL = {
  info: 'INFO',
  warn: 'WARN',
  error: 'ERROR',
};

function write(level, args) {
  const timestamp = new Date().toISOString();
  const line = `[${timestamp}] [${LEVEL_LABEL[level]}]`;
  const stream = level === 'error' ? console.error : console.log;
  stream(line, ...args);
}

export const logger = {
  info: (...args) => write('info', args),
  warn: (...args) => write('warn', args),
  error: (...args) => write('error', args),
};
