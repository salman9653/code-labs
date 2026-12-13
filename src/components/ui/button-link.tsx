import type { AnchorHTMLAttributes } from 'react';

type ButtonLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  variant?: 'primary' | 'dark';
};

/** A link styled as a button; use a button element for actions. */
export function ButtonLink({ variant = 'primary', className = '', ...props }: ButtonLinkProps) {
  return <a className={`button ${variant} ${className}`.trim()} {...props} />;
}
