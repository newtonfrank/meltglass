import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

const TOKENS = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|('(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`)|\b(import|from|export|const|let|return|function|await|async|new|if|else|for|of|type|interface|as|default)\b|((?<![\w)])<\/?[A-Za-z][\w.]*>?|\/>)/g;
const KINDS = ['comment', 'string', 'keyword', 'tag'] as const;

/** Just enough colour to make a short TypeScript sample easy to scan. */
function highlight(code: string) {
  const parts: (string | React.JSX.Element)[] = [];
  let last = 0;
  for (const match of code.matchAll(TOKENS)) {
    const kind = KINDS[match.slice(1).findIndex((group) => group !== undefined)];
    parts.push(code.slice(last, match.index), <span key={match.index} className={`t-${kind}`}>{match[0]}</span>);
    last = match.index + match[0].length;
  }
  return [...parts, code.slice(last)];
}

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [result, setResult] = useState<'' | 'Copied' | 'Could not copy. Select the text instead.'>('');
  const copied = result === 'Copied';
  const copy = async () => {
    // Browsers refuse the clipboard on insecure addresses or when permission is denied.
    try {
      await navigator.clipboard.writeText(text);
      setResult('Copied');
    } catch {
      setResult('Could not copy. Select the text instead.');
    }
    setTimeout(() => setResult(''), copied ? 1600 : 3200);
  };
  return (
    <>
      <button type="button" className="icon-button copy" aria-label={`Copy ${label.toLowerCase()}`} onClick={copy}>
        {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
      </button>
      <span role="status" className={result && !copied ? 'copy-failed' : 'visually-hidden'}>{result}</span>
    </>
  );
}

/** A code sample with a copy button. `label` names it for screen readers. */
export function Code({ children, label, plain, title }: { children: string; label: string; plain?: boolean; title?: boolean }) {
  return (
    <div className="code">
      {title && <p className="code-title">{label}</p>}
      <pre tabIndex={0} role="region" aria-label={label}><code>{plain ? children : highlight(children)}</code></pre>
      <CopyButton text={children} label={label} />
    </div>
  );
}

/** One shell command in a single line. */
export function Command({ children }: { children: string }) {
  return (
    <div className="command">
      <code>{children}</code>
      <CopyButton text={children} label="Install command" />
    </div>
  );
}
