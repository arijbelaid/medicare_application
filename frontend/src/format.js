export const day = (d) => new Date(d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const hour = (d) => new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
export const byDay = (list) => Object.entries(list.reduce((all, x) => ((all[day(x.start)] ||= []).push(x), all), {}));
export const STATUS = { pending: ['pending', 'En attente'], confirmed: ['confirmed', 'Confirmé'], refused: ['cancelled', 'Refusé'], cancelled: ['done', 'Annulé'] };
