export function PageHeader({ meta, title, subtitle, actions }) {
  return (
    <header className="page-header">
      <div className="page-header__text">
        {meta ? <div className="page-header__meta">{meta}</div> : null}
        <h1 className="page-header__title">{title}</h1>
        {subtitle ? <p className="page-header__subtitle">{subtitle}</p> : null}
      </div>
      {actions ? <div className="page-header__actions">{actions}</div> : null}
    </header>
  );
}
