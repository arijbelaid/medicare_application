import { useState } from 'react';
import { Pencil } from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { OWN } from '../fields.js';
import { EditForm, Modal } from '../ui.jsx';

const STATUS = {
  pending: 'Votre compte médecin est en attente de validation par l’administrateur.',
  rejected: 'Votre compte médecin a été refusé. Contactez l’administrateur.'
};

export default function Profile() {
  const { user, saveProfile, deleteAccount } = useAuth();
  const [editing, setEditing] = useState(false);
  const [msg, setMsg] = useState({});
  const fields = OWN[user.role];
  const show = (k, type) => (user[k] === '' || user[k] == null ? 'Non renseigné' : type === 'date' ? new Date(user[k]).toLocaleDateString('fr-FR') : user[k]);

  const remove = async () => {
    if (!window.confirm('Supprimer définitivement votre compte ?')) return;
    try { await deleteAccount(); } catch (x) { setMsg({ err: x.message }); }
  };

  return (
    <>
      <header className="page-head with-action">
        <div>
          <h1>Mon compte</h1>
          <p className="muted">{user.email}</p>
        </div>
        <button className="btn primary" onClick={() => { setMsg({}); setEditing(true); }}><Pencil size={15} />Modifier</button>
      </header>
      {user.role === 'doctor' && STATUS[user.status] && <div className="alert" role="status">{STATUS[user.status]}</div>}
      {msg.ok && <div className="toast" role="status">{msg.ok}</div>}
      {msg.err && <div className="alert" role="alert">{msg.err}</div>}
      <dl className="card home-ref">
        {fields.map(([k, label, type]) => <div key={k}><dt>{label}</dt><dd>{show(k, type)}</dd></div>)}
      </dl>
      {user.role !== 'admin' && <button className="btn danger delete-me" onClick={remove}>Supprimer mon compte</button>}
      {editing && (
        <Modal title="Modifier mon compte" onClose={() => setEditing(false)}>
          <EditForm fields={fields} initial={user} onCancel={() => setEditing(false)}
            onSubmit={async (f) => { await saveProfile(f); setEditing(false); setMsg({ ok: 'Profil enregistré.' }); }} />
        </Modal>
      )}
    </>
  );
}
