export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="empty">
      {Icon ? (
        <span className="empty__icon">
          <Icon size={22} strokeWidth={1.5} aria-hidden="true" />
        </span>
      ) : null}
      {title ? <h2 className="empty__title">{title}</h2> : null}
      {description ? <p className="empty__desc">{description}</p> : null}
      {action ? <div className="empty__action">{action}</div> : null}
    </div>
  );
}
