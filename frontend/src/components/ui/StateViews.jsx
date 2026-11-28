import React from 'react';
import { AlertCircle, Inbox, RefreshCw } from 'lucide-react';
import HeritageButton from './HeritageButton';
import './ui.css';

export const LoadingState = ({ count = 4, label = 'Loading...' }) => (
  <div role="status" aria-live="polite" aria-label={label}>
    <div className="skeleton-grid">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="skeleton-card">
          <div className="skeleton-card__img skeleton-shimmer" />
          <div className="skeleton-card__line skeleton-shimmer" />
          <div className="skeleton-card__line skeleton-card__line--short skeleton-shimmer" />
        </div>
      ))}
    </div>
  </div>
);

export const EmptyState = ({
  icon: Icon = Inbox,
  title = 'Nothing here yet',
  description,
  actionLabel,
  onAction,
  actionTo,
}) => (
  <div className="state-panel">
    <div className="state-panel__icon" aria-hidden="true">
      <Icon size={24} />
    </div>
    <h3 className="state-panel__title">{title}</h3>
    {description && <p className="state-panel__desc">{description}</p>}
    {actionLabel && (onAction || actionTo) && (
      <HeritageButton variant="primary" size="sm" onClick={onAction} to={actionTo}>
        {actionLabel}
      </HeritageButton>
    )}
  </div>
);

export const ErrorState = ({
  title = 'Unable to load content',
  description = 'Please check your connection and try again.',
  onRetry,
}) => (
  <div className="state-panel state-panel--error" role="alert">
    <div className="state-panel__icon" aria-hidden="true">
      <AlertCircle size={24} />
    </div>
    <h3 className="state-panel__title">{title}</h3>
    <p className="state-panel__desc">{description}</p>
    {onRetry && (
      <HeritageButton variant="secondary" size="sm" onClick={onRetry}>
        <RefreshCw size={15} /> Try Again
      </HeritageButton>
    )}
  </div>
);
