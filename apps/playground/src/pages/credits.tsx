import { wallPhotos } from '../photos.js';
import { Shell } from '../ui/Shell.js';
import { Table } from '../ui/Table.js';

const link = (href: string, text: string) => <a href={href}>{text}</a>;

export default function Page() {
  return (
    <Shell page="Credits">
      <div className="wide">
        <header className="page-title">
          <h1>Credits</h1>
          <p>The photographs were given to the public domain by their authors under CC0, through Wikimedia Commons. Credit is not required. We give it anyway.</p>
        </header>
        <ul className="photo-credits">
          {wallPhotos.map(({ id, title, by, source, small, colour }) => (
            <li key={id}>
              <a href={source}><img src={small} alt="" width={280} height={210} loading="lazy" style={{ backgroundColor: colour }} /><strong>{title}</strong></a>
              <span>{by}</span>
            </li>
          ))}
        </ul>
        <section className="section reading" aria-labelledby="licences">
          <h2 id="licences">Video, fonts and code</h2>
          <Table label="Other credits" head={['What', 'Who', 'Licence']} rows={[
            [link('https://commons.wikimedia.org/wiki/File:Como_Falls_in_Hokah,_Minnesota.webm', 'Como Falls in Hokah, Minnesota'), 'Wikideas1', 'CC0 1.0'],
            [link('https://github.com/schibsted/schibsted-grotesk', 'Schibsted Grotesk'), 'Schibsted', 'SIL Open Font License 1.1'],
            [link('https://github.com/vercel/geist-font', 'Geist Mono'), 'Vercel', 'SIL Open Font License 1.1'],
            [link('https://lucide.dev', 'Lucide icons'), 'Lucide contributors', 'ISC'],
            [link('https://motion.dev', 'Motion'), 'Motion', 'MIT'],
            [link('https://threejs.org', 'three.js'), 'three.js authors', 'MIT'],
            [link('https://react.dev', 'React'), 'Meta and contributors', 'MIT'],
          ]} />
          <p>meltglass was written from published optics and distance-field maths. It contains no code or assets from Apple or from other glass libraries.</p>
        </section>
      </div>
    </Shell>
  );
}
