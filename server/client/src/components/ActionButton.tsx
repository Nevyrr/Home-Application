type Props = {
  action: "edit" | "delete";
  label: string;
  disabled?: boolean;
  onClick: () => void;
};

export default function ActionButton({ action, label, disabled, onClick }: Props) {
  return <button type="button" className={"item-action item-action-" + action}
    aria-label={label} title={label} disabled={disabled} onClick={onClick}>
    <i aria-hidden="true" className={"fa-solid " + (action === "edit" ? "fa-pen" : "fa-trash-can")} />
  </button>;
}
