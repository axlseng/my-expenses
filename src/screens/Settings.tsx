import { ChevronRight, CardIcon, DatabaseIcon, RepeatIcon, StarIcon, TagIcon } from '../components/icons';
import { navigate } from '../router';

const ITEMS = [
  { to: '/settings/categories', title: 'Manage Categories', desc: 'Add, edit and reorder categories', Icon: TagIcon },
  { to: '/settings/payment-methods', title: 'Manage Payment Methods', desc: 'Add, edit and reorder methods', Icon: CardIcon },
  { to: '/settings/recurring', title: 'Manage Recurring Expenses', desc: 'Manage automatically logged expenses', Icon: RepeatIcon },
  { to: '/settings/favourites', title: 'Manage Favourite Expenses', desc: 'Create, edit and reorder favourites', Icon: StarIcon },
] as const;

export function Settings() {
  return (
    <main className="page">
      <h1 className="page-title" style={{ marginBottom: 18 }}>
        Settings
      </h1>
      <div className="group">
        {ITEMS.map(({ to, title, desc, Icon }) => (
          <button key={to} type="button" className="group-item" onClick={() => navigate(to)}>
            <span className="ico">
              <Icon />
            </span>
            <span>
              <div className="t">{title}</div>
              <div className="d">{desc}</div>
            </span>
            <ChevronRight className="chev" />
          </button>
        ))}
      </div>
      <div className="group">
        <button type="button" className="group-item" onClick={() => navigate('/settings/data')}>
          <span className="ico">
            <DatabaseIcon />
          </span>
          <span>
            <div className="t">Data &amp; Backup</div>
            <div className="d">Export, back up and restore your data</div>
          </span>
          <ChevronRight className="chev" />
        </button>
      </div>
    </main>
  );
}
