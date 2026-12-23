import { Wrench } from 'lucide-react';
import type { PartDamage } from '../../simulation/ratings';
import { formatReading } from '../measurements/units';

/** 解释已发生的损坏并提供修复入口；不把当前参数误当作当时的额定值。 */
export function DamageNotice({ damage, label, onRepair }: {
  /** 烧毁时的比较结果。 */ damage: PartDamage;
  /** 元件定义的损坏用语。 */ label: string;
  /** 解除故障，恢复原模型。 */ onRepair: () => void;
}) {
  return <section className="part-damage">
    <h3>{label} · 支路断开</h3>
    <p>{damage.measurementLabel} {formatReading(damage.measured, damage.unit)} 超过{damage.limitLabel} {formatReading(damage.limit, damage.unit)}。</p>
    <p>请先排除过载。修复后如果仍超额，元件会再次损坏。</p>
    <button type="button" className="part-action" onClick={onRepair}><Wrench size={16} />修复</button>
  </section>;
}
