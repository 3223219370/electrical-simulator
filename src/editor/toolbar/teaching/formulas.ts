/** 一项教学内容，公式、符号与适用条件集中维护。 */
export interface FormulaLesson {
  /** 常用定律或物理量名称，也是组内唯一标识。 */
  title: string;
  /** 分行展示的等式，使用可直接阅读的数学符号。 */
  expressions: readonly string[];
  /** 公式中各符号的含义与国际单位。 */
  symbols: string;
  /** 用白话说明公式表达的关系。 */
  explanation: string;
  /** 使用公式前需要满足的条件或符号约定。 */
  condition: string;
}

/** 按学习主题组织公式，分组仅用于展示，不参与仿真计算。 */
export interface FormulaGroup {
  /** 学习主题名称，也是分组唯一标识。 */
  title: string;
  /** 该主题包含的常用公式。 */
  lessons: readonly FormulaLesson[];
}

/** 教学速查内容；数值统一使用国际单位，区别直流、瞬时值和交流有效值。 */
export const formulaGroups: readonly FormulaGroup[] = [
  {
    title: '基础定律',
    lessons: [
      {
        title: '欧姆定律',
        expressions: ['U = IR', 'I = U/R，R = U/I'],
        symbols: 'U：电压（V）；I：电流（A）；R：电阻（Ω）。',
        explanation: '电阻不变时，电压越高，电流越大。例如 6 V 电源接 100 Ω 电阻，电流为 0.06 A。',
        condition: '适用于温度等条件不变的欧姆电阻；R = U/I 要求 I ≠ 0。二极管等非线性元件不能直接按固定电阻计算。',
      },
      {
        title: '电流与电荷',
        expressions: ['I = Δq/Δt'],
        symbols: 'I：平均电流（A）；Δq：通过截面的电荷量（C）；Δt：时间间隔（s）。',
        explanation: '电流表示电荷通过截面的快慢。每秒通过 1 C 电荷，对应 1 A 电流。',
        condition: '该式计算一段时间内的平均电流；瞬时电流为 i = dq/dt。约定电流方向为正电荷移动方向，与金属中电子移动方向相反。',
      },
      {
        title: '基尔霍夫电流定律',
        expressions: ['ΣI流入 = ΣI流出'],
        symbols: 'I：支路电流（A）；Σ：把各支路的电流相加。',
        explanation: '同一节点流入的电流总和等于流出的电流总和。例如流入 0.3 A，分成两路，其中一路 0.1 A，另一路就是 0.2 A。',
        condition: '适用于集中参数电路中的理想节点；先约定各支路方向，计算结果为负表示实际方向相反。',
      },
      {
        title: '基尔霍夫电压定律',
        expressions: ['ΣU = 0'],
        symbols: 'U：沿回路方向带正负号的电压变化（V）；Σ：求和。',
        explanation: '沿闭合回路走一圈，电压升高与降低相互抵消。例如电源升高 6 V，两只串联电阻的电压降之和就是 6 V。',
        condition: '适用于集中参数电路；统一绕行方向，并计入电源及感应电动势。',
      },
    ],
  },
  {
    title: '串并联电路',
    lessons: [
      {
        title: '电阻串联',
        expressions: ['R总 = R₁ + R₂ + …', 'I = I₁ = I₂ = …', 'U = U₁ + U₂ + …'],
        symbols: 'R总：等效电阻（Ω）；R₁、R₂：各电阻（Ω）；U：总电压（V）；I：电流（A）；下标表示各元件。',
        explanation: '串联只有一条电流通路，各电阻电流相同，总电压由各电阻分担；电阻越大，分到的电压越高。',
        condition: '适用于依次连接、连接处没有其他分支的串联电阻。',
      },
      {
        title: '电阻并联',
        expressions: ['1/R总 = 1/R₁ + 1/R₂ + …', 'U = U₁ = U₂ = …', 'I = I₁ + I₂ + …'],
        symbols: 'R总：等效电阻（Ω）；R₁、R₂：各支路电阻（Ω）；U：电压（V）；I：总电流（A）；下标表示各支路。',
        explanation: '并联各支路电压相同，总电流分配到各支路；电阻越小，支路电流越大。两只电阻时 R总 = R₁R₂/(R₁ + R₂)。',
        condition: '适用于两端接在相同两个节点、阻值大于零的并联电阻。',
      },
    ],
  },
  {
    title: '功率与电能',
    lessons: [
      {
        title: '电功率',
        expressions: ['P = UI', 'P = I²R = U²/R'],
        symbols: 'P：功率（W，瓦）；U：电压（V）；I：电流（A）；R：电阻（Ω）。',
        explanation: '功率表示每秒消耗或转换的电能。例如 6 V 电压、0.1 A 电流，对应 0.6 W 功率。',
        condition: 'P = UI 在这里用于直流；后两个等式用于纯电阻。交流瞬时功率为 p = ui，平均功率要考虑相位差。',
      },
      {
        title: '电功与电能',
        expressions: ['W = Pt = UIt', '1 kWh = 3.6 × 10⁶ J'],
        symbols: 'W：电能（J，焦耳，与功率单位 W 区分）；P：功率（W）；t：时间（s）；U：电压（V）；I：电流（A）。',
        explanation: '用电时间越长、功率越大，消耗的电能越多。“一度电”就是 1 kWh，即 1 kW 功率持续使用 1 小时。',
        condition: 'W = Pt 要求功率恒定；W = UIt 用于电压、电流恒定的直流过程。功率变化时需要对功率随时间积分。',
      },
      {
        title: '焦耳定律',
        expressions: ['Q = I²Rt'],
        symbols: 'Q：产生的热量（J）；I：电流（A）；R：电阻（Ω）；t：时间（s）。',
        explanation: '电流通过电阻会发热。电流增为两倍，在电阻和时间不变时，产生的热量增为四倍。',
        condition: '该式要求电流、电阻恒定；纯电阻把消耗的电能全部转成热量，电动机等器件还会把电能转成其他形式。',
      },
    ],
  },
  {
    title: '储能与交流',
    lessons: [
      {
        title: '电容的电荷与储能',
        expressions: ['q = CU', 'E = ½CU²'],
        symbols: 'q：电荷量（C）；C：电容量（F）；U：两端电压（V）；E：储存的电场能（J）。',
        explanation: '电容把能量储存在电场中。电容量越大，同样电压下储存的电荷越多；电压翻倍时，储能变为四倍。',
        condition: '适用于电容量恒定的理想电容。电容电压不能突变；直流稳态下理想电容相当于开路。',
      },
      {
        title: '电感的电压与储能',
        expressions: ['u = L·di/dt', 'E = ½Li²'],
        symbols: 'u：瞬时电压（V）；i：瞬时电流（A）；L：电感量（H）；di/dt：电流变化率（A/s）；E：磁场能（J）。',
        explanation: '电感把能量储存在磁场中，并阻碍电流变化。电流变化越快，电感两端电压越大。',
        condition: '适用于电感量恒定的理想电感，电流从电压正端流入。电感电流不能突变；直流稳态下理想电感相当于短路。',
      },
      {
        title: '正弦交流电',
        expressions: ['T = 1/f，ω = 2πf', 'U有效 = U峰值/√2，I有效 = I峰值/√2', 'P平均 = U有效I有效cosφ'],
        symbols: 'T：周期（s）；f：频率（Hz）；ω：角频率（rad/s）；U：电压（V）；I：电流（A）；φ：电压与电流的相位差；P平均：有功功率（W）。',
        explanation: '有效值表示与直流产生相同电阻热效应的交流数值。50 Hz 的周期为 0.02 s；220 V 有效值对应约 311 V 峰值。',
        condition: '峰值换算及平均功率公式适用于正弦稳态；纯电阻的 φ = 0。峰值与有效值不能混用。',
      },
      {
        title: '理想变压器',
        expressions: ['U₁/U₂ = N₁/N₂', 'I₁/I₂ = N₂/N₁', 'P₁ = P₂'],
        symbols: 'U₁、U₂：原、副边电压有效值（V）；I₁、I₂：电流有效值（A）；N₁、N₂：线圈匝数；P₁、P₂：有功功率（W）。',
        explanation: '匝数比决定升压或降压。理想情况下功率守恒，升压时副边电流相应减小。',
        condition: '适用于忽略损耗、漏磁和励磁电流的理想变压器交流稳态。实际元件会有偏差，直流稳态不能持续向副边传能。',
      },
    ],
  },
];
