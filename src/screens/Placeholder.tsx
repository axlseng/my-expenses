import { SubpageHeader } from '../components/SubpageHeader';

/** Temporary screen for parts scheduled in later phases. */
export function Placeholder(props: { title: string; fallback: string; phase: number }) {
  return (
    <main className="page">
      <SubpageHeader title={props.title} fallback={props.fallback} />
      <p className="placeholder-note">This screen is built in Phase {props.phase}.</p>
    </main>
  );
}
