import { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../api.js';
import { EditForm, IconButton, Modal } from '../ui.jsx';

const URL_ = '/api/appointments/admin';
const LABEL = { pending: 'En attente', confirmed: 'Confirmé', refused: 'Refusé', cancelled: 'Annulé' };
const local = (d) => { const x = new Date(d); return new Date(x - x.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
const option = (u) => `${u.id} - ${u.name}`;

function Bars({ title, rows }) {
  const max = Math.max(1, ...rows.map(([, n]) => n));
  return (
    <section className="card chart">
      <h3>{title}</h3>
      {rows.map(([label, n]) => (
        <div key={label} className="bar-row">
          <span>{label}</span>
          <div className="bar"><i style={{ width: `${(n / max) * 100}%` }} /></div>
          <b>{n}</b>
        </div>
      ))}
      {!rows.length && <p className="muted">Aucune donnée.</p>}
    </section>
  );
}

export default function AdminAppointments() {
  const [data, setData] = useState({ appointments: [], stats: { status: [], specialty: [] } });
  const [users, setUsers] = useState([]);
  const [edit, setEdit] = useState(null);
  const [err, setErr] = useState('');
  const load = () => api.req(URL_).then(setData);
  useEffect(() => { Promise.all([load(), api.users().then(setUsers)]).catch((e) => setErr(e.message)); }, []);

  const isNew = edit === 'new';
  const save = async (f) => {
    const start = new Date(f.start).toISOString();
    if (isNew) await api.req(URL_, { method: 'POST', body: { doctorId: parseInt(f.doctor), patientId: parseInt(f.patient), start, reason: f.reason } });
    else await api.req(`${URL_}/${edit.id}`, { method: 'PUT', body: { start, reason: f.reason, status: Object.keys(LABEL).find((k) => LABEL[k] === f.status) } });
    setEdit(null); await load();
  };
  const remove = async (a) => {
    if (!window.confirm('Supprimer ce rendez-vous ?')) return;
    try { await api.req(`${URL_}/${a.id}`, { method: 'DELETE' }); await load(); } catch (e) { setErr(e.message); }
  };
  const fields = isNew
    ? [['doctor', 'Médecin', 'select', users.filter((u) => u.role === 'doctor' && u.status === 'approved' && u.active).map(option)],
       ['patient', 'Patient', 'select', users.filter((u) => u.role === 'patient' && u.active).map(option)],
       ['start', 'Date et heure', 'datetime-local'], ['reason', 'Motif']]
    : [['start', 'Date et heure', 'datetime-local'], ['status', 'Statut', 'select', Object.values(LABEL)], ['reason', 'Motif']];
  const count = (role) => users.filter((u) => u.role === role).length;
  const cards = [['Patients', count('patient')], ['Médecins', count('doctor')], ['Rendez-vous', data.appointments.length], ...data.stats.status.map((s) => [LABEL[s.label], s.total])];

  return (
    <>
      <header className="page-head with-action">
        <div><h1>Rendez-vous et statistiques</h1><p className="muted">Activité de la plateforme.</p></div>
        <button className="btn primary" onClick={() => setEdit('new')}><Plus size={15} />Nouveau rendez-vous</button>
      </header>
      {err && <div className="alert">{err}</div>}
      <div className="stats">{cards.map(([label, n]) => <div key={label} className="card stat"><b>{n}</b><span>{label}</span></div>)}</div>
      <div className="charts">
        <Bars title="Rendez-vous par statut" rows={data.stats.status.map((s) => [LABEL[s.label], s.total])} />
        <Bars title="Rendez-vous par spécialité" rows={data.stats.specialty.map((s) => [s.label, s.total])} />
      </div>
      <div className="card table-wrap">
        <table>
          <thead><tr><th>Date</th><th>Patient</th><th>Médecin</th><th>Statut</th><th>Actions</th></tr></thead>
          <tbody>
            {data.appointments.map((a) => (
              <tr key={a.id}>
                <td>{new Date(a.start).toLocaleString('fr-FR')}</td><td>{a.patientName}</td><td>{a.doctorName}</td><td>{LABEL[a.status]}</td>
                <td><div className="icon-actions">
                  <IconButton icon={Pencil} label="Modifier" onClick={() => setEdit(a)} />
                  <IconButton icon={Trash2} tone="danger" label="Supprimer" onClick={() => remove(a)} />
                </div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {edit && (
        <Modal title={isNew ? 'Nouveau rendez-vous' : 'Modifier le rendez-vous'} onClose={() => setEdit(null)}>
          <EditForm fields={fields} initial={isNew ? {} : { start: local(edit.start), status: LABEL[edit.status], reason: edit.reason }} onCancel={() => setEdit(null)} onSubmit={save} />
        </Modal>
      )}
    </>
  );
}
