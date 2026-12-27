export const notFound = (req, res) => res.status(404).json({ message: 'Route introuvable.' });

// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
  if (err.code === '23505') return res.status(409).json({ message: 'Cette adresse e-mail est déjà utilisée.' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Corps de requête JSON invalide.' });
  console.error('[error]', err);
  res.status(500).json({ message: 'Erreur interne du serveur.' });
};
