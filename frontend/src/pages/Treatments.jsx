import { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { EditForm, IconButton, Modal } from '../ui.jsx';

const DIET = 'Régime alimentaire';
const FIELDS = {
  'Médicament': [['name', 'Nom du médicament'], ['dosage', 'Posologie'], ['duration', 'Durée'], ['advice', 'Recommandations', 'area']],
  [DIET]: [['name', 'Nom du régime'], ['goal', 'Objectif'], ['duration', 'Durée'], ['allowed', 'Aliments recommandés', 'area'],
    ['forbidden', 'Aliments à éviter', 'area'], ['meals', 'Exemple de repas (matin, midi, soir)', 'area'], ['advice', 'Autres conseils', 'area']]
};
// colonnes : [titre, contenu]
const COLUMNS = {
  'Médicament': [['Posologie', (t) => t.dosage]],
  [DIET]: [['Objectif', (t) => t.goal || t.dosage], ['À privilégier', (t) => t.allowed], ['À éviter', (t) => t.forbidden], ['Repas', (t) => t.meals]]
};

export default function Treatments() {
  const { user } = useAuth();
  const doctor = user.role === 'doctor';
  const [patients, setPatients] = useState([]);
  const [patientId, setPatientId] = useState('');
  const [items, setItems] = useState([]);
  const [edit, setEdit] = useState(null); // { type, ... }
  const [err, setErr] = useState('');
  const ready = !doctor || patientId;
  const load = () => api.req(`/api/treatments?patientId=${patientId}`).then(setItems);
  useEffect(() => { if (doctor) api.patients().then(setPatients).catch((e) => setErr(e.message)); }, []);
  useEffect(() => { setItems([]); if (ready) load().catch((e) => setErr(e.message)); }, [patientId]);

  const save = async (f) => {
    const id = edit.id ? `/${edit.id}` : '';
    await api.req(`/api/treatments${id}`, { method: id ? 'PUT' : 'POST', body: { ...f, type: edit.type, patientId } });
    setEdit(null); await load();
  };
  const remove = async (t) => {
    if (!window.confirm(`Supprimer « ${t.name} » ?`)) return;
    try { await api.req(`/api/treatments/${t.id}`, { method: 'DELETE' }); await load(); } catch (e) { setErr(e.message); }
  };

  return (
    <>
      <header className="page-head with-action">
        <div><h1>{doctor ? 'Prescriptions' : 'Mes traitements'}</h1><p className="muted">Médicaments, régimes et historique.</p></div>
        {ready && (
          <div className="actions">
            <button className="btn primary" onClick={() => setEdit({ type: 'Médicament' })}><Plus size={15} />Médicament</button>
            <button className="btn light" onClick={() => setEdit({ type: DIET })}><Plus size={15} />Régime alimentaire</button>
          </div>
        )}
      </header>
      {err && <div className="alert">{err}</div>}
      {doctor && (
        <div className="filters">
          <select value={patientId} onChange={(e) => setPatientId(e.target.value)} aria-label="Patient">
            <option value="">Choisir un patient</option>
            {patients.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.email})</option>)}
          </select>
        </div>
      )}
      {Object.keys(FIELDS).map((type) => {
        const rows = items.filter((t) => t.type === type);
        return (
          <section key={type}>
            <h2 className="h2">{type === DIET ? 'Régimes alimentaires' : 'Médicaments'}</h2>
            <div className="card table-wrap">
              <table>
                <thead><tr><th>Date</th><th>Nom</th>{COLUMNS[type].map(([title]) => <th key={title}>{title}</th>)}<th>Durée</th><th>Ajouté par</th><th>Actions</th></tr></thead>
                <tbody>
                  {rows.map((t) => (
                    <tr key={t.id}>
                      <td>{new Date(t.createdAt).toLocaleDateString('fr-FR')}</td>
                      <td>{t.name}<div className="muted">{t.advice}</div></td>
                      {COLUMNS[type].map(([title, value]) => <td key={title}>{value(t)}</td>)}
                      <td>{t.duration}</td><td>{t.authorName}</td>
                      <td>{t.authorId === user.id && <div className="icon-actions">
                        <IconButton icon={Pencil} label="Modifier" onClick={() => setEdit({ ...t, goal: t.goal || (type === DIET ? t.dosage : '') })} />
                        <IconButton icon={Trash2} tone="danger" label="Supprimer" onClick={() => remove(t)} />
                      </div>}</td>
                    </tr>
                  ))}
                  {!rows.length && <tr><td colSpan={COLUMNS[type].length + 5} className="muted">Aucun élément.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
      {edit && (
        <Modal title={`${edit.id ? 'Modifier' : 'Ajouter'} : ${edit.type === DIET ? 'régime alimentaire' : 'médicament'}`} onClose={() => setEdit(null)}>
          <EditForm fields={FIELDS[edit.type]} initial={edit} onCancel={() => setEdit(null)} onSubmit={save} />
        </Modal>
      )}
    </>
  );
}
