const requestCounts = new Map();

/**
 * Middleware leve de Rate Limiting em memória (sem dependências externas)
 * @param {Object} options
 * @param {number} options.windowMs - Janela de tempo em milissegundos
 * @param {number} options.max - Máximo de requisições permitidas por IP
 * @param {string} options.message - Mensagem de bloqueio
 */
function createRateLimiter({
  windowMs = 15 * 60 * 1000,
  max = 10,
  message = 'Muitas requisições. Por favor, tente novamente mais tarde.',
} = {}) {
  // Limpeza de IPs expirados periodicamente
  const interval = setInterval(() => {
    const now = Date.now();
    for (const [key, data] of requestCounts.entries()) {
      if (now - data.startTime > windowMs) {
        requestCounts.delete(key);
      }
    }
  }, 5 * 60 * 1000);

  if (interval.unref) interval.unref();

  return (req, res, next) => {
    const rawIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || req.ip || '127.0.0.1';
    const clientIp = typeof rawIp === 'string' ? rawIp.split(',')[0].trim() : String(rawIp);
    const key = `${req.baseUrl || ''}${req.path}_${clientIp}`;
    const now = Date.now();

    const record = requestCounts.get(key);

    if (!record) {
      requestCounts.set(key, { count: 1, startTime: now });
      return next();
    }

    if (now - record.startTime > windowMs) {
      requestCounts.set(key, { count: 1, startTime: now });
      return next();
    }

    record.count += 1;

    if (record.count > max) {
      const remainingSeconds = Math.ceil((windowMs - (now - record.startTime)) / 1000);
      res.setHeader('Retry-After', remainingSeconds);
      return res.status(429).json({
        msg: message,
        retryAfterSeconds: remainingSeconds,
      });
    }

    next();
  };
}

// Limiter para tentativas de login e registro (10 requisições a cada 15 min)
const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Limite de tentativas excedido. Por favor, aguarde 15 minutos.',
});

// Limiter para recuperação de senha (5 requisições por hora)
const forgotPasswordLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: 'Muitos pedidos de recuperação de senha. Tente novamente em 1 hora.',
});

module.exports = {
  createRateLimiter,
  authLimiter,
  forgotPasswordLimiter,
};

