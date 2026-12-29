/**
 * Safe DOM rich-text formatter for upgrade cards, relics, curses, tooltips, and meta lines.
 * - `[关键词]` renders as a clean inline semantic highlight (<span class="kw kw-...">)
 *   styled with crisp text color and subtle underline instead of bulky bordered pill chips.
 * - `{数值}` renders as a high-contrast tabular monospace readout (<span class="num-val">).
 */

export type KeywordTone =
  | 'hp'
  | 'arc'
  | 'laser'
  | 'contagion'
  | 'frost'
  | 'fire'
  | 'void'
  | 'crit'
  | 'speed'
  | 'weapon'
  | 'shard'
  | 'dust'
  | 'relic'
  | 'curse';

export const KEYWORD_TONES: Readonly<Record<string, KeywordTone>> = {
  // Vitality, defense & pickups
  生命上限: 'hp',
  生命回复: 'hp',
  自愈: 'hp',
  反伤: 'hp',
  磁吸: 'hp',
  经验: 'hp',

  // Currencies (theme-harmonized via --shard / --dust)
  潮晶: 'shard',
  碎屑: 'dust',

  // Relics, synergies & curses (theme-harmonized via --rarity-*)
  奇物: 'relic',
  羁绊: 'relic',
  契约: 'curse',

  // Lightning, arc & tactical links
  电弧: 'arc',
  天雷: 'arc',
  连锁: 'arc',
  贯穿: 'arc',
  破甲: 'arc',
  浮游机: 'arc',
  护盾: 'arc',
  协议: 'arc',
  棱刃: 'arc',
  折镜: 'arc',
  信标: 'arc',

  // Optics, beams & overdrive
  激光: 'laser',
  激光网: 'laser',
  过载: 'laser',
  旋刃: 'laser',
  折射: 'laser',
  连线: 'laser',
  棱柱: 'laser',

  // Contagion & split
  传染: 'contagion',
  殉爆: 'contagion',
  分裂: 'contagion',

  // Frost & chrono
  冰环: 'frost',
  冻结: 'frost',
  减速: 'frost',
  时停: 'frost',

  // Fire, artillery & execute
  灼烧: 'fire',
  火带: 'fire',
  导弹: 'fire',
  重炮: 'fire',
  溅射: 'fire',
  尾迹: 'fire',
  齐射: 'fire',
  处决: 'fire',

  // Void, rifts & control
  黑洞: 'void',
  引力: 'void',
  爆破: 'void',
  易伤: 'void',
  隐身: 'void',
  裂隙: 'void',
  禁用: 'void',

  // Crit, burst & pinnacle states
  暴击率: 'crit',
  暴击伤害: 'crit',
  暴伤: 'crit',
  超暴击: 'crit',
  月牙斩: 'crit',
  爆星: 'crit',
  全伤害: 'crit',
  技能威力: 'crit',
  超频: 'crit',
  融合: 'crit',
  双倍爆伤: 'crit',
  免费自选: 'crit',

  // Mobility, graze & tactical cycling
  移速: 'speed',
  冲刺: 'speed',
  冲刺冷却: 'speed',
  冲锋: 'speed',
  擦弹: 'speed',
  重随: 'speed',

  // Base weapon parameters
  射速: 'weapon',
  弹速: 'weapon',
  伤害: 'weapon',
  范围: 'weapon',
};

const TOKEN_PATTERN = /\[([^\]]+)\]|\{([^}]+)\}/g;

export function getKeywordTone(keyword: string): KeywordTone {
  return KEYWORD_TONES[keyword] ?? 'weapon';
}

export function appendRichText(container: HTMLElement, text: string): void {
  if (!text) return;

  const re = new RegExp(TOKEN_PATTERN.source, 'g');
  let cursor = 0;

  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    if (match.index > cursor) {
      container.appendChild(document.createTextNode(text.slice(cursor, match.index)));
    }

    if (match[1] !== undefined) {
      const kw = match[1];
      const tone = getKeywordTone(kw);
      const span = document.createElement('span');
      span.className = `kw kw-${tone}`;
      span.dataset.kwTone = tone;
      span.textContent = kw;
      container.appendChild(span);
    } else if (match[2] !== undefined) {
      const val = document.createElement('span');
      val.className = 'num-val';
      val.textContent = match[2];
      container.appendChild(val);
    }

    cursor = match.index + match[0].length;
  }

  if (cursor < text.length) {
    container.appendChild(document.createTextNode(text.slice(cursor)));
  }
}

export function setRichText(container: HTMLElement, text: string): void {
  container.textContent = '';
  appendRichText(container, text);
}

/** Strip markup tokens (`[kw]` / `{val}`) for plain-text contexts such as tooltips and exports. */
export function stripRichMarkup(text: string): string {
  return text.replace(TOKEN_PATTERN, (_m, kw?: string, val?: string) => kw ?? val ?? '');
}
