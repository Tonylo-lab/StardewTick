import { useEffect } from 'react';
import { hasBridge } from '../lib/api';
import { L } from '../lib/i18n';
import type { Settings } from '../types';
import { Icon, PixelButton, Tabs } from './ui';

const REPO_URL = 'https://github.com/Tonylo-lab/StardewTick';

export function SettingsDialog({
  settings,
  onChange,
  onClose,
}: {
  settings: Settings;
  onChange: (s: Settings) => void;
  onClose: () => void;
}) {
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => onChange({ ...settings, [k]: v });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-mask" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal panel" role="dialog" aria-label={L('设置', 'Settings')}>
        <header className="panel-head">
          <h2 className="panel-title">
            <Icon name="gear" /> {L('设置', 'Settings')}
          </h2>
          <PixelButton small variant="red" title={L('关闭', 'Close')} onClick={onClose}>
            <Icon name="x" size={10} />
          </PixelButton>
        </header>
        <div className="panel-body settings">
          <Row label={L('语言', 'Language')}>
            <Tabs
              value={settings.language}
              onChange={(v) => set('language', v)}
              options={[
                { value: 'zh', label: '简体中文' },
                { value: 'en', label: 'English' },
              ]}
            />
          </Row>
          <Row label={L('涨跌颜色', 'Price Colors')}>
            <Tabs
              value={settings.colorMode}
              onChange={(v) => set('colorMode', v)}
              options={[
                {
                  value: 'redUp',
                  label: (
                    <>
                      <b className="c-red">{L('红涨', 'Red Up')}</b>
                      <b className="c-green">{L('绿跌', ' / Green Dn')}</b>
                    </>
                  ),
                },
                {
                  value: 'greenUp',
                  label: (
                    <>
                      <b className="c-green">{L('绿涨', 'Green Up')}</b>
                      <b className="c-red">{L('红跌', ' / Red Dn')}</b>
                    </>
                  ),
                },
              ]}
            />
          </Row>
          <Row label={L('季节', 'Season')}>
            <Tabs
              value={settings.season}
              onChange={(v) => set('season', v)}
              options={[
                { value: 'auto', label: L('跟随日历', 'Auto') },
                { value: 'spring', label: L('春', 'Spring') },
                { value: 'summer', label: L('夏', 'Summer') },
                { value: 'fall', label: L('秋', 'Fall') },
                { value: 'winter', label: L('冬', 'Winter') },
              ]}
            />
          </Row>
          <Row
            label={L('季节飘落', 'Season FX')}
            hint={L(
              '换季时木框、纸面、地板、标题牌都会跟着变；这里控制花瓣/树叶/枫叶/雪花的飘落动画。',
              'Frames, paper, ground, and plaques adapt to each season; toggle falling petals, leaves, and snow here.',
            )}
          >
            <Tabs
              value={settings.seasonFx ? 'on' : 'off'}
              onChange={(v) => set('seasonFx', v === 'on')}
              options={[
                { value: 'on', label: L('开', 'On') },
                { value: 'off', label: L('关', 'Off') },
              ]}
            />
          </Row>
          <Row label={L('行情数据', 'Data Source')}>
            <Tabs
              value={hasBridge ? settings.dataSource : 'demo'}
              onChange={(v) => set('dataSource', v)}
              options={
                hasBridge
                  ? [
                      { value: 'auto', label: L('自动', 'Auto'), title: L('优先腾讯，失败自动切换东方财富', 'Prefer Tencent, auto-fallback to EastMoney') },
                      { value: 'tencent', label: L('腾讯优先', 'Tencent') },
                      { value: 'eastmoney', label: L('东财优先', 'EastMoney') },
                      { value: 'demo', label: L('演示', 'Demo'), title: L('不联网，使用虚构的小镇公司', 'Offline mode with fictional town companies') },
                    ]
                  : [{ value: 'demo', label: L('演示（浏览器中只能使用演示数据）', 'Demo (browser preview only)') }]
              }
            />
          </Row>
          <Row
            label={L('刷新间隔', 'Refresh')}
            hint={L(
              '只在开市时按这个间隔刷新；休市时每分钟刷新一次。间隔太短可能被数据源限流。',
              'Applies during market hours; refreshes every 60s when closed. Very short intervals may get rate-limited.',
            )}
          >
            <Tabs
              value={String(settings.refreshSec)}
              onChange={(v) => set('refreshSec', Number(v))}
              options={['3', '5', '10', '30'].map((s) => ({ value: s, label: L(`${s}秒`, `${s}s`) }))}
            />
          </Row>
          {hasBridge && (
            <Row label={L('界面缩放', 'UI Scale')} hint={L('像素字体在 100% / 200% 时最清晰。', 'Pixel fonts look sharpest at 100% or 200%.')}>
              <Tabs
                value={String(settings.uiScale)}
                onChange={(v) => set('uiScale', Number(v) as Settings['uiScale'])}
                options={['1', '1.25', '1.5', '2'].map((s) => ({ value: s, label: `${Number(s) * 100}%` }))}
              />
            </Row>
          )}
          <Row label={L('音效', 'Sound FX')}>
            <Tabs
              value={settings.sound ? 'on' : 'off'}
              onChange={(v) => set('sound', v === 'on')}
              options={[
                { value: 'on', label: L('开', 'On') },
                { value: 'off', label: L('关', 'Off') },
              ]}
            />
          </Row>
          <Row label={L('小鸡散步', 'Chicken')}>
            <Tabs
              value={settings.chicken ? 'on' : 'off'}
              onChange={(v) => set('chicken', v === 'on')}
              options={[
                { value: 'on', label: L('开', 'On') },
                { value: 'off', label: L('关', 'Off') },
              ]}
            />
          </Row>
          <div className="about inset">
            <p>
              <b>{L('StardewTick · 鹈鹕镇交易所', 'StardewTick')}</b> v{__APP_VERSION__} · {L('开源免费（MIT）', 'Open Source (MIT)')}
            </p>
            <p>
              {L(
                '我是《星露谷物语》（Stardew Valley）的玩家，平时也有看盘的需要，于是照着鹈鹕镇的样子给自己做了这个看盘工具：季节、小鸡、出货箱、告示板都来自对这款游戏的喜爱。',
                'A cozy pixel-art stock viewer built by a Stardew Valley fan who also watches markets—seasons, the strolling chicken, shipping bin, and bulletin board are all inspired by the valley.',
              )}
            </p>
            <p>
              {L(
                '这是玩家自制的同人小工具，',
                'Fan-made non-commercial project: ',
              )}
              <b>{L('不代表 ConcernedApe 或游戏官方', 'not affiliated with or endorsed by ConcernedApe')}</b>
              {L(
                '，与官方没有任何关联；软件里的美术素材都是自己画的，没有使用游戏原版素材。',
                '. All pixel art assets are drawn from scratch in code without using any game assets.',
              )}
            </p>
            <p>
              {L(
                '行情来自腾讯财经、东方财富的公开网页接口，可能延迟或出错，仅供学习与娱乐参考，',
                'Quotes come from public web endpoints (Tencent / EastMoney) and may be delayed or inaccurate. For education and fun only—',
              )}
              <b>{L('不构成任何投资建议', 'not investment advice')}</b>
              {L('。模拟交易仅在本地记账，不连接任何券商。', '. Paper trading is strictly local and never connects to any broker.')}
            </p>
            <p>
              {L(
                '字体：Fusion Pixel Font（SIL OFL 1.1）· 图表：KLineChart（Apache-2.0）',
                'Font: Fusion Pixel Font (SIL OFL 1.1) · Charting: KLineChart (Apache-2.0)',
              )}
            </p>
            {hasBridge && (
              <PixelButton small variant="paper" onClick={() => window.pelican?.openExternal(REPO_URL)}>
                {L('访问项目主页', 'GitHub Repository')}
              </PixelButton>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="set-row">
      <span className="set-label">{label}</span>
      <div className="set-control">
        {children}
        {hint && <div className="muted">{hint}</div>}
      </div>
    </div>
  );
}
