import { goBack } from '../router';
import { BackIcon } from './icons';

export function SubpageHeader(props: { title: string; fallback: string; right?: React.ReactNode }) {
  return (
    <header className="subpage-header">
      <button type="button" className="icon-btn" aria-label="Back" onClick={() => goBack(props.fallback)}>
        <BackIcon />
      </button>
      <h1>{props.title}</h1>
      {props.right && <div style={{ marginLeft: 'auto' }}>{props.right}</div>}
    </header>
  );
}
