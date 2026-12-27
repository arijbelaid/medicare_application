import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [msg, setMsg] = useState({});
  const submit = async (e) => {
    e.preventDefault();
    if (password !== confirm) return setMsg({ err: 'Les deux mots de passe sont différents.' });
    try {
      const r = await api.reset({ token: params.get('token') || '', password });
      localStorage.removeItem('mc_token'); localStorage.removeItem('mc_user');
      setMsg({ ok: r.message });
    } catch (x) { setMsg({ err: x.message }); }
  };
  return (
    <div className="auth-form reset">
      <form onSubmit={submit}>
        <h2>Nouveau mot de passe</h2>
        {msg.ok ? <><div className="toast" role="status">{msg.ok}</div><Link to="/login" reloadDocument>Se connecter</Link></> : <>
          <label>Nouveau mot de passe<input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" /></label>
          <label>Confirmation<input type="password" required minLength={6} value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" /></label>
          {msg.err && <div className="alert" role="alert">{msg.err}</div>}
          <button className="btn primary full">Enregistrer le mot de passe</button>
        </>}
      </form>
    </div>
  );
}
