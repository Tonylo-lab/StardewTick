import { hasBridge } from '../lib/api';
import { L } from '../lib/i18n';
import { CAL_ICONS } from './calIcons';
import { Icon, PixelButton } from './ui';

export function TitleBar({
  mini,
  demo,
  onToggleMini,
  onOpenSettings,
  onOpenCalendar,
}: {
  mini: boolean;
  demo: boolean;
  onToggleMini: () => void;
  onOpenSettings: () => void;
  onOpenCalendar?: () => void;
}) {
  const win = window.pelican?.win;
  return (
    <header className={`titlebar ${mini ? 'is-mini' : ''}`}>
      <div className="titlebar-left">
        <Icon name="logo" size={mini ? 16 : 32} />
        {mini && <span className="titlebar-mini-name">StardewTick</span>}
      </div>
      {!mini && (
        <div className="plaque">
          <span>{L('StardewTick · 鹈鹕镇交易所', 'StardewTick')}</span>
          {demo && <em className="demo-badge">{L('演示数据', 'DEMO')}</em>}
        </div>
      )}
      <div className="titlebar-right no-drag">
        <PixelButton
          small
          variant="paper"
          title={mini ? L('展开完整界面', 'Expand full window') : L('迷你模式：缩成置顶小窗', 'Mini mode: compact always-on-top window')}
          onClick={onToggleMini}
        >
          <Icon name="pin" />
        </PixelButton>
        {!mini && onOpenCalendar && (
          <PixelButton small variant="paper" title={L('小镇日历：议息、数据、财报、休市', 'Town Calendar: FOMC, macro data, earnings, holidays')} onClick={onOpenCalendar}>
            <img className="px-icon" src={CAL_ICONS.calendar} width={16} height={16} alt="" />
          </PixelButton>
        )}
        {!mini && (
          <PixelButton small variant="paper" title={L('设置', 'Settings')} onClick={onOpenSettings}>
            <Icon name="gear" />
          </PixelButton>
        )}
        {hasBridge && win && (
          <>
            <PixelButton small variant="paper" title={L('最小化', 'Minimize')} onClick={() => win.minimize()}>
              <span className="glyph-min" />
            </PixelButton>
            {!mini && (
              <PixelButton small variant="paper" title={L('最大化/还原', 'Maximize / Restore')} onClick={() => win.toggleMaximize()}>
                <span className="glyph-max" />
              </PixelButton>
            )}
            <PixelButton small variant="red" title={L('关闭', 'Close')} onClick={() => win.close()}>
              <Icon name="x" size={10} />
            </PixelButton>
          </>
        )}
      </div>
    </header>
  );
}
