const scales = [
  { k: 1e9, prefix: 'G' }, { k: 1e6, prefix: 'M' }, { k: 1e3, prefix: 'k' },
  { k: 1, prefix: '' }, { k: 1e-3, prefix: 'm' }, { k: 1e-6, prefix: 'µ' },
  { k: 1e-9, prefix: 'n' }, { k: 1e-12, prefix: 'p' },
];
const scalable = new Set(['V', 'A', 'W', 'Ω', 'F', 'H', 'Hz', 's']);

/** 下拉与读数共用 SI 前缀；固定单位只提供自身。 */
export function engineeringUnitOptions(unit: string) {
  if (!scalable.has(unit)) return [{ factor: 1, unit }];
  return scales.map(({ k, prefix }) => ({ factor: k, unit: prefix + unit }));
}

/** 选择便于阅读的工程单位；文档、校验和求解一直使用基本单位。 */
export function engineeringUnit(value: number, unit: string) {
  const magnitude = Math.abs(value);
  if (!scalable.has(unit) || magnitude === 0 || magnitude < 1e-12 || magnitude >= 1e12) {
    return { factor: 1, unit };
  }
  const scale = scales.find(({ k }) => magnitude >= k)!;
  return { factor: scale.k, unit: scale.prefix + unit };
}

/** 分开提供四位有效数字和工程单位，便于仪表分别排版；超量程没有单位。 */
export function formatReadingParts(value: number, unit: string) {
  if (value === Infinity) return { text: 'OL', unit: '' };
  const display = engineeringUnit(value, unit);
  return { text: String(Number((value / display.factor).toPrecision(4))), unit: display.unit };
}

/** 画布、属性栏和示波器共用同一份读数格式。 */
export function formatReading(value: number, unit: string): string {
  const reading = formatReadingParts(value, unit);
  return `${reading.text} ${reading.unit}`.trim();
}
