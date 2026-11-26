const fs = require('fs');
const path = require('path');

// Create logs directory if it doesn't exist
const logDir = path.join(__dirname, '../logs');
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true });
}

/**
 * Custom request logger middleware
 * Logs all incoming requests with timestamp, method, URL, and response status
 */
const requestLogger = (req, res, next) => {
  const start = Date.now();
  
  // Capture the response
  const originalSend = res.send;
  res.send = function(data) {
    const duration = Date.now() - start;
    const logEntry = {
      timestamp: new Date().toISOString(),
      method: req.method,
      url: req.originalUrl,
      status: res.statusCode,
      duration: `${duration}ms`,
      ip: req.ip || req.connection.remoteAddress,
      userAgent: req.get('user-agent') || 'unknown',
    };
    
    // Log to console in development
    if (process.env.NODE_ENV === 'development') {
      console.log(`${logEntry.method} ${logEntry.url} - ${logEntry.status} (${logEntry.duration})`);
    }
    
    // Log to file in production
    if (process.env.NODE_ENV === 'production') {
      const logFile = path.join(logDir, `access-${new Date().toISOString().split('T')[0]}.log`);
      fs.appendFileSync(logFile, JSON.stringify(logEntry) + '\n');
    }
    
    originalSend.call(this, data);
  };
  
  next();
};

/**
 * Logs errors to a separate error log file
 */
const errorLogger = (error, req, res, next) => {
  const logEntry = {
    timestamp: new Date().toISOString(),
    error: error.message,
    stack: error.stack,
    method: req.method,
    url: req.originalUrl,
    ip: req.ip || req.connection.remoteAddress,
  };
  
  const logFile = path.join(logDir, `error-${new Date().toISOString().split('T')[0]}.log`);
  fs.appendFileSync(logFile, JSON.stringify(logEntry) + '\n');
  
  next(error);
};

module.exports = { requestLogger, errorLogger };