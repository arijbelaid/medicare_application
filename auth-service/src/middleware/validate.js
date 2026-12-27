import Joi from 'joi';

export const messages = {
  'any.required': '{#label} est obligatoire.',
  'string.empty': '{#label} est obligatoire.',
  'string.base': '{#label} est invalide.',
  'string.email': 'Adresse e-mail invalide.',
  'string.min': '{#label} est trop court (minimum {#limit} caractères).',
  'string.max': '{#label} est trop long (maximum {#limit} caractères).',
  'string.pattern.base': '{#label} est invalide.',
  'any.only': '{#label} est invalide.',
  'date.base': '{#label} est invalide.',
  'date.max': '{#label} ne peut pas être dans le futur.',
  'number.base': '{#label} doit être un nombre.',
  'number.min': '{#label} doit être positif.'
};

const common = {
  name: Joi.string().trim().min(2).max(100).required().label('Le nom'),
  email: Joi.string().trim().lowercase().email().max(255).required().label('L’e-mail'),
  password: Joi.string().min(6).max(72).required().label('Le mot de passe'), // bcrypt ignore au-delà de 72 octets
  phone: Joi.string().trim().pattern(/^[+0-9 ().-]{6,25}$/).required().label('Le téléphone')
};

export const schemas = {
  patient: Joi.object({
    role: Joi.valid('patient').required(), ...common,
    birthDate: Joi.date().max('now').required().label('La date de naissance'),
    gender: Joi.string().valid('Femme', 'Homme').required().label('Le sexe'),
    diseases: Joi.string().trim().allow('').max(2000).default('').label('Les antécédents')
  }),
  doctor: Joi.object({
    role: Joi.valid('doctor').required(), ...common,
    specialty: Joi.string().trim().max(100).required().label('La spécialité'),
    licenseNumber: Joi.string().trim().max(50).required().label('Le numéro d’inscription'),
    city: Joi.string().trim().max(200).required().label('Le lieu du cabinet'),
    price: Joi.number().min(0).max(100000).required().label('Le tarif'),
    bio: Joi.string().trim().allow('').max(2000).default('').label('La présentation')
  }),
  admin: Joi.object({
    role: Joi.valid('admin').required(), name: common.name, email: common.email, password: common.password,
    adminCode: Joi.string().max(100).required().label('Le code administrateur')
  }),
  forgot: Joi.object({ email: common.email }),
  reset: Joi.object({ token: Joi.string().hex().length(64).required().label('Le lien'), password: common.password }),
  login: Joi.object({
    email: Joi.string().trim().lowercase().email().required().label('L’e-mail'),
    password: Joi.string().required().label('Le mot de passe')
  })
};

const pick = (role, keys) => Joi.object(Object.fromEntries(keys.map((k) => [k, schemas[role].extract(k)])));
export const profileSchemas = {
  patient: pick('patient', ['name', 'phone', 'birthDate', 'gender', 'diseases']),
  doctor: pick('doctor', ['name', 'phone', 'specialty', 'city', 'price', 'bio']),
  admin: Joi.object({ name: common.name, phone: common.phone.optional().allow('', null) })
};

export const patientSchemas = {
  create: pick('patient', ['name', 'email', 'phone', 'birthDate', 'gender', 'diseases']),
  update: pick('patient', ['name', 'phone', 'birthDate', 'gender', 'diseases'])
};

// validate((req) => schemaOrNull)
export const validate = (pick) => (req, res, next) => {
  const schema = pick(req);
  if (!schema) return res.status(400).json({ message: 'Le rôle doit être « patient », « doctor » ou « admin ».' });
  const { value, error } = schema.validate(req.body, { abortEarly: true, stripUnknown: true, messages, errors: { wrap: { label: false } } });
  if (error) return res.status(400).json({ message: error.details[0].message });
  req.body = value;
  next();
};
