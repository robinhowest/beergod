const jwt = require('jsonwebtoken');

function checkToken(req, res, next) {
  const authHead = req.headers['authorization'];
  const token = authHead && authHead.startsWith('Bearer ') ? authHead.split(' ')[1] : authHead;

  if (!token) {
    return res.status(401).json({ msg: 'Acesso negado: token não fornecido' });
  }

  try {
    const secret = process.env.SECRET || 'beergod_fallback_secret_change_me';
    const decoded = jwt.verify(token, secret);
    req.user = decoded;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ msg: 'Sessão expirada. Faça login novamente.' });
    }
    return res.status(401).json({ msg: 'Token inválido ou expirado' });
  }
}

function checkAdmin(req, res, next) {
  const authHead = req.headers['authorization'];
  const token = authHead && authHead.startsWith('Bearer ') ? authHead.split(' ')[1] : authHead;

  if (!token) {
    return res.status(401).json({ msg: 'Acesso negado: token não fornecido' });
  }

  try {
    const secret = process.env.SECRET || 'beergod_fallback_secret_change_me';
    const decoded = jwt.verify(token, secret);

    if (decoded.role !== 'admin') {
      return res.status(403).json({ msg: 'Acesso restrito para administradores' });
    }

    req.user = decoded;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ msg: 'Sessão expirada. Faça login novamente.' });
    }
    return res.status(401).json({ msg: 'Token inválido ou expirado' });
  }
}

module.exports = { checkToken, checkAdmin };
