import { createContext, useContext, useEffect, useState } from 'react';
import { api } from './api.js';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('mc_user') || 'null'));
  const store = ({ token, user }) => {
    localStorage.setItem('mc_token', token);
    localStorage.setItem('mc_user', JSON.stringify(user));
    setUser(user);
  };
  const clear = () => { localStorage.removeItem('mc_token'); localStorage.removeItem('mc_user'); setUser(null); };

  // Au chargement : vérifie que la session est toujours valide et rafraîchit le profil
  useEffect(() => {
    if (!localStorage.getItem('mc_token')) return;
    api.me().then((u) => { localStorage.setItem('mc_user', JSON.stringify(u)); setUser(u); }).catch(() => {});
  }, []);

  const login = async (b) => store(await api.login(b));
  const register = async (b) => store(await api.register(b));
  const logout = async () => { try { await api.logout(); } catch {} clear(); };
  const saveProfile = async (b) => {
    const u = await api.saveProfile(b);
    localStorage.setItem('mc_user', JSON.stringify(u)); setUser(u);
  };
  const deleteAccount = async () => { await api.deleteMe(); clear(); };
  return <Ctx.Provider value={{ user, login, register, logout, saveProfile, deleteAccount }}>{children}</Ctx.Provider>;
}
