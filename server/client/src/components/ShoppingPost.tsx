import { priorityLabels } from "../../../shared/priority.ts";
import { useAuth } from "../hooks/index.ts";
import { ShoppingPost as ShoppingPostType } from "../types/index.ts";
import { canUserWrite, isUserAdmin } from "../utils/permissions.ts";

interface ShoppingPostProps {
  post: ShoppingPostType;
  busy: boolean;
  onUpdate: (post: ShoppingPostType) => void;
  onDelete: (id: string) => void;
  onToggleChecked: (post: ShoppingPostType) => void;
}

const ShoppingPost = ({ post, busy, onUpdate, onDelete, onToggleChecked }: ShoppingPostProps) => {
  const { user } = useAuth();
  const normalizedUnit = post.unit === "u" ? "" : post.unit ?? "";
  const quantityLabel = `${post.count} ${normalizedUnit}`.trim();
  const canToggle = canUserWrite(user);
  const canManagePost = canToggle && (user.id === post.user || isUserAdmin(user));
  return (
    <li data-level={post.priorityColor} className={post.checked ? "grocery checked" : "grocery"}>
      <button className="grocery-check" disabled={!canToggle || busy} aria-pressed={!!post.checked}
        aria-label={(post.checked ? "Décocher " : "Cocher ") + post.title} onClick={() => onToggleChecked(post)}>
        <i className={post.checked ? "fa-solid fa-circle-check" : "fa-regular fa-circle"} aria-hidden />
      </button>
      <button className="grocery-name" disabled={!canManagePost || busy} onClick={() => onUpdate(post)}
        aria-label={"Modifier " + post.title}>
        <span>{post.title}</span>
        {!post.checked && post.priorityColor > 0 && <small>{priorityLabels[post.priorityColor]}</small>}
        <b>{quantityLabel}</b>
      </button>
      {canManagePost && <button className="grocery-delete" disabled={busy} onClick={() => onDelete(post._id)}
        aria-label={"Supprimer " + post.title}><i className="fa-solid fa-trash-can" aria-hidden /></button>}
    </li>
  );
};

export default ShoppingPost;
