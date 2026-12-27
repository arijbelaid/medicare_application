import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarPlus, MapPin, Phone } from 'lucide-react';
import { api } from '../api.js';
import { SPECS, initials } from '../constants.js';
import { byDay, day, hour } from '../format.js';
import { Modal } from '../ui.jsx';

export default function Search() {
  const [query, setQuery] = useState({ name: '', specialty: '', city: '' });
  const [doctors, setDoctors] = useState(null);
  const [doctor, setDoctor] = useState(null);
  const [err, setErr] = useState('');
  const [booked, setBooked] = useState(false);
  const [version, setVersion] = useState(0);

  // petite pause de saisie ; une réponse périmée est ignorée
  useEffect(() => {
    let stale = false;
    const t = setTimeout(() => api.searchDoctors(query)
      .then((d) => { if (!stale) { setDoctors(d); setErr(''); } })
      .catch((e) => { if (!stale) setErr(e.message); }), 300);
    return () => { stale = true; clearTimeout(t); };
  }, [query, version]);
  const field = (k) => ({ value: query[k], onChange: (e) => setQuery({ ...query, [k]: e.target.value }) });

  return (
    <>
      <header className="page-head">
        <h1>Trouver un médecin</h1>
        <p className="muted">Cherchez par nom, spécialité ou ville, puis choisissez un créneau.</p>
      </header>
      {booked && <div className="toast" role="status">Demande envoyée. Suivez la réponse du médecin dans <Link to="/rendez-vous">Mes rendez-vous</Link>.</div>}
      {err && <div className="alert" role="alert">{err}</div>}
      <div className="search three">
        <input type="search" placeholder="Nom du médecin" aria-label="Nom du médecin" {...field('name')} />
        <select aria-label="Spécialité" {...field('specialty')}>
          <option value="">Toutes les spécialités</option>
          {SPECS.map((s) => <option key={s}>{s}</option>)}
        </select>
        <input type="search" placeholder="Ville" aria-label="Ville" {...field('city')} />
      </div>
      {!doctors && !err && <p className="muted">Recherche…</p>}
      {doctors && !doctors.length && <p className="muted">Aucun médecin ne correspond à votre recherche.</p>}
      <div className="doc-grid">
        {(doctors || []).map((d) => (
          <article className="card doc-card" key={d.id}>
            <div className="doc-top">
              <div className="avatar">{initials(d.name)}</div>
              <div><h3>{d.name}</h3><span className="chip">{d.specialty}</span></div>
            </div>
            <p><MapPin size={15} />{d.city}</p>
            <p><Phone size={15} />{d.phone}</p>
            <p className="muted">{Number(d.price)} DT la consultation</p>
            {d.bio && <p className="muted">{d.bio}</p>}
            <p className="muted">{d.free ? `Prochain créneau : ${day(d.next)} à ${hour(d.next)}` : 'Aucun créneau disponible'}</p>
            <button className="btn primary" disabled={!d.free} onClick={() => { setBooked(false); setDoctor(d); }}><CalendarPlus size={16} />Prendre rendez-vous</button>
          </article>
        ))}
      </div>
      {doctor && <Booking doctor={doctor} onClose={() => { setDoctor(null); setVersion((v) => v + 1); }}
        onBooked={() => { setDoctor(null); setBooked(true); setVersion((v) => v + 1); }} />}
    </>
  );
}

function Booking({ doctor, onClose, onBooked }) {
  const [slots, setSlots] = useState(null);
  const [slot, setSlot] = useState(null);
  const [reason, setReason] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const load = () => api.doctorSlots(doctor.id).then(setSlots);
  useEffect(() => { load().catch((e) => setErr(e.message)); }, []);

  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try { await api.book({ slotId: slot, reason }); onBooked(); }
    catch (x) { setErr(x.message); setSlot(null); setBusy(false); load().catch(() => {}); }
  };

  return (
    <Modal title={`Rendez-vous avec ${doctor.name}`} onClose={onClose}>
      <form onSubmit={submit}>
        {!slots && !err && <p className="muted">Chargement…</p>}
        {slots && !slots.length && <p className="muted">Aucun créneau disponible.</p>}
        {byDay(slots || []).map(([label, list]) => (
          <div key={label} className="slot-day">
            <h3>{label}</h3>
            <div className="slot-list">
              {list.map((s) => <button type="button" key={s.id} className={'slot' + (slot === s.id ? ' on' : '')} aria-pressed={slot === s.id} onClick={() => setSlot(s.id)}>{hour(s.start)}</button>)}
            </div>
          </div>
        ))}
        {!!slots?.length && <label>Motif de la consultation<textarea rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} /></label>}
        {err && <div className="alert" role="alert">{err}</div>}
        <button className="btn primary full" disabled={!slot || busy}>Demander ce rendez-vous</button>
      </form>
    </Modal>
  );
}
