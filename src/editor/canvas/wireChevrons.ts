/** 在真实 SVG 弧长上移动每个箭头；沿局部切线定向，因此转弯和经过线桥时仍贴着导线。 */
export function movingChevrons(
  guide: SVGPathElement, length: number, margin: number, pitch: number, count: number, phase: number, sign: number,
): string {
  const commands: string[] = [];
  const size = Math.min(3.4, length / 4);
  const probe = Math.min(0.6, margin / 2);
  for (let i = 0; i < count; i++) {
    const at = margin + (i + phase) * pitch;
    const center = guide.getPointAtLength(at);
    const ahead = guide.getPointAtLength(at + probe);
    const dx = ahead.x - center.x, dy = ahead.y - center.y;
    const distance = Math.hypot(dx, dy);
    if (!distance) continue;
    const ux = sign * dx / distance, uy = sign * dy / distance;
    const tailX = center.x - size * ux, tailY = center.y - size * uy;
    const wing = size * 1.15;
    commands.push(`M ${tailX - wing * uy} ${tailY + wing * ux} L ${center.x + size * ux} ${center.y + size * uy} L ${tailX + wing * uy} ${tailY - wing * ux}`);
  }
  return commands.join(' ');
}
