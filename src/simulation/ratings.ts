import type { PartInstance, SimulationMode } from '../circuit/document';
import type { NumberParameter } from '../parts/definition';
import type { PartPort, PortReading } from '../parts/ports';
import type { PartReading } from './view';

const measurements = {
  voltage: { dc: ['voltage', '端电压'], transient: ['voltageRms', '电压有效值'] },
  current: { dc: ['current', '支路电流'], transient: ['currentRms', '电流有效值'] },
  power: { dc: ['power', '有功功率'], transient: ['meanPower', '平均有功功率'] },
} as const;

/** 烧毁时存下实际读数，修改参数以后也能解释当时为何损坏。 */
export interface PartDamage {
  /** 触发过载的读数名称。 */
  measurementLabel: string;
  /** 触发时读数的绝对值。 */
  measured: number;
  /** 被超过的额定参数名称。 */
  limitLabel: string;
  /** 触发时的额定参数值。 */
  limit: number;
  /** 测量值和上限共用的单位。 */
  unit: string;
}

/** 同一次实验的损坏实例，键为电路中的元件编号。 */
export type DamageMap = ReadonlyMap<string, PartDamage>;

/** 从元件声明预先解析阈值；求解后的每个窗口只比较数值。 */
interface RatingCheck extends Omit<PartDamage, 'measured'> {
  /** 所属元件编号。 */
  partId: string;
  /** 已由求解结果计算的读数。 */
  measurement: 'voltage' | 'current' | 'power' | 'voltageRms' | 'currentRms' | 'meanPower';
  /** 多孔仪器只比较对应分流支路。 */ portId?: string;
}

/** 给已参与求解的元件提取额定规则，并核对配置是否可用。 */
export function compileRatings(part: PartInstance, parameters: readonly NumberParameter[], mode: SimulationMode, ports: readonly PartPort[] = []): RatingCheck[] {
  const checks: RatingCheck[] = [];
  for (const port of ports) {
    if (!port.currentLimit) continue;
    const [measurement, measurementLabel] = measurements.current[mode];
    checks.push({ partId: part.id, portId: port.id, measurement, measurementLabel,
      limitLabel: port.label + ' 插孔限流', limit: port.currentLimit, unit: 'A' });
  }
  for (const field of parameters) {
    if (!field.rating) continue;
    const limit = part.parameters[field.id];
    if (limit === undefined || !Number.isFinite(limit) || limit <= 0) {
      throw new Error(`${part.id} 的${field.label}必须是有限的正数`);
    }
    const [measurement, measurementLabel] = measurements[field.rating][mode];
    checks.push({ partId: part.id, measurement, measurementLabel, limitLabel: field.label, limit, unit: field.unit });
  }
  return checks;
}

/** 直流取工作点，时域取播放完成的窗口。任一上限被超过就记录一次烧毁。 */
export function findOverloads(checks: readonly RatingCheck[], parts: Record<string, PartReading>): DamageMap {
  const damage = new Map<string, PartDamage>();
  for (const { partId, portId, measurement, measurementLabel, limitLabel, limit, unit } of checks) {
    if (damage.has(partId)) continue;
    const branch: PortReading | undefined = portId ? parts[partId]?.ports?.[portId] : parts[partId];
    const reading = branch?.[measurement];
    if (reading === undefined || !Number.isFinite(reading)) continue;
    const measured = Math.abs(reading);
    // 留出浮点舍入的余量，等于额定值时不触发。
    if (measured > limit * (1 + 1e-9)) damage.set(partId, { measurementLabel, measured, limitLabel, limit, unit });
  }
  return damage;
}
