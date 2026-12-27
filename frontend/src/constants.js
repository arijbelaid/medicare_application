export const SPECS = ['Cardiologie', 'Dermatologie', 'Pédiatrie', 'Médecine générale', 'Gynécologie', 'Ophtalmologie', 'Endocrinologie', 'Orthopédie', 'Neurologie', 'Psychiatrie', 'ORL', 'Dentisterie'];
export const DISEASES = ['Diabète', 'Hypertension', 'Asthme', 'Maladie cardiaque', 'Maladie rénale', 'Maladie de la thyroïde', 'Cholestérol élevé', 'Anémie', 'Épilepsie', 'Allergies'];
export const DIPLOMA_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
export const DIPLOMA_MAX = 5 * 1024 * 1024; // 5 Mo
export const initials = (n = '') => n.replace(/^Dr\.?\s*/i, '').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
