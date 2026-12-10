import { Link, useLocation } from '../router';
import { GearIcon, HomeIcon, PieIcon, PlusCircleIcon } from './icons';

const ITEMS = [
  { to: '/', label: 'Home', Icon: HomeIcon, match: (p: string) => p === '/' },
  { to: '/expenses', label: 'Expenses', Icon: PieIcon, match: (p: string) => p.startsWith('/expenses') || p.startsWith('/transactions') },
  { to: '/log', label: 'Log', Icon: PlusCircleIcon, match: (p: string) => p.startsWith('/log') },
  { to: '/settings', label: 'Settings', Icon: GearIcon, match: (p: string) => p.startsWith('/settings') },
] as const;

export function BottomNav() {
  const { path } = useLocation();
  return (
    <nav className="bottom-nav" aria-label="Main">
      <ul>
        {ITEMS.map(({ to, label, Icon, match }) => {
          const active = match(path);
          return (
            <li key={to}>
              <Link
                to={to}
                transition="fade"
                aria-current={active ? 'page' : undefined}
              >
                <Icon />
                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
