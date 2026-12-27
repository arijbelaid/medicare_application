-- Base "medicare_auth" : un seul tableau d'utilisateurs, les champs propres au rôle sont optionnels.
CREATE TABLE IF NOT EXISTS users (
  id             SERIAL PRIMARY KEY,
  name           VARCHAR(100)  NOT NULL,
  email          VARCHAR(255)  NOT NULL UNIQUE,
  password_hash  VARCHAR(100)  NOT NULL,
  role           VARCHAR(10)   NOT NULL CHECK (role IN ('patient', 'doctor', 'admin')),
  phone          VARCHAR(30),
  -- patient
  birth_date     DATE,
  gender         VARCHAR(10),
  diseases       TEXT,
  -- médecin
  specialty      VARCHAR(100),
  license_number VARCHAR(50),
  city           VARCHAR(200),
  price          NUMERIC(8, 2),
  bio            TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);

-- Diplômes des médecins (supprimés avec le compte)
CREATE TABLE IF NOT EXISTS diplomas (
  user_id     INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  mime_type   VARCHAR(50) NOT NULL,
  content     BYTEA       NOT NULL,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Activation des comptes, changement et réinitialisation du mot de passe
ALTER TABLE users ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMPTZ;

-- Validation des médecins : les médecins déjà inscrits passent « en attente »
ALTER TABLE users ADD COLUMN IF NOT EXISTS status VARCHAR(10);
UPDATE users SET status = CASE WHEN role = 'doctor' THEN 'pending' ELSE 'approved' END WHERE status IS NULL;
ALTER TABLE users ALTER COLUMN status SET DEFAULT 'approved';

-- Jetons invalidés par la déconnexion (liste noire jusqu'à leur expiration)
