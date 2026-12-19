import { useState } from 'react';

/** A code sample with a copy button. `label` names it for screen readers. */
export function Code({ children, label }: { children: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(children);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };
  return (
    <div className="code">
      <pre tabIndex={0} aria-label={label}><code>{children}</code></pre>
      <button type="button" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
      <span role="status" className="visually-hidden">{copied ? `${label} copied` : ''}</span>
    </div>
  );
}
