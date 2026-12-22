import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CircleSlash } from 'lucide-react';

import { PageHeader } from '../components/ui/PageHeader.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';

export default function NotFound() {
  const { t } = useTranslation();

  return (
    <>
      <PageHeader meta="404" title={t('common.notFoundTitle')} />
      <EmptyState
        icon={CircleSlash}
        description={t('common.notFoundDesc')}
        action={
          <Link to="/dashboard" className="btn btn--primary">
            {t('common.backHome')}
          </Link>
        }
      />
    </>
  );
}
