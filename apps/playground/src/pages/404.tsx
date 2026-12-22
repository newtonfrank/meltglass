import { Shell } from '../ui/Shell.js';

export default function Page() {
  return (
    <Shell page="Not found">
      <div className="wide missing">
        <h1>There is no page here</h1>
        <p>The address may have changed or been mistyped. Search for what you need with the button at the top, or start from one of these.</p>
        <div className="hero-actions">
          <a className="button" href="/docs/">Docs</a>
          <a className="button button-quiet" href="/components/">Components</a>
          <a className="button button-quiet" href="/">Home</a>
        </div>
      </div>
    </Shell>
  );
}
