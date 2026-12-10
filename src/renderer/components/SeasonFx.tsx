import { useMemo } from 'react';

/**
 * 季节飘落物：春天花瓣、夏天树叶、秋天枫叶、冬天雪花。
 * 纯 CSS 动画，不拦截鼠标；图片由所在 .season-* 类决定。
 */
export function SeasonFx({ season }: { season: string }) {
  const flakes = useMemo(() => {
    // 用固定种子生成，切换季节时位置不跳
    let s = 20261210;
    const rnd = () => {
      s = (s * 1103515245 + 12345) % 2147483648;
      return s / 2147483648;
    };
    const count = season === 'winter' ? 22 : 14;
    return Array.from({ length: count }, (_, i) => {
      const size = [12, 16, 16, 20][Math.floor(rnd() * 4)];
      const fall = 14 + rnd() * 16;
      return {
        key: i,
        style: {
          left: `${(i / count) * 100 + rnd() * (100 / count)}%`,
          width: size,
          height: size,
          animationDuration: `${fall}s, ${2.5 + rnd() * 3}s`,
          animationDelay: `${-rnd() * fall}s, ${-rnd() * 3}s`,
          opacity: 0.55 + rnd() * 0.35,
          '--spin': `${(rnd() > 0.5 ? 1 : -1) * (180 + Math.round(rnd() * 360))}deg`,
        } as React.CSSProperties,
      };
    });
  }, [season]);
  return (
    <div className="season-fx" aria-hidden>
      {flakes.map((f) => (
        <i key={f.key} style={f.style} />
      ))}
    </div>
  );
}
