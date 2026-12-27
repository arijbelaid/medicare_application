import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { DISEASES } from './constants.js';

// Cases à cocher + champ libre pour les autres maladies
function DiseasesField({ label, initial, onChange }) {
  const [start] = useState(() => String(initial || '').split(',').map((s) => s.trim()).filter(Boolean));
  const [picked, setPicked] = useState(() => start.filter((d) => DISEASES.includes(d)));
  const [other, setOther] = useState(() => start.filter((d) => !DISEASES.includes(d)).join(', '));
  const update = (p, o) => { setPicked(p); setOther(o); onChange([...p, o.trim()].filter(Boolean)); };
  return (
    <div className="wide">
      <fieldset className="checks">
        <legend>{label}</legend>
        {DISEASES.map((d) => (
          <label key={d}><input type="checkbox" checked={picked.includes(d)}
            onChange={() => update(picked.includes(d) ? picked.filter((x) => x !== d) : [...picked, d], other)} />{d}</label>
        ))}
      </fieldset>
      <label>Autre maladie<input maxLength={500} value={other} onChange={(e) => update(picked, e.target.value)} placeholder="Écrivez ici" /></label>
    </div>
  );
}

export function Modal({ title, onClose, wide, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={'modal' + (wide ? ' wide-modal' : '')} role="dialog" aria-modal="true" aria-label={title}>
        <button type="button" className="close" onClick={onClose} aria-label="Fermer"><X size={18} /></button>
        <h2 className="modal-title">{title}</h2>
        {children}
      </div>
    </div>
  );
}

export function EditForm({ fields, initial = {}, onSubmit, onCancel, submitLabel = 'Enregistrer' }) {
  const [f, setF] = useState(() => Object.fromEntries(fields.map(([k, , type]) => [k, type === 'date' ? String(initial[k] || '').slice(0, 10) : initial[k] ?? ''])));
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try { await onSubmit(f); } catch (x) { setErr(x.message); setBusy(false); }
  };
  const input = (k, type = 'text', options) => {
    const optional = ['bio', 'diseases', 'duration', 'advice', 'reason', 'forbidden', 'meals'].includes(k) || (initial.role === 'admin' && k === 'phone');
    const props = { value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }), required: !optional };
    if (type === 'select') return <select {...props}><option value="">Choisir</option>{options.map((o) => <option key={o}>{o}</option>)}</select>;
    if (type === 'area') return <textarea rows={3} {...props} />;
    return <input type={type} {...props} />;
  };
  return (
    <form className="edit-form" onSubmit={submit}>
      {fields.map(([k, label, type, options]) => (type === 'diseases'
        ? <DiseasesField key={k} label={label} initial={initial[k]} onChange={(v) => setF((old) => ({ ...old, [k]: v }))} />
        : <label key={k} className={type === 'area' ? 'wide' : ''}>{label}{input(k, type, options)}</label>))}
      {err && <div className="alert wide" role="alert">{err}</div>}
      <div className="actions wide">
        <button type="button" className="btn light" onClick={onCancel}>Annuler</button>
        <button className="btn primary" disabled={busy}>{submitLabel}</button>
      </div>
    </form>
  );
}

export const IconButton = ({ icon: Icon, label, tone = '', onClick }) => (
  <button type="button" className={'icon-btn ' + tone} onClick={onClick} title={label} aria-label={label}><Icon size={16} /></button>
);
