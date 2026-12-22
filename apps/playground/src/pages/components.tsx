import { components } from '../components/meta.js';
import { ComponentCard } from '../ui/ComponentCard.js';
import { Shell } from '../ui/Shell.js';

export default function Page() {
  return (
    <Shell page="Components">
      <div className="wide">
        <header className="page-title">
          <h1>Components</h1>
          <p>{components.length} finished pieces of interface in clear glass. Open one to try it, read its source and add it to your project.</p>
        </header>
        <ul className="cards">{components.map((component) => <ComponentCard key={component.slug} {...component} />)}</ul>
      </div>
    </Shell>
  );
}
