import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { api } from '../api.js';
import { STATUS, byDay, hour } from '../format.js';
import { IconButton } from '../ui.jsx';

export default function Schedule() {
  const [slots, setSlots] = useState(null);
  const [f, setF] = useState({ date: '', from: '09:00', to: '12:00', duration: '30' });
  const [msg, setMsg] = useState({});
  const [busy, setBusy] = useState(false);
  const load = () => api.mySlots().then(setSlots);
  useEffect(() => { load().catch((e) => setMsg({ err: e.message })); }, []);
  const field = (k) => ({ value: f[k], required: true, onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  const today = new Date().toLocaleDateString('sv-SE'); // AAAA-MM-JJ, heure locale

  const add = async (e) => {
    e.preventDefault(); setMsg({}); setBusy(true);
    try {
      const at = (time) => new Date(`${f.date}T${time}`).toISOString();
      const r = await api.addSlots({ start: at(f.from), end: at(f.to), duration: Number(f.duration) });
      setMsg({ ok: `${r.created} créneau(x) ajouté(s)${r.skipped ? `, ${r.skipped} ignoré(s) car déjà existant(s)` : ''}.` });
      await load();
    } catch (x) { setMsg({ err: x.message }); }
    setBusy(false);
  };
  const remove = async (s) => {
    setMsg({});
    try { await api.deleteSlot(s.id); } catch (x) { setMsg({ err: x.message }); }
    await load().catch(() => {});
  };

  return (
    <>
      <header className="page-head">
        <h1>Mes créneaux</h1>
        <p className="muted">Indiquez vos horaires : la plage est découpée en créneaux de consultation.</p>
      </header>
      {msg.ok && <div className="toast" role="status">{msg.ok}</div>}
      {msg.err && <div className="alert" role="alert">{msg.err}</div>}
      <form className="card slot-form" onSubmit={add}>
        <label>Date<input type="date" min={today} {...field('date')} /></label>
        <label>De<input type="time" {...field('from')} /></label>
        <label>À<input type="time" {...field('to')} /></label>
        <label>Durée<select {...field('duration')}>{[15, 20, 30, 45, 60].map((d) => <option key={d} value={d}>{d} min</option>)}</select></label>
        <button className="btn primary" disabled={busy}>Ajouter</button>
      </form>
      {slots && !slots.length && <p className="muted">Aucun créneau à venir.</p>}
      {byDay(slots || []).map(([label, list]) => (
        <section key={label} className="slot-day">
          <h3>{label}</h3>
          <div className="slot-list">
            {list.map((s) => (
              <div key={s.id} className="card slot-item">
                <strong>{hour(s.start)} – {hour(s.end)}</strong>
                {s.status
                  ? <><span className={'badge ' + STATUS[s.status][0]}>{STATUS[s.status][1]}</span><span className="muted">{s.patient}</span></>
                  : <><span className="muted">Libre</span><IconButton icon={Trash2} tone="danger" label="Supprimer le créneau" onClick={() => remove(s)} /></>}
              </div>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
