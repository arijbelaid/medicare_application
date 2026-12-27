import { useEffect, useState } from 'react';
import { Pencil, Trash2, UserPlus } from 'lucide-react';
import { api } from '../api.js';
import { EDIT_PATIENT, NEW_PATIENT } from '../fields.js';
import { EditForm, IconButton, Modal } from '../ui.jsx';

export default function Patients() {
  const [patients, setPatients] = useState(null);
  const [q, setQ] = useState('');
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  const [editing, setEditing] = useState(null); // 'new' ou un patient
  const load = () => api.patients().then(setPatients);
  useEffect(() => { load().catch((e) => setErr(e.message)); }, []);
  const list = (patients || []).filter((p) => `${p.name} ${p.email}`.toLowerCase().includes(q.toLowerCase()));

  const save = async (f) => {
    if (editing === 'new') { await api.addPatient(f); setOk('Patient ajouté. Un lien pour choisir son mot de passe lui a été envoyé.'); }
    else { await api.editPatient(editing.id, f); setOk('Patient modifié.'); }
    setEditing(null); setErr('');
    await load();
  };
  const remove = async (p) => {
    if (!window.confirm(`Supprimer définitivement le compte de ${p.name} ?`)) return;
    setOk(''); setErr('');
    try { await api.deletePatient(p.id); await load(); } catch (e) { setErr(e.message); }
  };

  return (
    <>
      <header className="page-head with-action">
        <div>
          <h1>Patients</h1>
          <p className="muted">Ajoutez, modifiez ou supprimez les comptes des patients.</p>
        </div>
        {patients && <button className="btn primary" onClick={() => { setOk(''); setEditing('new'); }}><UserPlus size={15} />Ajouter un patient</button>}
      </header>
      {err && <div className="alert" role="alert">{err}</div>}
      {ok && <div className="toast" role="status">{ok}</div>}
      {patients && (
        <>
          <div className="filters"><input type="search" placeholder="Rechercher un patient" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div className="card table-wrap">
            <table>
              <thead><tr><th>Nom</th><th>E-mail</th><th>Téléphone</th><th>Sexe</th><th>Maladies</th><th>Actions</th></tr></thead>
              <tbody>
                {list.map((p) => (
                  <tr key={p.id}>
                    <td>{p.name}</td><td>{p.email}</td><td>{p.phone}</td><td>{p.gender}</td><td>{p.diseases || '–'}</td>
                    <td>
                      <div className="icon-actions">
                        <IconButton icon={Pencil} label="Modifier" onClick={() => { setOk(''); setEditing(p); }} />
                        <IconButton icon={Trash2} tone="danger" label="Supprimer" onClick={() => remove(p)} />
                      </div>
                    </td>
                  </tr>
                ))}
                {!list.length && <tr><td colSpan={6} className="muted">Aucun patient.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}
      {editing && (
        <Modal title={editing === 'new' ? 'Ajouter un patient' : `Modifier ${editing.name}`} onClose={() => setEditing(null)}>
          <EditForm fields={editing === 'new' ? NEW_PATIENT : EDIT_PATIENT} initial={editing === 'new' ? {} : editing}
            submitLabel={editing === 'new' ? 'Ajouter' : 'Enregistrer'} onCancel={() => setEditing(null)} onSubmit={save} />
        </Modal>
      )}
    </>
  );
}
