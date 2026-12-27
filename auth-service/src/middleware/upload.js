import multer from 'multer';

const MAX = 5 * 1024 * 1024;
const parse = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX, files: 1, fields: 20 } }).single('diploma');

// Type réel déduit des premiers octets (on ne se fie ni au nom ni à l'en-tête envoyés)
const SIGNATURES = { 'application/pdf': '25504446', 'image/png': '89504e47', 'image/jpeg': 'ffd8ff' };
const detect = (buf) => Object.keys(SIGNATURES).find((t) => buf.subarray(0, 4).toString('hex').startsWith(SIGNATURES[t]));

export const diplomaUpload = (req, res, next) => parse(req, res, (err) => {
  if (err) {
    const tooBig = err.code === 'LIMIT_FILE_SIZE';
    return res.status(tooBig ? 413 : 400).json({ message: tooBig ? 'Le diplôme ne doit pas dépasser 5 Mo.' : 'Envoi du fichier invalide.' });
  }
  if (req.file) {
    req.file.detected = detect(req.file.buffer);
    if (!req.file.detected) return res.status(400).json({ message: 'Le diplôme doit être un fichier PDF, JPG ou PNG.' });
  }
  next();
});

export const requireDiploma = (req, res, next) =>
  req.body.role === 'doctor' && !req.file ? res.status(400).json({ message: 'Le diplôme est obligatoire pour un médecin.' }) : next();
