/**
 * Safe DOM rich-text formatter for upgrade cards & meta-progression lines.
 * - `[关键词]` renders as a color-coded bordered keyword chip (<span class="kw kw-...">)
 * - `{数值}` renders as a bright bold stat value (<strong class="stat-val">)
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
  | 'weapon';

const KEYWORD_TONES: Record<string, KeywordTone> = {
  生命上限: 'hp',
  生命回复: 'hp',
  自愈: 'hp',
  磁吸: 'hp',
  经验: 'hp',
  潮晶: 'hp',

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

  激光: 'laser',
  激光网: 'laser',
  过载: 'laser',
  旋刃: 'laser',
  折射: 'laser',

  传染: 'contagion',
  殉爆: 'contagion',

  冰环: 'frost',
  冻结: 'frost',
  减速: 'frost',
  时停: 'frost',

  灼烧: 'fire',
  火带: 'fire',
  导弹: 'fire',
  重炮: 'fire',
  溅射: 'fire',
  尾迹: 'fire',
  齐射: 'fire',

  黑洞: 'void',
  引力: 'void',
  爆破: 'void',
  易伤: 'void',

  暴击率: 'crit',
  暴击伤害: 'crit',
  暴伤: 'crit',
  月牙斩: 'crit',
  爆星: 'crit',
  全伤害: 'crit',
  技能威力: 'crit',
  超频: 'crit',
  融合: 'crit',
  双倍爆伤: 'crit',

  移速: 'speed',
  冲刺: 'speed',
  冲刺冷却: 'speed',
  冲锋: 'speed',
  隐身: 'void',
  分裂: 'contagion',
  连线: 'laser',
  射速: 'weapon',
  弹速: 'weapon',
  伤害: 'weapon',
  范围: 'weapon',
  免费自选: 'crit',
};

const TOKEN_RE = /\[([^\]]+)\]|\{([^}]+)\}/g;

export function appendRichText(container: HTMLElement, text: string): void {
  let cursor = 0;
  TOKEN_RE.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = TOKEN_RE.exec(text)) !== null) {
    if (match.index > cursor) {
      container.appendChild(document.createTextNode(text.slice(cursor, match.index)));
    }

    if (match[1] !== undefined) {
      const kw = match[1];
      const tone = KEYWORD_TONES[kw] ?? 'weapon';
      const chip = document.createElement('span');
      chip.className = `kw kw-${tone}`;
      chip.textContent = kw;
      container.appendChild(chip);
    } else if (match[2] !== undefined) {
      const val = document.createElement('strong');
      val.className = 'stat-val';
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

/** Strip markup tokens (`[kw]` / `{val}`) for plain-text contexts such as tooltips. */
export function stripRichMarkup(text: string): string {
  return text.replace(TOKEN_RE, (_m, kw?: string, val?: string) => kw ?? val ?? '');
}
