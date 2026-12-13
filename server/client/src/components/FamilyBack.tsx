import { Link } from "react-router-dom";
import "../style/family.css";

export default function FamilyBack() {
  return (
    <Link className="family-back" to="/family">
      <i aria-hidden="true" className="fa-solid fa-arrow-left" />
      Famille
    </Link>
  );
}
