import { Link } from "react-router-dom";
import "../style/home.css";

const sections = [
  { path: "/taco", title: "Taco", icon: "fa-dog", description: "Soins, rappels et suivi du poids", action: "Ouvrir le carnet" },
  { path: "/nono", title: "Nono", icon: "fa-baby", description: "Biberons, poids et rendez-vous", action: "Ouvrir le carnet" },
];

export default function Family() {
  return <section className="card home-shell">
    <div className="home-panel-head"><div>
      <p className="eyebrow">Notre quotidien</p>
      <h1 className="title">La famille</h1>
      <p>Les carnets de Taco et Nono.</p>
    </div></div>
    <div className="family-grid">
      {sections.map(item => <Link key={item.path} to={item.path} className="home-panel family-card">
        <i className={`fa-solid ${item.icon}`} aria-hidden="true" />
        <div><h2>{item.title}</h2><p>{item.description}</p></div>
        <span>{item.action} <i aria-hidden="true" className="fa-solid fa-arrow-right" /></span>
      </Link>)}
    </div>
  </section>;
}
