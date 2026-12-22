import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

// A paper-only document: hidden on screen and revealed by the print
// stylesheet (@media print), so the browser prints a clean receipt (§17).
// Portaled to <body> to escape the animated page container.
export function Receipt({ kind, number, meta = [], columns = [], rows = [], note, total }) {
  const { t } = useTranslation();

  return createPortal(
    <div className="receipt-print" aria-hidden="true">
      <header className="receipt__brand">
        <span className="receipt__wordmark">BEA-STOK</span>
        <span className="receipt__eyebrow">{t('app.railEyebrow')}</span>
      </header>

      <div className="receipt__head">
        <h1 className="receipt__title">{kind}</h1>
        {number ? <span className="receipt__number mono">{number}</span> : null}
      </div>

      <dl className="receipt__meta">
        {meta.map((entry) => (
          <div className="receipt__meta-row" key={entry.label}>
            <dt>{entry.label}</dt>
            <dd>{entry.value}</dd>
          </div>
        ))}
      </dl>

      <table className="receipt__table">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key} className={column.align ? `is-${column.align}` : undefined}>
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={row.id ?? index}>
              {columns.map((column) => (
                <td key={column.key} className={column.align ? `is-${column.align}` : undefined}>
                  {column.render ? column.render(row) : row[column.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      {total ? (
        <div className="receipt__total">
          <span>{total.label}</span>
          <span className="mono">{total.value}</span>
        </div>
      ) : null}

      {note ? <p className="receipt__note">{note}</p> : null}

      <div className="receipt__sign">
        <span>{t('receipt.signature')}</span>
      </div>
    </div>,
    document.body,
  );
}
