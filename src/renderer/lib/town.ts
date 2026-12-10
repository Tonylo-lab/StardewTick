/**
 * 鹈鹕镇的居民。公告栏里的每条消息都由一位居民“说”出来。
 * 角色和头像都是原创的（scripts/gen_town_assets.py 生成）。
 */
import mayor from '../assets/img/npc-mayor.png';
import fisher from '../assets/img/npc-fisher.png';
import shopkeeper from '../assets/img/npc-shopkeeper.png';
import granny from '../assets/img/npc-granny.png';
import smith from '../assets/img/npc-smith.png';
import postman from '../assets/img/npc-postman.png';
import chicken from '../assets/img/npc-chicken.png';
import type { BulletinEntry } from '../types';
import { L } from './i18n';

export type NpcId = 'mayor' | 'fisher' | 'shopkeeper' | 'granny' | 'smith' | 'postman' | 'chicken';

export const NPCS: Record<NpcId, { readonly name: string; readonly role: string; img: string }> = {
  mayor: {
    get name() {
      return L('刘镇长', 'Mayor Liu');
    },
    get role() {
      return L('负责开市收市、日程和镇上的大小事', 'Keeps track of market bells, schedules, and town news');
    },
    img: mayor,
  },
  fisher: {
    get name() {
      return L('渔夫老汤', 'Old Tom');
    },
    get role() {
      return L('每天在码头眺望大洋彼岸的美股', 'Watches the US market from the pier across the sea');
    },
    img: fisher,
  },
  shopkeeper: {
    get name() {
      return L('杂货铺阿桃', 'Peach');
    },
    get role() {
      return L('替你打理模拟交易的买卖', 'Runs the general store and settles your paper trades');
    },
    img: shopkeeper,
  },
  granny: {
    get name() {
      return L('邻居林奶奶', 'Granny Lin');
    },
    get role() {
      return L('看你太拼的时候会来劝两句', 'Reminds you to rest when you trade too fast or stay up late');
    },
    img: granny,
  },
  smith: {
    get name() {
      return L('铁匠阿锤', 'Hammer');
    },
    get role() {
      return L('管着镇上的行情线路', 'Maintains the town quote lines and tools');
    },
    img: smith,
  },
  postman: {
    get name() {
      return L('邮差小柚', 'Yuzu');
    },
    get role() {
      return L('送价格提醒的信', 'Delivers your price alert letters');
    },
    img: postman,
  },
  chicken: {
    get name() {
      return L('小鸡', 'Chicken');
    },
    get role() {
      return L('咕', 'Cluck');
    },
    img: chicken,
  },
};

/** 旧消息没有记录是谁说的，按类型找个合适的人 */
export function npcOf(e: BulletinEntry): NpcId {
  if (e.npc && e.npc in NPCS) return e.npc as NpcId;
  switch (e.kind) {
    case 'alert':
      return 'postman';
    case 'trade':
      return 'shopkeeper';
    case 'warn':
      return 'smith';
    default:
      return 'mayor';
  }
}

/** 从几句台词里挑一句（同一天同一事件挑到的是同一句，避免刷新后变来变去） */
export function pick<T>(lines: T[], seed: string): T {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return lines[Math.abs(h) % lines.length];
}
