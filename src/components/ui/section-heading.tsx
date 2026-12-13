import type { ReactNode } from 'react';

type SectionHeadingProps = {
  eyebrow: ReactNode;
  children: ReactNode;
};

export function SectionHeading({ eyebrow, children }: SectionHeadingProps) {
  return <div><p className="kicker">{eyebrow}</p><h2>{children}</h2></div>;
}
