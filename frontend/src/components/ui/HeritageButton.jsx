import React from 'react';
import { Link } from 'react-router-dom';
import './ui.css';

const HeritageButton = ({
  children,
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  to,
  href,
  target,
  rel,
  type = 'button',
  disabled = false,
  className = '',
  ...rest
}) => {
  const classes = [
    'h-btn',
    `h-btn--${variant}`,
    `h-btn--${size}`,
    fullWidth ? 'h-btn--full' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  if (to) {
    return (
      <Link to={to} className={classes} aria-disabled={disabled} {...rest}>
        {children}
      </Link>
    );
  }

  if (href) {
    return (
      <a
        href={href}
        target={target}
        rel={target === '_blank' ? rel || 'noopener noreferrer' : rel}
        className={classes}
        aria-disabled={disabled}
        {...rest}
      >
        {children}
      </a>
    );
  }

  return (
    <button type={type} disabled={disabled} className={classes} {...rest}>
      {children}
    </button>
  );
};

export default HeritageButton;
