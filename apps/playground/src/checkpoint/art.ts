/** Original poster artwork: strong edges and type, so bending is easy to see. */
export function poster(width: number, height: number, dark: boolean): string {
  const canvas = document.createElement('canvas');
  const scale = 2;
  canvas.width = width * scale;
  canvas.height = height * scale;
  const g = canvas.getContext('2d');
  if (!g) return '';
  g.scale(scale, scale);
  const palette = dark
    ? { paper: '#15131f', ink: '#fbf1de', bands: ['#f2542d', '#f5a623', '#0e9594', '#3c3f9f', '#d0306b'] }
    : { paper: '#f6efdf', ink: '#1c1830', bands: ['#f2704d', '#f8c04e', '#54b9b0', '#7c82d6', '#e8779f'] };
  g.fillStyle = palette.paper;
  g.fillRect(0, 0, width, height);
  const reach = Math.hypot(width, height);
  palette.bands.forEach((color, i) => {
    g.strokeStyle = color;
    g.lineWidth = reach * 0.045;
    g.beginPath();
    g.arc(width * 0.78, height * 1.08, reach * (0.24 + i * 0.075), 0, Math.PI * 2);
    g.stroke();
  });
  g.fillStyle = palette.ink;
  g.font = `700 ${height * 0.2}px Georgia, serif`;
  ['Light takes', 'the long way', 'through glass'].forEach((line, i) => g.fillText(line, width * 0.05, height * (0.27 + i * 0.27)));
  g.globalAlpha = 0.5;
  for (let x = 0; x < width; x += 24) for (let y = 0; y < height; y += 24) g.fillRect(x, y, 1.5, 1.5);
  return canvas.toDataURL('image/png');
}
