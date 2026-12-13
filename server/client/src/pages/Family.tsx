import { Link } from "react-router-dom";
import "../style/home.css";

export default function Family() {
  return <section className="card home-shell">
    <div className="home-panel-head"><div><p className="eyebrow">Notre quotidien</p><h1 className="title">La famille</h1><p>Les soins, les rendez-vous et les petits repères de chacun.</p></div></div>
    <div className="home-grid family-grid">
      <Link to="/taco" className="home-panel family-card"><i className="fa-solid fa-dog" aria-hidden="true" /><h2>Coco</h2><p>Soins, rappels et suivi du poids</p><span>Ouvrir le carnet →</span></Link>
      <Link to="/nono" className="home-panel family-card"><i className="fa-solid fa-baby" aria-hidden="true" /><h2>Nono</h2><p>Biberons, poids et rendez-vous</p><span>Ouvrir le carnet →</span></Link>
    </div>
  </section>;
}
