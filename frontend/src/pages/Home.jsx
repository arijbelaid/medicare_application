import { useEffect, useState } from 'react';
import {
  HeartPulse, Menu, ShieldCheck, UserRound, X
} from 'lucide-react';
import { AuthForm } from './Login.jsx';
import HealthInfo from './HealthInfo.jsx';

const FEATURES = [
  { icon: UserRound, title: 'Compte patient ou médecin', text: 'Inscrivez-vous selon votre profil. Les médecins joignent leur diplôme.' },
  { icon: ShieldCheck, title: 'Espaces sécurisés', text: 'Chaque profil (patient, médecin, administrateur) accède uniquement à ce qui le concerne.' }
];

export default function Home() {
  const [modal, setModal] = useState(null); // null | 'login' | 'register'
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    if (!modal) return;
    const onKey = (e) => e.key === 'Escape' && setModal(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modal]);

  const open = (m) => { setMenu(false); setModal(m); };
  const go = (id) => {
    setMenu(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="home">
      <header className="home-nav">
        <div className="home-nav-in">
          <a className="brand home-brand" href="/" aria-label="MediCare, accueil"><HeartPulse size={26} /><span>Medi<em>Care</em></span></a>
          <button className="home-burger" aria-label="Menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? <X size={22} /> : <Menu size={22} />}</button>
          <nav className={'home-links' + (menu ? ' open' : '')}>
            <button type="button" className="home-link" onClick={() => go('apropos')}>À propos</button>
            <button type="button" className="home-link" onClick={() => go('maladies')}>Maladies</button>
            <button type="button" className="home-link" onClick={() => go('conseils')}>Conseils</button>
            <button type="button" className="home-link" onClick={() => open('login')}>Connexion</button>
            <button type="button" className="btn primary" onClick={() => open('register')}>Inscription</button>
          </nav>
        </div>
      </header>

      <section className="home-hero">
        <div className="home-hero-in">
          <h1>Votre santé, <em>simplifiée</em>.</h1>
          <p>Créez votre compte patient ou médecin et accédez à votre espace.</p>
          <div className="home-cta">
            <button className="btn primary" onClick={() => open('register')}>Créer mon compte</button>
            <button className="btn ghost" onClick={() => open('login')}>Se connecter</button>
          </div>
          <svg className="ecg" viewBox="0 0 600 120" fill="none" aria-hidden="true">
            <path d="M0 70 H130 L155 70 L175 25 L205 105 L228 70 H330 L350 70 L368 40 L388 90 L405 70 H600" />
          </svg>
        </div>
      </section>

      <section id="apropos" className="home-sec">
        <div className="home-wrap">
          <h2 className="home-title">À propos de MediCare</h2>
          <p className="home-lead">
            MediCare est une plateforme qui rapproche les patients et les médecins. Elle permet de créer son compte
            et d’accéder à son espace personnel en toute sécurité.
          </p>
          <div className="home-grid">
            {FEATURES.map(({ icon: I, title, text }) => (
              <article key={title} className="card home-card">
                <span className="home-ico"><I size={22} /></span>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <HealthInfo />

      <footer className="home-foot">
        <div className="brand"><HeartPulse size={22} /><span>Medi<em>Care</em></span></div>
        <small>© {new Date().getFullYear()} MediCare. Informations non contractuelles, sans valeur de diagnostic.</small>
      </footer>

      {modal && (
        <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && setModal(null)}>
          <div className="modal auth-modal" role="dialog" aria-modal="true" aria-label={modal === 'login' ? 'Connexion' : 'Inscription'}>
            <button className="close" aria-label="Fermer" onClick={() => setModal(null)}><X size={18} /></button>
            <div className="auth-form"><AuthForm key={modal} initialTab={modal} /></div>
          </div>
        </div>
      )}
    </div>
  );
}
