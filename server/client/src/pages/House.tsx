import { Link } from "react-router-dom";
import { useApp } from "../contexts/AppContext.tsx";
import "../style/home.css";

export default function House() {
  const { reminderPosts } = useApp();
  const routines = reminderPosts.filter((post) => post.recurrence && post.recurrence !== "none" && post.status !== "done");
  return <section className="card home-shell">
    <div className="home-panel-head"><div><p className="eyebrow">Notre foyer</p><h1 className="title">La maison</h1><p>Les routines d’aujourd’hui, les objets connectés de demain.</p></div></div>
    <div className="home-grid">
      <section className="home-panel"><div className="home-panel-head"><div><p className="eyebrow">Entretien</p><h2>Les routines</h2></div><Link to="/reminders" className="home-panel-link">Gérer les tâches</Link></div>
        {routines.length ? <ul className="home-list">{routines.map((post) => <li key={post._id} className="home-list-item"><i className="fa-solid fa-repeat" aria-hidden="true" /><div className="home-item-copy"><strong>{post.title}</strong><span>{post.dueDate ? new Date(post.dueDate).toLocaleDateString("fr-FR") : "Sans échéance"}</span></div></li>)}</ul>
          : <div className="home-empty"><i className="fa-solid fa-list-check" aria-hidden="true" /><p>Ajoute une tâche récurrente pour le ménage, les poubelles ou les filtres.</p></div>}
      </section>
      <section className="home-panel"><div className="home-panel-head"><div><p className="eyebrow">Objets connectés</p><h2>Home Assistant</h2></div><span className="home-date-pill">Non connecté</span></div>
        <p>La connexion à la maison n’est pas encore configurée. Aucun appareil n’est piloté depuis l’application pour le moment.</p>
        <div className="house-capabilities"><span><i className="fa-solid fa-temperature-half" aria-hidden="true" /> Température</span><span><i className="fa-solid fa-lightbulb" aria-hidden="true" /> Éclairage</span><span><i className="fa-solid fa-door-open" aria-hidden="true" /> Ouvertures</span></div>
        <p className="muted-copy">La prochaine étape sera de relier ta passerelle Home Assistant pour afficher les vrais états et tes scènes favorites.</p>
      </section>
    </div>
  </section>;
}
