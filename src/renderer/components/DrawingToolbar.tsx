import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as RPointerEvent, type RefObject } from 'react';
import {
  DRAW_COLORS,
  DRAW_WIDTHS,
  FILL_TOOLS,
  FONT_SIZES,
  LINE_STYLES,
  TOOL_GROUPS,
  findTool,
  toolIcon,
  type DrawStyle,
  type LineStyleKind,
  type MagnetMode,
} from '../lib/drawingTools';
import { L } from '../lib/i18n';
import { sfx } from '../lib/sound';
import type { SelectedDrawing } from './KlineChart';
import { Icon } from './ui';

function ToolImg({ name }: { name: string }) {
  return <img className="px-icon" src={toolIcon(name)} width={16} height={16} alt="" draggable={false} />;
}

export interface ToolbarState {
  tool: string | null;
  favorites: string[];
  groupCurrent: Record<string, string>;
  magnet: MagnetMode;
  keepDrawing: boolean;
  locked: boolean;
  hidden: boolean;
  color: string;
  width: number;
  lineStyle: LineStyleKind;
  showFavBar: boolean;
}

/** 线型预览：一小段实线/虚线/点线 */
function LinePreview({ kind, color, width = 2 }: { kind: LineStyleKind; color: string; width?: number }) {
  return <span className="line-preview" style={{ borderTop: `${Math.max(2, width)}px ${kind} ${color}` }} />;
}

export function DrawingToolbar({
  state,
  count,
  onPick,
  onToggleFav,
  onChange,
  onClear,
}: {
  state: ToolbarState;
  count: number;
  onPick: (tool: string | null, groupId?: string) => void;
  onToggleFav: (tool: string) => void;
  onChange: (patch: Partial<ToolbarState>) => void;
  onClear: () => void;
}) {
  // 截图/调试用：?flyout=lines 启动即展开某个分组
  const [openGroup, setOpenGroup] = useState<string | null>(() => new URLSearchParams(location.search).get('flyout'));
  const rootRef = useRef<HTMLDivElement>(null);

  // 点击工具栏外部时收起弹出菜单
  useEffect(() => {
    if (!openGroup) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpenGroup(null);
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [openGroup]);

  const magnetNext: Record<MagnetMode, MagnetMode> = { normal: 'weak_magnet', weak_magnet: 'strong_magnet', strong_magnet: 'normal' };
  const magnetLabel: Record<MagnetMode, string> = {
    normal: L('磁吸：关', 'Magnet: Off'),
    weak_magnet: L('磁吸：弱（靠近 K 线时吸附）', 'Magnet: Weak (snap near candles)'),
    strong_magnet: L('磁吸：强（总是吸附到开高低收）', 'Magnet: Strong (always snap to OHLC)'),
  };

  return (
    <div className="draw-toolbar" ref={rootRef} onContextMenu={(e) => e.preventDefault()}>
      <button
        type="button"
        className={`tb-btn ${state.tool === null ? 'is-active' : ''}`}
        title={L('光标（Esc 退出画图）', 'Cursor (Esc to exit drawing)')}
        onClick={() => {
          sfx.click();
          onPick(null);
          setOpenGroup(null);
        }}
      >
        <ToolImg name="cursor" />
      </button>
      <div className="tb-sep" />
      {TOOL_GROUPS.map((g) => {
        const current = state.groupCurrent[g.id] ?? g.tools[0].name;
        const curTool = findTool(current) ?? g.tools[0];
        const active = g.tools.some((t) => t.name === state.tool);
        const shown = active ? findTool(state.tool)! : curTool;
        return (
          <div key={g.id} className="tb-group" data-group={g.id}>
            <button
              type="button"
              className={`tb-btn ${active ? 'is-active' : ''}`}
              title={`${shown.label}${L('：', ': ')}${shown.hint}`}
              onClick={() => {
                sfx.select();
                onPick(active ? null : shown.name, g.id);
                setOpenGroup(null);
              }}
            >
              <ToolImg name={shown.name} />
            </button>
            <button
              type="button"
              className={`tb-more ${openGroup === g.id ? 'is-open' : ''}`}
              title={L(`更多${g.label}工具`, `More ${g.label}`)}
              onClick={() => {
                sfx.click();
                setOpenGroup(openGroup === g.id ? null : g.id);
              }}
            >
              ›
            </button>
            {openGroup === g.id && (
              <div className="tb-flyout">
                <div className="tb-flyout-title">{g.label}</div>
                {g.tools.map((t) => {
                  const fav = state.favorites.includes(t.name);
                  return (
                    <div key={t.name} className={`tb-item ${state.tool === t.name ? 'is-active' : ''}`}>
                      <button
                        type="button"
                        className="tb-item-main"
                        title={t.hint}
                        onClick={() => {
                          sfx.select();
                          onPick(t.name, g.id);
                          setOpenGroup(null);
                        }}
                      >
                        <ToolImg name={t.name} />
                        <span>{t.label}</span>
                      </button>
                      <button
                        type="button"
                        className={`tb-fav ${fav ? 'is-fav' : ''}`}
                        title={fav ? L('从收藏栏移除', 'Remove from Favorites') : L('加入收藏栏（可拖动的浮动工具条）', 'Add to floating Favorites Bar')}
                        onClick={() => {
                          sfx.coin();
                          onToggleFav(t.name);
                        }}
                      >
                        <Icon name={fav ? 'star' : 'starEmpty'} size={16} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
      <div className="tb-sep" />
      {/* 颜色与粗细 */}
      <div className="tb-group">
        <button
          type="button"
          className={`tb-btn ${openGroup === 'style' ? 'is-active' : ''}`}
          title={L('新画图的默认颜色、粗细与线型（已画好的图形：单击选中后在上方样式栏修改）', 'Default style for new drawings (click any drawing to edit its style)')}
          onClick={() => {
            sfx.click();
            setOpenGroup(openGroup === 'style' ? null : 'style');
          }}
        >
          <span className="tb-swatch" style={{ background: state.color, height: 4 + state.width * 3 }} />
        </button>
        {openGroup === 'style' && (
          <div className="tb-flyout tb-style">
            <div className="tb-flyout-title">{L('颜色', 'Color')}</div>
            <div className="tb-swatches">
              {DRAW_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`tb-color ${state.color === c ? 'is-active' : ''}`}
                  style={{ background: c }}
                  onClick={() => {
                    sfx.click();
                    onChange({ color: c });
                  }}
                />
              ))}
            </div>
            <div className="tb-flyout-title">{L('粗细', 'Width')}</div>
            <div className="tb-swatches">
              {DRAW_WIDTHS.map((w) => (
                <button
                  key={w}
                  type="button"
                  className={`tb-width ${state.width === w ? 'is-active' : ''}`}
                  onClick={() => {
                    sfx.click();
                    onChange({ width: w });
                  }}
                >
                  <span style={{ height: w * 2, background: state.color }} />
                </button>
              ))}
            </div>
            <div className="tb-flyout-title">{L('线型', 'Line Style')}</div>
            <div className="tb-swatches">
              {LINE_STYLES.map((l) => (
                <button
                  key={l.value}
                  type="button"
                  title={l.label}
                  className={`tb-width ${state.lineStyle === l.value ? 'is-active' : ''}`}
                  onClick={() => {
                    sfx.click();
                    onChange({ lineStyle: l.value });
                  }}
                >
                  <LinePreview kind={l.value} color={state.color} />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      <button
        type="button"
        className={`tb-btn ${state.magnet !== 'normal' ? 'is-active' : ''}`}
        title={magnetLabel[state.magnet]}
        onClick={() => {
          sfx.click();
          onChange({ magnet: magnetNext[state.magnet] });
        }}
      >
        <ToolImg name={state.magnet === 'strong_magnet' ? 'magnetStrong' : 'magnet'} />
      </button>
      <button
        type="button"
        className={`tb-btn ${state.keepDrawing ? 'is-active' : ''}`}
        title={state.keepDrawing ? L('保持绘图模式：开（画完一个可以接着画）', 'Stay in Drawing Mode: On') : L('保持绘图模式：关', 'Stay in Drawing Mode: Off')}
        onClick={() => {
          sfx.click();
          onChange({ keepDrawing: !state.keepDrawing });
        }}
      >
        <ToolImg name="keepDrawing" />
      </button>
      <button
        type="button"
        className={`tb-btn ${state.locked ? 'is-active' : ''}`}
        title={state.locked ? L('已锁定全部画图（点击解锁）', 'All drawings locked (click to unlock)') : L('锁定全部画图，防止误拖动', 'Lock all drawings')}
        onClick={() => {
          sfx.click();
          onChange({ locked: !state.locked });
        }}
      >
        <ToolImg name={state.locked ? 'lock' : 'unlock'} />
      </button>
      <button
        type="button"
        className={`tb-btn ${state.hidden ? 'is-active' : ''}`}
        title={state.hidden ? L('已隐藏全部画图（点击显示）', 'All drawings hidden (click to show)') : L('隐藏全部画图', 'Hide all drawings')}
        onClick={() => {
          sfx.click();
          onChange({ hidden: !state.hidden });
        }}
      >
        <ToolImg name={state.hidden ? 'eyeOff' : 'eye'} />
      </button>
      <button
        type="button"
        className="tb-btn"
        title={count ? L(`删除这只股票上的全部 ${count} 个画图`, `Delete all ${count} drawings on this symbol`) : L('没有画图', 'No drawings')}
        disabled={!count}
        onClick={() => {
          sfx.trash();
          onClear();
        }}
      >
        <ToolImg name="trash" />
      </button>
      <div className="tb-sep" />
      <button
        type="button"
        className={`tb-btn ${state.showFavBar ? 'is-active' : ''}`}
        title={
          state.favorites.length
            ? state.showFavBar
              ? L('隐藏收藏栏', 'Hide Favorites Bar')
              : L('显示收藏栏', 'Show Favorites Bar')
            : L('收藏栏：在工具弹出菜单里点星星收藏常用工具', 'Favorites Bar: star tools in flyout menus to pin them')
        }
        onClick={() => {
          sfx.click();
          onChange({ showFavBar: !state.showFavBar });
        }}
      >
        <ToolImg name="favBar" />
      </button>
    </div>
  );
}

/** 收藏的画图工具，作为可拖动的浮动工具条 */
export function FavoritesBar({
  favorites,
  tool,
  pos,
  boundsRef,
  onMove,
  onPick,
  onClose,
}: {
  favorites: string[];
  tool: string | null;
  pos: { x: number; y: number };
  /** 限制拖动范围的元素（非专注模式下为 K 线盘面）；为 null 时限制在整个窗口内 */
  boundsRef: RefObject<HTMLElement | null> | null;
  onMove: (p: { x: number; y: number }) => void;
  onPick: (tool: string | null) => void;
  onClose: () => void;
}) {
  const barRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ dx: number; dy: number } | null>(null);
  const [live, setLive] = useState(pos);
  useEffect(() => setLive(pos), [pos]);

  /** 把坐标限制在允许的区域内 */
  const clamp = (x: number, y: number) => {
    const el = barRef.current;
    const r = boundsRef?.current?.getBoundingClientRect() ?? { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
    const w = el?.offsetWidth ?? 0;
    const h = el?.offsetHeight ?? 0;
    return {
      x: Math.round(Math.max(r.left, Math.min(r.right - w, x))),
      y: Math.round(Math.max(r.top, Math.min(r.bottom - h, y))),
    };
  };

  // 窗口/盘面尺寸变化、切换专注模式时，把浮窗拉回允许的区域
  useEffect(() => {
    const fit = () => {
      if (drag.current) return;
      const p = clamp(live.x, live.y);
      if (p.x !== live.x || p.y !== live.y) onMove(p);
    };
    // 布局切换（如进出专注）后下一帧再量尺寸
    const raf = requestAnimationFrame(fit);
    window.addEventListener('resize', fit);
    const target = boundsRef?.current;
    const ro = target ? new ResizeObserver(fit) : null;
    if (target) ro?.observe(target);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', fit);
      ro?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, onMove, boundsRef, favorites.length]);

  const onDown = (e: RPointerEvent<HTMLDivElement>) => {
    drag.current = { dx: e.clientX - live.x, dy: e.clientY - live.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMoveEvt = (e: RPointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    setLive(clamp(e.clientX - drag.current.dx, e.clientY - drag.current.dy));
  };
  const onUp = () => {
    if (drag.current) {
      drag.current = null;
      onMove(live);
    }
  };

  return (
    <div className="fav-bar" ref={barRef} style={{ left: live.x, top: live.y }} onContextMenu={(e) => e.preventDefault()}>
      <div className="fav-grip" title={L('拖动收藏栏', 'Drag Favorites Bar')} onPointerDown={onDown} onPointerMove={onMoveEvt} onPointerUp={onUp}>
        <ToolImg name="grip" />
      </div>
      {favorites.length === 0 && <span className="fav-empty">{L('在左侧工具的 › 菜单里点 ☆ 收藏', 'Click ☆ in a tool menu on the left to pin tools')}</span>}
      {favorites.map((name) => {
        const t = findTool(name);
        if (!t) return null;
        return (
          <button
            key={name}
            type="button"
            className={`tb-btn ${tool === name ? 'is-active' : ''}`}
            title={`${t.label}${L('：', ': ')}${t.hint}`}
            onClick={() => {
              sfx.select();
              onPick(tool === name ? null : name);
            }}
          >
            <ToolImg name={name} />
          </button>
        );
      })}
      <button type="button" className="fav-close" title={L('隐藏收藏栏', 'Hide Favorites Bar')} onClick={onClose}>
        ×
      </button>
    </div>
  );
}

/** 选中某个画图时出现在盘面上方的浮动样式栏（类似 TradingView）：颜色 / 粗细 / 线型 / 填充 / 字号 / 删除 */
export function DrawingStyleBar({
  sel,
  avoidToken,
  onChange,
  onEditText,
  onDelete,
}: {
  sel: SelectedDrawing;
  /** 收藏浮窗位置等变化时重新计算避让 */
  avoidToken?: string;
  onChange: (patch: Partial<DrawStyle>) => void;
  onEditText: () => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState<'color' | null>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState<number | null>(null);

  // 避让收藏浮窗：默认在盘面顶部居中，和浮窗重叠时挪到浮窗下方（放不下就放到盘面底部）
  useLayoutEffect(() => {
    const place = () => {
      const bar = barRef.current;
      const area = bar?.offsetParent as HTMLElement | null;
      const fav = document.querySelector('.fav-bar') as HTMLElement | null;
      if (!bar || !area) return;
      const DEFAULT_TOP = 8;
      if (!fav) {
        setTop(null);
        return;
      }
      const a = area.getBoundingClientRect();
      const f = fav.getBoundingClientRect();
      const width = bar.offsetWidth;
      const height = bar.offsetHeight;
      const left = a.left + a.width / 2 - width / 2;
      const overlaps = (t: number) =>
        left < f.right && left + width > f.left && a.top + t < f.bottom && a.top + t + height > f.top;
      if (!overlaps(DEFAULT_TOP)) {
        setTop(null);
        return;
      }
      const below = f.bottom - a.top + 6;
      if (below + height <= a.height - 8 && !overlaps(below)) setTop(below);
      else setTop(Math.max(DEFAULT_TOP, a.height - height - 8));
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [avoidToken, sel.name]);
  const tool = findTool(sel.name);
  const s = sel.style;
  const canFill = FILL_TOOLS.has(sel.name);
  const isText = !!tool?.needsText;

  return (
    <div
      className="style-bar"
      ref={barRef}
      style={top === null ? undefined : { top }}
      // 阻止冒泡到 document：KLineChart 在图表外按下鼠标时会取消选中
      onMouseDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
    >
      {tool && (
        <span className="style-bar-name" title={tool.label}>
          <ToolImg name={tool.name} />
        </span>
      )}
      <div className="style-bar-group">
        <button
          type="button"
          className={`tb-btn ${open === 'color' ? 'is-active' : ''}`}
          title={L('颜色', 'Color')}
          onClick={() => {
            sfx.click();
            setOpen(open === 'color' ? null : 'color');
          }}
        >
          <span className="tb-swatch" style={{ background: s.color, height: 12 }} />
        </button>
        {open === 'color' && (
          <div className="style-pop">
            <div className="tb-swatches">
              {DRAW_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`tb-color ${s.color.toLowerCase() === c ? 'is-active' : ''}`}
                  style={{ background: c }}
                  onClick={() => {
                    sfx.click();
                    onChange({ color: c });
                    setOpen(null);
                  }}
                />
              ))}
            </div>
            <label className="style-custom">
              {L('自定义', 'Custom')}
              <input type="color" value={s.color} onChange={(e) => onChange({ color: e.target.value })} />
            </label>
          </div>
        )}
      </div>
      <span className="tb-sep-v" />
      {DRAW_WIDTHS.map((w) => (
        <button
          key={w}
          type="button"
          className={`tb-btn style-width ${s.width === w ? 'is-active' : ''}`}
          title={L(`粗细 ${w}px`, `Width ${w}px`)}
          onClick={() => {
            sfx.click();
            onChange({ width: w });
          }}
        >
          <span style={{ height: w, background: s.color }} />
        </button>
      ))}
      <span className="tb-sep-v" />
      {LINE_STYLES.map((l) => (
        <button
          key={l.value}
          type="button"
          className={`tb-btn style-line ${s.lineStyle === l.value ? 'is-active' : ''}`}
          data-line={l.value}
          title={l.label}
          onClick={() => {
            sfx.click();
            onChange({ lineStyle: l.value });
          }}
        >
          <LinePreview kind={l.value} color={s.color} />
        </button>
      ))}
      {canFill && (
        <>
          <span className="tb-sep-v" />
          <button
            type="button"
            className={`tb-btn style-fill ${s.fill ? 'is-active' : ''}`}
            title={s.fill ? L('填充：开', 'Fill: On') : L('填充：关', 'Fill: Off')}
            onClick={() => {
              sfx.click();
              onChange({ fill: !s.fill });
            }}
          >
            <span className="fill-preview" style={{ borderColor: s.color, background: s.fill ? `${s.color}40` : 'transparent' }} />
          </button>
        </>
      )}
      {isText && (
        <>
          <span className="tb-sep-v" />
          <select
            className="style-font inset"
            title={L('字号', 'Font Size')}
            value={s.fontSize}
            onChange={(e) => {
              sfx.click();
              onChange({ fontSize: Number(e.target.value) });
            }}
          >
            {FONT_SIZES.map((f) => (
              <option key={f} value={f}>
                {f}px
              </option>
            ))}
          </select>
          <button type="button" className="tb-btn style-text" title={L('编辑文字', 'Edit text')} onClick={onEditText}>
            ✎
          </button>
        </>
      )}
      <span className="tb-sep-v" />
      <button
        type="button"
        className="tb-btn style-delete"
        title={L('删除这个画图（Delete）', 'Delete drawing (Delete)')}
        onClick={() => {
          sfx.trash();
          onDelete();
        }}
      >
        <ToolImg name="trash" />
      </button>
    </div>
  );
}

/** 文字类画图的输入框 */
export function TextPrompt({
  initial,
  onSubmit,
  onCancel,
}: {
  initial: string;
  onSubmit: (text: string) => void;
  onCancel: () => void;
}) {
  const [text, setText] = useState(initial);
  return (
    <form
      className="text-prompt"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(text.trim());
      }}
    >
      <span>{L('输入标注文字', 'Annotation text')}</span>
      <input
        className="inset"
        autoFocus
        value={text}
        maxLength={60}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation();
            onCancel();
          }
        }}
      />
      <button type="submit" className="px-btn px-btn-orange is-small">
        {L('确定', 'OK')}
      </button>
      <button type="button" className="px-btn px-btn-paper is-small" onClick={onCancel}>
        {L('取消', 'Cancel')}
      </button>
    </form>
  );
}
