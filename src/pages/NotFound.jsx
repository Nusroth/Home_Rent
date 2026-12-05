import { Link } from 'react-router-dom';
import Logo from '../components/Logo';

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-5 text-center">
      <Logo />
      <p className="num font-display text-[72px] leading-none font-bold text-ink">404</p>
      <p className="text-muted">This page doesn't exist. It may have been moved.</p>
      <Link to="/" className="font-medium text-jade hover:underline">Go to your dashboard</Link>
    </div>
  );
}
