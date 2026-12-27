import { useState } from 'react';
import { api } from '../api.js';

const read = (file) => new Promise((ok, ko) => {
  const r = new FileReader();
  r.onload = () => ok({ type: file.type, data: r.result.split(',')[1] });
  r.onerror = ko;
  r.readAsDataURL(file);
});

export default function Chat() {
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState('');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const send = async (e) => {
    e.preventDefault(); setErr('');
    const form = e.target;
    if (!question.trim() && !file) return;
    if (file && file.size > 4 * 1024 * 1024) return setErr('Fichier limité à 4 Mo.');
    setBusy(true);
    try {
      const body = { question, file: file && await read(file) };
      const r = await api.req('/api/treatments/chat', { method: 'POST', body });
      setMessages((m) => [...m, { me: true, text: question || file.name }, { text: r.answer }]);
      setQuestion(''); setFile(null); form.reset();
    } catch (x) { setErr(x.message); }
    setBusy(false);
  };

  return (
    <>
      <header className="page-head">
        <h1>Assistant santé</h1>
        <p className="muted">Posez une question ou joignez une analyse. Vos envois sont traités par un service d’IA externe (Google Gemini). Ce n’est pas un avis médical.</p>
      </header>
      <div className="card chat">
        <div className="chat-body">
          {messages.map((m, i) => <div key={i} className={'msg ' + (m.me ? 'me' : 'bot')}><p>{m.text}</p></div>)}
          {busy && <p className="muted">Analyse en cours…</p>}
        </div>
        {err && <div className="alert chat-alert">{err}</div>}
        <form onSubmit={send}>
          <div className="chat-input"><input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setFile(e.target.files[0] || null)} aria-label="Analyse" /></div>
          <div className="chat-input">
            <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Votre question" />
            <button className="btn primary" disabled={busy}>Envoyer</button>
          </div>
        </form>
      </div>
    </>
  );
}
