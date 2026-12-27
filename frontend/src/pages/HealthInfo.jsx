import { Activity, Apple, HeartPulse, Moon, Smile } from 'lucide-react';

const DISEASE_INFO = [
  ['Diabète', 'Taux de sucre trop élevé dans le sang.', 'Limitez les sucres, bougez régulièrement et faites contrôler votre glycémie.'],
  ['Hypertension', 'Pression artérielle élevée, souvent sans symptôme.', 'Réduisez le sel, surveillez votre tension et suivez le traitement prescrit.'],
  ['Asthme', 'Inflammation des bronches qui gêne la respiration.', 'Évitez la fumée et vos déclencheurs, et gardez votre inhalateur à portée de main.'],
  ['Maladie cardiaque', 'Atteinte du cœur ou de ses artères.', 'Ne fumez pas et respectez votre suivi. Une douleur dans la poitrine est une urgence.'],
  ['Maladie rénale', 'Les reins filtrent moins bien le sang.', 'Contrôlez tension et glycémie, et évitez les anti-inflammatoires sans avis médical.'],
  ['Maladie de la thyroïde', 'La thyroïde produit trop ou pas assez d’hormones.', 'Faites doser la TSH selon le suivi prévu et ne modifiez pas seul votre traitement.'],
  ['Cholestérol élevé', 'Excès de graisses dans le sang qui fragilise les artères.', 'Privilégiez les fibres, limitez les graisses saturées et pratiquez une activité physique.'],
  ['Anémie', 'Manque d’hémoglobine, qui provoque souvent de la fatigue.', 'Consultez pour en trouver la cause avant de prendre du fer.'],
  ['Épilepsie', 'Trouble neurologique provoquant des crises.', 'Prenez le traitement à heures fixes et dormez suffisamment. Informez vos proches.'],
  ['Allergies', 'Réaction excessive du système immunitaire.', 'Identifiez et évitez l’allergène. Un gonflement du visage ou une gêne pour respirer est une urgence.'],
];

const TIPS = [
  { icon: Activity, title: 'Bouger chaque semaine', text: 'Pour un adulte, l’OMS recommande au moins 150 minutes d’activité modérée par semaine, comme la marche rapide, le vélo ou la natation.' },
  { icon: Apple, title: 'Manger équilibré', text: 'Privilégiez les fruits, les légumes, les céréales complètes et les légumineuses. Limitez le sel (moins de 5 g par jour), les sucres ajoutés et les produits ultra-transformés.' },
  { icon: Moon, title: 'Bien dormir', text: 'Un adulte a besoin en général de 7 à 9 heures de sommeil par nuit. Des horaires réguliers améliorent la qualité du repos.' },
  { icon: Smile, title: 'Prendre soin de son moral', text: 'Stress, fatigue persistante ou tristesse qui dure : en parler à un proche ou à un professionnel est une vraie démarche de santé.' },
  { icon: HeartPulse, title: 'Faire ses dépistages', text: 'Tension artérielle, glycémie et cholestérol se contrôlent par de simples analyses. Un suivi régulier permet d’agir tôt.' }
];

const REPERES = [
  ['Tension artérielle', 'Au cabinet, on parle d’hypertension à partir de 140/90 mmHg, sur plusieurs mesures.'],
  ['Glycémie à jeun', 'Environ 0,70 à 1,10 g/L est considéré comme normal. À partir de 1,26 g/L, confirmée à deux reprises, le médecin évoque un diabète.'],
  ['Hémoglobine', 'Valeurs usuelles : environ 12 à 16 g/dL chez la femme et 13 à 17 g/dL chez l’homme.'],
  ['LDL-cholestérol', 'Le niveau souhaitable dépend de votre risque cardiovasculaire : c’est votre médecin qui fixe votre objectif.']
];

export default function HealthInfo() {
  return (
    <>
      <section id="maladies" className="home-sec">
        <div className="home-wrap">
          <h2 className="home-title">Les maladies fréquentes</h2>
          <p className="home-lead">L’essentiel à savoir et un conseil pour chacune.</p>
          <div className="home-grid">
            {DISEASE_INFO.map(([name, what, advice]) => (
              <article key={name} className="card home-card">
                <h3>{name}</h3>
                <p>{what}</p>
                <p className="advice">{advice}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="conseils" className="home-sec alt">
        <div className="home-wrap">
          <h2 className="home-title">Conseils santé</h2>
          <p className="home-lead">Quelques repères simples pour prendre soin de vous au quotidien.</p>
          <div className="home-grid three">
            {TIPS.map(({ icon: I, title, text }) => (
              <article key={title} className="card home-card">
                <span className="home-ico"><I size={22} /></span>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>

          <h3 className="home-sub">Comprendre vos analyses : repères indicatifs</h3>
          <dl className="card home-ref">
            {REPERES.map(([k, v]) => (
              <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
            ))}
          </dl>
          <p className="home-warn">
            Ces informations sont générales. Les valeurs de référence varient selon le laboratoire, l’âge et votre situation, et ne remplacent
            pas l’avis d’un médecin. En cas d’urgence (douleur thoracique, difficulté à respirer, malaise grave), appelez immédiatement le 190 (SAMU, Tunisie).
          </p>
        </div>
      </section>

    </>
  );
}
