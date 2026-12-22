import { useRef } from 'react';
import type { ComponentMeta } from '../components/meta.js';
import { useSway } from './sway.js';

export function ComponentCard({ slug, name, summary }: ComponentMeta) {
  const picture = useRef<HTMLImageElement>(null);
  const { handlers } = useSway((x, y) => { if (picture.current) picture.current.style.translate = `${x * -2}% ${y * -2}%`; });
  return (
    <li className="card" {...handlers}>
      <a href={`/components/${slug}/`}>
        <span className="card-picture"><img ref={picture} src={`/previews/${slug}.webp`} alt="" width={1200} height={750} loading="lazy" /></span>
        <strong>{name}</strong>
      </a>
      <p>{summary}</p>
    </li>
  );
}
