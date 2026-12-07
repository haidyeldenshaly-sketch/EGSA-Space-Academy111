import { useParams } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader';
import { useAuth } from '../../hooks/useAuth';
import { ROLES } from '../../constants/roles';
import { PERMISSIONS } from '../../constants/permissions';
import { ROLE_TO_DIVISION, DIVISION_LABELS } from '../../constants/divisions';
import ManualPaymentReviewsTab from '../../components/finance/ManualPaymentReviewsTab';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';
import styles from './FinancePage.module.css';

export default function FinancePage() {
  const { user } = useAuth();
  const { tx, isAr } = useI18n();
  const params = useParams();
  const activeDivision = params.division || ROLE_TO_DIVISION[user?.role] || 'all';

  const isSuperAdmin = user?.role === ROLES.SUPER_ADMIN;
  const canManageFinance = isSuperAdmin || user?.permissions?.includes(PERMISSIONS.FINANCE_MANAGE);

  const divAr = activeDivision === 'PRE_UNIVERSITY' ? 'ما قبل الجامعي' : activeDivision === 'UNIVERSITY' ? 'الجامعي' : activeDivision;
  const divisionTitle =
    activeDivision && activeDivision !== 'all'
      ? tx(
          `${DIVISION_LABELS[activeDivision] || activeDivision} Manual Payment Reviews`,
          `مراجعة المدفوعات اليدوية (${divAr})`
        )
      : tx('Manual Payment Reviews (Vodafone Cash / InstaPay)', 'مراجعة المدفوعات اليدوية (فودافون كاش / إنستاباي)');

  return (
    <div className={styles.container}>
      <PageHeader
        title={divisionTitle}
        subtitle={tx(
          'Review, audit, and approve student payment receipts transferred via Vodafone Cash and InstaPay to finalize course enrollments.',
          'مراجعة وتدقيق واعتماد إيصالات دفع الطلاب المحولة عبر فودافون كاش وإنستاباي لإتمام التسجيل في الدورات.'
        )}
      />
      <ManualPaymentReviewsTab canManageFinance={canManageFinance} />
    </div>
  );
}
