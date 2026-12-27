-- Base "medicare_appointments" (propre à l'appointment-service)
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- Horaires du médecin : deux créneaux d'un même médecin ne peuvent pas se chevaucher
CREATE TABLE IF NOT EXISTS slots (
  id        SERIAL PRIMARY KEY,
  doctor_id INTEGER     NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at   TIMESTAMPTZ NOT NULL CHECK (ends_at > starts_at),
  EXCLUDE USING gist (doctor_id WITH =, tstzrange(starts_at, ends_at) WITH &&)
);

CREATE TABLE IF NOT EXISTS appointments (
  id           SERIAL PRIMARY KEY,
  slot_id      INTEGER REFERENCES slots(id) ON DELETE SET NULL,
  doctor_id    INTEGER      NOT NULL,
  patient_id   INTEGER      NOT NULL,
  doctor_name  VARCHAR(100) NOT NULL,
  specialty    VARCHAR(100),
  city         VARCHAR(200),
  patient_name VARCHAR(100) NOT NULL,
  patient_phone VARCHAR(30),
  reason       VARCHAR(500),
  starts_at    TIMESTAMPTZ  NOT NULL,
  ends_at      TIMESTAMPTZ  NOT NULL,
  status       VARCHAR(10)  NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'refused', 'cancelled')),
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
  -- un patient ne peut pas avoir deux rendez-vous actifs au même moment
  CONSTRAINT patient_overlap EXCLUDE USING gist (patient_id WITH =, tstzrange(starts_at, ends_at) WITH &&)
    WHERE (status IN ('pending', 'confirmed'))
);
-- Blocage des doubles réservations : un seul rendez-vous actif par créneau
CREATE UNIQUE INDEX IF NOT EXISTS one_active_per_slot ON appointments (slot_id) WHERE status IN ('pending', 'confirmed');

-- Historique de chaque changement d'état
CREATE TABLE IF NOT EXISTS appointment_history (
  id             SERIAL PRIMARY KEY,
  appointment_id INTEGER     NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  status         VARCHAR(10) NOT NULL,
  actor_role     VARCHAR(10) NOT NULL,
  changed_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
