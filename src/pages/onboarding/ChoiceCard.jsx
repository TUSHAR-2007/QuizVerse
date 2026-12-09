export default function ChoiceCard({ card, selected, onClick }) {
  const [value, icon, title, description] = card;
  return (
    <button
      type="button"
      data-value={value}
      className={"option-card" + (selected ? " selected" : "")}
      aria-pressed={selected}
      onClick={onClick}
    >
      <span className="option-card-icon">{icon}</span>
      <span className="option-card-title">{title}</span>
      <span className="option-card-desc">{description}</span>
    </button>
  );
}
