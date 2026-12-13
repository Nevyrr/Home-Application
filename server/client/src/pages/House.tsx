import { isUserAdmin } from "../utils/permissions.ts";
import { Link } from "react-router-dom";
import { useApp } from "../contexts/AppContext.tsx";
import "../style/home.css";

export default function House() {
  const { user } = useApp();
  return <section className="card home-shell">
    <div className="home-panel-head"><div><p className="eyebrow">Notre foyer</p><h1 className="title">La maison</h1></div></div>
    <div className="house-access">
      {isUserAdmin(user) && <Link to="/tags">
        <i className="fa-solid fa-wifi" aria-hidden="true" />
        <strong>Puces NFC</strong>
        <span>Configurer les actions au scan</span>
      </Link>}
      {isUserAdmin(user) && <Link to="/vouchers">
        <i className="fa-solid fa-ticket" aria-hidden="true" />
        <strong>Bons d’achat</strong>
        <span>Cartes cadeaux, avoirs et dates de validité</span>
      </Link>}
      <Link to="/children">
        <i className="fa-solid fa-list-check" aria-hidden="true" />
        <strong>Corvées</strong>
        <span>Voir le planning et les rotations</span>
      </Link>
    </div>
  </section>;
}
