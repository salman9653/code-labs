import Link from 'next/link';

export function Brand({ href = '#top' }: { href?: string }) {
  return (
    <Link className="brand" href={href} aria-label="Code Labs home">
      <span className="brand-mark"><b>c<span>.</span></b></span>
      {' '}code<span>labs</span>
    </Link>
  );
}
