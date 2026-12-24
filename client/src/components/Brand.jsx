import { Link } from 'react-router-dom';

export default function Brand({ to = '/', tone = 'dark', compact = false }) {
  return (
    <Link
      to={to}
      className={`brand brand--${tone}${compact ? ' brand--compact' : ''}`}
      aria-label="Sweety home"
    >
      <svg className="brand-mark" viewBox="0 0 48 48" aria-hidden="true">
        <rect width="48" height="48" rx="16" fill="currentColor" />
        <path
          d="M24 9c6.5 7.7 11 13 11 19.5a11 11 0 1 1-22 0C13 22 17.5 16.7 24 9Z"
          fill="#fff7ec"
        />
        <path
          d="M24 30.5c-3.6 0-6.3-2.2-6.3-5.3 3.5 0 6.3 2 6.3 5.3Zm0 0c3.6 0 6.3-2.2 6.3-5.3-3.5 0-6.3 2-6.3 5.3Z"
          fill="#e87451"
        />
      </svg>
      <span className="brand-word">Sweety</span>
    </Link>
  );
}
