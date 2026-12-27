import { SPECS } from './constants.js';

// [clé, libellé, type, choix]
const COMMON = [['name', 'Nom complet'], ['phone', 'Téléphone', 'tel']];
const CIVIL = [['birthDate', 'Date de naissance', 'date'], ['gender', 'Sexe', 'select', ['Femme', 'Homme']]];
const WORK = [['specialty', 'Spécialité', 'select', SPECS], ['city', 'Lieu du cabinet'], ['price', 'Tarif (DT)', 'number']];

// Son propre compte
export const OWN = {
  patient: [...COMMON, ...CIVIL, ['diseases', 'Maladies ou antécédents', 'area']],
  doctor: [...COMMON, ...WORK, ['bio', 'Présentation', 'area']],
  admin: COMMON
};
// Liste à cocher + saisie libre, réservée au médecin
const HEALTH = ['diseases', 'Liste des maladies', 'diseases'];
// Modification par l'administrateur : coordonnées, sans données médicales
export const OTHER = { patient: [...COMMON, ...CIVIL], doctor: [...COMMON, ...WORK], admin: COMMON };
export const NEW_PATIENT = [['name', 'Nom complet'], ['email', 'E-mail', 'email'], ['phone', 'Téléphone', 'tel'], ...CIVIL, HEALTH];
export const EDIT_PATIENT = [...OTHER.patient, HEALTH];
