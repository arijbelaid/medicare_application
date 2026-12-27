// Convertit une ligne SQL en objet utilisateur (sans mot de passe)
export const toUser = (r) => ({
  id: r.id,
  name: r.name,
  email: r.email,
  role: r.role,
  phone: r.phone,
  status: r.status,
  ...(r.role === 'patient' && { birthDate: r.birth_date, gender: r.gender, diseases: r.diseases }),
  ...(r.role === 'doctor' && { doctorId: r.id, specialty: r.specialty, licenseNumber: r.license_number, city: r.city, price: r.price, bio: r.bio }),
  createdAt: r.created_at
});
