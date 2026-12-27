import { useEffect, useState } from 'react';
import { Ban, Check, Download, Eye, Pencil, Power, Trash2, X } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { OTHER } from '../fields.js';
import { EditForm, IconButton, Modal } from '../ui.jsx';

const ROLE = { patient: 'Patient', doctor: 'Médecin', admin: 'Administrateur' };
const STATUS = { pending: ['pending', 'En attente'], approved: ['confirmed', 'Validé'], rejected: ['cancelled', 'Refusé'] };
const EXT = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png' };

export default function Admin() {
  const { user: me, saveProfile } = useAuth();
  const [editing, setEditing] = useState(null);
  const [diploma, setDiploma] = useState(null);
  const [users, setUsers] = useState([]);
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [err, setErr] = useState('');
  const load = () => api.users().then(setUsers);
  useEffect(() => { load().catch((e) => setErr(e.message)); }, []);

  const run = async (action) => {
    setErr('');
    try { await action(); await load(); } catch (e) { setErr(e.message); }
  };
  const view = (u) => run(async () => {
    const blob = await api.diploma(u.id);
    setDiploma({ name: u.name, id: u.id, type: blob.type, url: URL.createObjectURL(blob) });
  });
  const closeDiploma = () => { URL.revokeObjectURL(diploma.url); setDiploma(null); };
  const save = async (f) => {
    if (editing.id === me.id) await saveProfile(f); else await api.editUser(editing.id, f);
    setEditing(null);
    await load();
  };

  const isPending = (u) => u.role === 'doctor' && u.status === 'pending';
  const match = { all: () => true, pending: isPending, patient: (u) => u.role === 'patient', doctor: (u) => u.role === 'doctor', admin: (u) => u.role === 'admin', inactive: (u) => !u.active };
  const list = users.filter((u) => match[filter](u) && `${u.name} ${u.email}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <>
      <header className="page-head">
        <h1>Gestion des comptes</h1>
        <p className="muted">Validez les médecins et gérez les comptes de la plateforme.</p>
      </header>
      {err && <div className="alert" role="alert">{err}</div>}
      <div className="stats">
        <div className="card stat"><b>{users.filter(match.patient).length}</b><span>Patients</span></div>
        <div className="card stat"><b>{users.filter(match.doctor).length}</b><span>Médecins</span></div>
        <div className="card stat"><b>{users.filter(isPending).length}</b><span>Médecins à valider</span></div>
      </div>
      <div className="filters">
        <input type="search" placeholder="Rechercher par nom ou e-mail" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filtrer">
          <option value="all">Tous les comptes</option>
          <option value="pending">À valider</option>
          <option value="patient">Patients</option>
          <option value="doctor">Médecins</option>
          <option value="admin">Administrateurs</option>
          <option value="inactive">Désactivés</option>
        </select>
      </div>
      <div className="card table-wrap">
        <table>
          <thead><tr><th>Nom</th><th>E-mail</th><th>Rôle</th><th>Validation</th><th>État</th><th>Diplôme</th><th>Actions</th></tr></thead>
          <tbody>
            {list.map((u) => (
              <tr key={u.id}>
                <td>{u.name}</td><td>{u.email}</td>
                <td><span className={'badge role-' + u.role}>{ROLE[u.role]}</span></td>
                <td>{u.role === 'doctor' ? <span className={'badge ' + STATUS[u.status][0]}>{STATUS[u.status][1]}</span> : '–'}</td>
                <td><span className={'badge ' + (u.active ? 'confirmed' : 'cancelled')}>{u.active ? 'Actif' : 'Désactivé'}</span></td>
                <td>{u.hasDiploma ? <IconButton icon={Eye} label={`Voir le diplôme de ${u.name}`} onClick={() => view(u)} /> : '–'}</td>
                <td>
                  <div className="icon-actions">
                    <IconButton icon={Pencil} label="Modifier" onClick={() => setEditing(u)} />
                    {u.id !== me.id && (
                      <>
                        {u.role === 'doctor' && u.status !== 'approved' && <IconButton icon={Check} tone="ok" label="Valider" onClick={() => run(() => api.updateUser(u.id, { status: 'approved' }))} />}
                        {u.role === 'doctor' && u.status !== 'rejected' && <IconButton icon={X} tone="warn" label="Refuser" onClick={() => run(() => api.updateUser(u.id, { status: 'rejected' }))} />}
                        <IconButton icon={u.active ? Ban : Power} label={u.active ? 'Désactiver' : 'Activer'} onClick={() => run(() => api.updateUser(u.id, { active: !u.active }))} />
                        <IconButton icon={Trash2} tone="danger" label="Supprimer" onClick={() => window.confirm(`Supprimer le compte de ${u.name} ?`) && run(() => api.deleteUser(u.id))} />
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={7} className="muted">Aucun compte.</td></tr>}
          </tbody>
        </table>
      </div>
      {editing && (
        <Modal title={`Modifier ${editing.name}`} onClose={() => setEditing(null)}>
          <EditForm fields={OTHER[editing.role]} initial={editing} onCancel={() => setEditing(null)} onSubmit={save} />
        </Modal>
      )}
      {diploma && (
        <Modal title={`Diplôme de ${diploma.name}`} onClose={closeDiploma} wide>
          {diploma.type === 'application/pdf'
            ? <iframe className="diploma" src={diploma.url} title="Diplôme" />
            : <img className="diploma" src={diploma.url} alt={`Diplôme de ${diploma.name}`} />}
          <a className="btn light" href={diploma.url} download={`diplome-${diploma.id}.${EXT[diploma.type] || 'bin'}`}><Download size={15} />Télécharger</a>
        </Modal>
      )}
    </>
  );
}
