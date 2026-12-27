import { useState } from 'react';
import { HeartPulse, ShieldCheck } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { DIPLOMA_MAX, DIPLOMA_TYPES, DISEASES, SPECS } from '../constants.js';

const EMPTY = { role: 'patient', name: '', email: '', password: '', phone: '', birthDate: '', gender: '', diseases: '', specialty: '', licenseNumber: '', city: '', price: '', bio: '', adminCode: '' };

export function AuthForm({ initialTab = 'login' }) {
  const { login, register } = useAuth();
  const [tab, setTab] = useState(initialTab);
  const [f, setF] = useState(EMPTY);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState('');
  const [diploma, setDiploma] = useState(null);
  const [picked, setPicked] = useState([]);
  const toggle = (d) => setPicked(picked.includes(d) ? picked.filter((x) => x !== d) : [...picked, d]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const isDoc = f.role === 'doctor';
  const isAdmin = f.role === 'admin';

  const pickDiploma = (e) => {
    const file = e.target.files[0] || null;
    const problem = !file ? '' : !DIPLOMA_TYPES.includes(file.type) ? 'Le diplôme doit être un fichier PDF, JPG ou PNG.'
      : file.size > DIPLOMA_MAX ? 'Le diplôme ne doit pas dépasser 5 Mo.' : '';
    if (problem) e.target.value = '';
    setErr(problem);
    setDiploma(problem ? null : file);
  };

  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      if (tab === 'forgot') setInfo((await api.forgot({ email: f.email })).message);
      else if (tab === 'login') await login({ email: f.email, password: f.password });
      else {
        const base = { role: f.role, email: f.email, password: f.password, phone: f.phone };
        if (isDoc) {
          const data = new FormData();
          const doc = { ...base, name: /^dr\.?\s/i.test(f.name) ? f.name : `Dr. ${f.name}`, specialty: f.specialty, licenseNumber: f.licenseNumber, city: f.city, price: f.price, bio: f.bio };
          Object.entries(doc).forEach(([k, v]) => data.append(k, v));
          if (diploma) data.append('diploma', diploma);
          await register(data);
        } else if (isAdmin) {
          await register({ role: 'admin', name: f.name, email: f.email, password: f.password, adminCode: f.adminCode });
        } else {
          const diseases = [...picked, f.diseases.trim()].filter(Boolean).join(', ');
          await register({ ...base, name: f.name, birthDate: f.birthDate, gender: f.gender, diseases });
        }
      }
    } catch (x) { setErr(x.message); }
    setBusy(false);
  };
  const switchTab = (t) => { setTab(t); setErr(''); setInfo(''); };

  if (tab === 'forgot') return (
    <form onSubmit={submit}>
      <h2>Mot de passe oublié</h2>
      <p className="muted">Saisissez votre e-mail pour recevoir le lien de modification.</p>
      <label>Adresse e-mail<input type="email" required value={f.email} onChange={set('email')} autoComplete="email" /></label>
      {info && <div className="toast" role="status">{info}</div>}
      {err && <div className="alert" role="alert">{err}</div>}
      <button className="btn primary full" disabled={busy}>Envoyer le lien</button>
      <button type="button" className="linklike" onClick={() => switchTab('login')}>Retour à la connexion</button>
    </form>
  );

  return (
    <form onSubmit={submit}>
      <h2>{tab === 'login' ? 'Bon retour parmi nous' : 'Créer votre compte'}</h2>
      <p className="muted">{tab === 'login' ? 'Connectez-vous pour accéder à votre espace.' : 'Choisissez votre profil puis complétez vos informations.'}</p>

      <div className="tabs" role="tablist">
        <button type="button" className={tab === 'login' ? 'on' : ''} onClick={() => switchTab('login')}>Connexion</button>
        <button type="button" className={tab === 'register' ? 'on' : ''} onClick={() => switchTab('register')}>Inscription</button>
      </div>

      {tab === 'register' && (
        <>
          <div className="roles">
            {[['patient', 'Patient'], ['doctor', 'Médecin'], ['admin', 'Administrateur']].map(([v, l]) => (
              <label key={v} className={'role' + (f.role === v ? ' on' : '')}>
                <input type="radio" name="role" checked={f.role === v} onChange={() => { setF({ ...f, role: v }); setDiploma(null); setErr(''); }} />{l}
              </label>
            ))}
          </div>
          <label>Nom complet<input required value={f.name} onChange={set('name')} placeholder={isDoc ? 'Amel Ben Salah' : 'Sarra Ouali'} /></label>
        </>
      )}

      <label>{tab === 'register' && isDoc ? 'E-mail professionnel' : 'Adresse e-mail'}
        <input type="email" required value={f.email} onChange={set('email')} placeholder="vous@exemple.com" autoComplete="email" /></label>
      <label>Mot de passe
        <input type="password" required minLength={6} value={f.password} onChange={set('password')} placeholder="6 caractères minimum" autoComplete={tab === 'login' ? 'current-password' : 'new-password'} /></label>

      {tab === 'login' && <button type="button" className="linklike" onClick={() => switchTab('forgot')}>Mot de passe oublié ?</button>}

      {tab === 'register' && f.role === 'patient' && (
        <>
          <h4 className="section-title">Vos informations de santé</h4>
          <div className="row2">
            <label>Téléphone<input type="tel" required value={f.phone} onChange={set('phone')} placeholder="+216 20 123 456" /></label>
            <label>Date de naissance<input type="date" required max={new Date().toISOString().slice(0, 10)} value={f.birthDate} onChange={set('birthDate')} /></label>
          </div>
          <label>Sexe
            <select required value={f.gender} onChange={set('gender')}>
              <option value="">Sélectionner…</option><option>Femme</option><option>Homme</option>
            </select></label>
          <fieldset className="checks">
            <legend>Maladies ou antécédents (cochez, ou laissez vide)</legend>
            {DISEASES.map((d) => (
              <label key={d}><input type="checkbox" checked={picked.includes(d)} onChange={() => toggle(d)} />{d}</label>
            ))}
          </fieldset>
          <label>Autre maladie<input maxLength={500} value={f.diseases} onChange={set('diseases')} placeholder="Précisez si elle n’est pas dans la liste" /></label>
        </>
      )}

      {tab === 'register' && isDoc && (
        <>
          <h4 className="section-title">Votre activité professionnelle</h4>
          <div className="row2">
            <label>Spécialité
              <select required value={f.specialty} onChange={set('specialty')}>
                <option value="">Sélectionner…</option>{SPECS.map((s) => <option key={s}>{s}</option>)}
              </select></label>
            <label>N° d’inscription à l’Ordre<input required value={f.licenseNumber} onChange={set('licenseNumber')} placeholder="Ex. 12345" /></label>
          </div>
          <div className="row2">
            <label>Téléphone<input type="tel" required value={f.phone} onChange={set('phone')} placeholder="+216 71 123 456" /></label>
            <label>Tarif de consultation (DT)<input type="number" min="0" required value={f.price} onChange={set('price')} placeholder="60" /></label>
          </div>
          <label>Diplôme de médecine (PDF, JPG ou PNG, 5 Mo maximum)
            <input type="file" required accept=".pdf,.jpg,.jpeg,.png" onChange={pickDiploma} /></label>
          <label>Lieu du cabinet (ville et adresse)<input required value={f.city} onChange={set('city')} placeholder="Tunis, Avenue Habib Bourguiba" /></label>
          <label>Présentation<textarea rows={3} value={f.bio} onChange={set('bio')} placeholder="Parcours, domaines d’expertise, langues parlées…" /></label>
        </>
      )}

      {tab === 'register' && isAdmin && (
        <label>Code administrateur<input type="password" required value={f.adminCode} onChange={set('adminCode')} autoComplete="off" /></label>
      )}

      {info && <div className="toast" role="status">{info}</div>}
      {err && <div className="alert" role="alert">{err}</div>}
      <button className="btn primary full" disabled={busy}>{busy ? 'Veuillez patienter…' : tab === 'login' ? 'Se connecter' : 'Créer mon compte'}</button>
    </form>
  );
}

export default function Login() {
  return (
    <div className="auth">
      <section className="auth-hero">
        <div className="brand"><HeartPulse size={28} /><span>Medi<em>Care</em></span></div>
        <div>
          <h1>Votre médecin, au bon moment.</h1>
          <p>Créez votre compte patient ou médecin et accédez à votre espace.</p>
          <svg className="ecg" viewBox="0 0 600 120" fill="none" aria-hidden="true">
            <path d="M0 70 H130 L155 70 L175 25 L205 105 L228 70 H330 L350 70 L368 40 L388 90 L405 70 H600" />
          </svg>
        </div>
        <ul className="points">
          <li><ShieldCheck size={18} />Accès sécurisé selon votre rôle</li>
        </ul>
      </section>

      <section className="auth-form">
        <AuthForm />
      </section>
    </div>
  );
}
