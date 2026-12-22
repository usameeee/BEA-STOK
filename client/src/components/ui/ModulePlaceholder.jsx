import { useTranslation } from 'react-i18next';

import { PageHeader } from './PageHeader.jsx';
import { EmptyState } from './EmptyState.jsx';

export function ModulePlaceholder({ pageKey, icon }) {
  const { t } = useTranslation();
  const base = `pages.${pageKey}`;

  return (
    <>
      <PageHeader meta={t(`${base}.meta`)} title={t(`${base}.title`)} subtitle={t(`${base}.subtitle`)} />
      <EmptyState icon={icon} title={t('common.placeholderTitle')} description={t(`${base}.empty`)} />
    </>
  );
}
