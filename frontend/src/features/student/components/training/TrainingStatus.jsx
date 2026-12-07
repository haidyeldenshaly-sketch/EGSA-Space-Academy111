import React from 'react';
import { useI18n } from '../../../../shared/i18n/I18nContext.jsx';

export default function TrainingStatus({ status, size = 'md' }) {
  const { tx } = useI18n();
  const normalized = status || 'Confirmed';

  const config = {
    Active: {
      label: tx('Mission In Progress', 'التدريب قيد التنفيذ'),
      badgeClass: 'bg-success-subtle text-success border border-success-subtle',
      dotClass: 'bg-success',
      icon: 'fa-circle-play',
    },
    Confirmed: {
      label: tx('Scheduled / Upcoming', 'مجدول / قادم'),
      badgeClass: 'bg-primary-subtle text-primary border border-primary-subtle',
      dotClass: 'bg-primary',
      icon: 'fa-calendar-check',
    },
    Completed: {
      label: tx('Mission Completed', 'التدريب مكتمل'),
      badgeClass: 'bg-secondary-subtle text-secondary border border-secondary-subtle',
      dotClass: 'bg-secondary',
      icon: 'fa-circle-check',
    },
    Suspended: {
      label: tx('Mission Suspended', 'التدريب موقوف مؤقتاً'),
      badgeClass: 'bg-warning-subtle text-warning border border-warning-subtle',
      dotClass: 'bg-warning',
      icon: 'fa-circle-pause',
    },
    Cancelled: {
      label: tx('Cancelled', 'ملغي'),
      badgeClass: 'bg-danger-subtle text-danger border border-danger-subtle',
      dotClass: 'bg-danger',
      icon: 'fa-circle-xmark',
    },
  }[normalized] || {
    label: normalized,
    badgeClass: 'bg-light text-dark border',
    dotClass: 'bg-secondary',
    icon: 'fa-circle-info',
  };

  const isSmall = size === 'sm';

  return (
    <span
      className={`badge d-inline-flex align-items-center gap-1 fw-semibold ${config.badgeClass} ${
        isSmall ? 'px-2 py-1 small' : 'px-3 py-2'
      }`}
      style={{ letterSpacing: '0.02em' }}
    >
      <i className={`fa-solid ${config.icon} small`}></i>
      <span>{config.label}</span>
    </span>
  );
}
