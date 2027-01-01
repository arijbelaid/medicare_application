import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { EditForm, IconButton, Modal } from '../ui.jsx';
import { STATUS, day, hour } from '../format.js';

const BY = { patient: 'le patient', doctor: 'le médecin', admin: 'l’administrateur' };
const URL_ = '/api/appointments/doctor';
// date au format attendu par le champ datetime-local
const local = (d) => { const x = new Date(d); return new Date(x - x.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };

export default function Appointments() {
  const { user } = useAuth();
  const isDoctor = user.role === 'doctor';
  const [list, setList] = useState(null);
  const [tab, setTab] = useState('next');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const load = () => api.appointments().then(setList);
  useEffect(() => { load().catch((e) => setErr(e.message)); }, []);
  const [patients, setPatients] = useState(null); // seulement pour un médecin validé
  const [edit, setEdit] = useState(null); // 'new' ou un rendez-vous
  useEffect(() => { if (isDoctor) api.patients().then(setPatients).catch((e) => setErr(e.message)); }, []);

  const isNew = edit === 'new';
  const save = async (f) => {
    if (isNew) {
      await api.req(URL_, { method: 'POST', body: { patientId: parseInt(f.patient), start: new Date(f.start).toISOString(), reason: f.reason } });
    } else {
      // date inchangée : on renvoie l'originale pour garder le créneau réservé
      const start = f.start === local(edit.start) ? edit.start : new Date(f.start).toISOString();
      const status = Object.keys(STATUS).find((k) => STATUS[k][1] === f.status);
      await api.req(`${URL_}/${edit.id}`, { method: 'PUT', body: { start, status, reason: f.reason } });
    }
    setEdit(null); setErr('');
    await load();
  };
  const remove = async (a) => {
    if (!window.confirm(`Supprimer le rendez-vous de ${a.patientName} ?`)) return;
    setErr('');
    try { await api.req(`${URL_}/${a.id}`, { method: 'DELETE' }); await load(); } catch (e) { setErr(e.message); }
  };
  const fields = isNew
    ? [['patient', 'Patient', 'select', (patients || []).map((p) => `${p.id} - ${p.name}`)], ['start', 'Date et heure', 'datetime-local'], ['reason', 'Motif']]
    : [['start', 'Date et heure', 'datetime-local'], ['status', 'Statut', 'select', ['pending', 'confirmed', 'refused', 'cancelled'].map((k) => STATUS[k][1])], ['reason', 'Motif']];

  const [change, setChange] = useState(null); // { appt, slots }
  const label = (s) => `${day(s.start)} à ${hour(s.start)}`;
  const openChange = async (a) => {
    setErr('');
    try { setChange({ appt: a, slots: await api.req(`/api/appointments/doctors/${a.doctorId}/slots`) }); } catch (e) { setErr(e.message); }
  };
  const saveChange = async (f) => {
    const slot = change.slots.find((s) => label(s) === f.slot);
    await api.req(`/api/appointments/${change.appt.id}`, { method: 'PUT', body: { slotId: slot?.id, reason: f.reason } });
    setChange(null);
    await load();
  };

  const act = async (a, action, question) => {
    if (question && !window.confirm(question)) return;
    setErr(''); setBusy(true);
    try { await api.changeAppointment(a.id, action); } catch (e) { setErr(e.message); }
    await load().catch((e) => setErr(e.message));
    setBusy(false);
  };

  // à venir : demandes actives dont l'heure n'est pas passée ; le reste part dans l'historique
  const upcoming = (a) => ['pending', 'confirmed'].includes(a.status) && new Date(a.start) > new Date();
  const shown = (list || []).filter((a) => upcoming(a) === (tab === 'next'));
  if (tab === 'past') shown.reverse();

  return (
    <>
      <header className="page-head with-action">
        <div>
          <h1>{isDoctor ? 'Rendez-vous' : 'Mes rendez-vous'}</h1>
          <p className="muted">{isDoctor ? 'Ajoutez, confirmez, modifiez ou supprimez vos rendez-vous.' : 'Suivez vos demandes et leur historique.'}</p>
        </div>
        {patients && <button className="btn primary" onClick={() => setEdit('new')}><Plus size={15} />Nouveau rendez-vous</button>}
      </header>
      {err && <div className="alert" role="alert">{err}</div>}
      <div className="tabs appt-tabs">
        <button className={tab === 'next' ? 'on' : ''} onClick={() => setTab('next')}>À venir</button>
        <button className={tab === 'past' ? 'on' : ''} onClick={() => setTab('past')}>Historique</button>
      </div>
      {list && !shown.length && <p className="muted">Aucun rendez-vous.</p>}
      <div className="appt-list">
        {shown.map((a) => (
          <article key={a.id} className="card appt">
            <div className="appt-head">
              <div>
                <h3>{isDoctor ? a.patientName : a.doctorName}</h3>
                <p className="muted">{isDoctor ? a.patientPhone : `${a.specialty} · ${a.city}`}</p>
              </div>
              <div className="icon-actions">
                <span className={'badge ' + STATUS[a.status][0]}>{STATUS[a.status][1]}</span>
                {patients && (
                  <>
                    <IconButton icon={Pencil} label="Modifier" onClick={() => setEdit(a)} />
                    <IconButton icon={Trash2} tone="danger" label="Supprimer" onClick={() => remove(a)} />
                  </>
                )}
              </div>
            </div>
            <p><strong>{day(a.start)}</strong>, de {hour(a.start)} à {hour(a.end)}</p>
            {a.reason && <p>Motif : {a.reason}</p>}
            <details>
              <summary>Suivi de la demande</summary>
              <ul>{a.history.map((h, i) => <li key={i}>{STATUS[h.status][1]} par {BY[h.by]}, le {new Date(h.at).toLocaleString('fr-FR')}</li>)}</ul>
            </details>
            {upcoming(a) && (
              <div className="appt-actions">
                {isDoctor && a.status === 'pending' && (
                  <>
                    <button className="btn primary" disabled={busy} onClick={() => act(a, 'confirm')}>Confirmer</button>
                    <button className="btn danger" disabled={busy} onClick={() => act(a, 'refuse', 'Refuser cette demande ?')}>Refuser</button>
                  </>
                )}
                {!isDoctor && <button className="btn light" disabled={busy} onClick={() => openChange(a)}>Modifier</button>}
                {(!isDoctor || a.status === 'confirmed') && <button className="btn danger" disabled={busy} onClick={() => act(a, 'cancel', 'Annuler ce rendez-vous ?')}>Annuler</button>}
              </div>
            )}
          </article>
        ))}
      </div>
      {change && (
        <Modal title="Modifier mon rendez-vous" onClose={() => setChange(null)}>
          <EditForm fields={[['slot', 'Créneau', 'select', ['Garder la date actuelle', ...change.slots.map(label)]], ['reason', 'Motif']]}
            initial={{ slot: 'Garder la date actuelle', reason: change.appt.reason || '' }} onCancel={() => setChange(null)} onSubmit={saveChange} />
        </Modal>
      )}
      {edit && (
        <Modal title={isNew ? 'Nouveau rendez-vous' : 'Modifier le rendez-vous'} onClose={() => setEdit(null)}>
          <EditForm fields={fields} initial={isNew ? {} : { start: local(edit.start), status: STATUS[edit.status][1], reason: edit.reason || '' }} onCancel={() => setEdit(null)} onSubmit={save} />
        </Modal>
      )}
    </>
  );
}
