const idParamNames = new Set(['projectId', 'taskId', 'memberId', 'invitationId']);

export function validateRouteParam(req, res, next, value, name) {
  if (idParamNames.has(name)) {
    const id = Number(value);
    if (!/^\d+$/.test(value) || !Number.isSafeInteger(id) || id < 1) {
      return res.status(400).json({ message: 'Identifiant invalide.' });
    }
  }
  if (name === 'token' && !/^[A-Za-z0-9_-]{40,60}$/.test(value)) {
    return res.status(400).json({ message: 'Lien d’invitation invalide.' });
  }
  return next();
}

export function validateRequest(req, res, next) {
  if (req.body !== undefined && (!req.body || typeof req.body !== 'object' || Array.isArray(req.body))) {
    return res.status(400).json({ message: 'Le corps de la requête doit être un objet JSON.' });
  }
  return next();
}

export function handleRequestError(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error?.type === 'entity.too.large') return res.status(413).json({ message: 'La requête est trop volumineuse.' });
  if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
    return res.status(400).json({ message: 'Le JSON envoyé est invalide.' });
  }
  console.error('Erreur interne lors du traitement de la requête.', error);
  return res.status(500).json({ message: 'Erreur serveur.' });
}
