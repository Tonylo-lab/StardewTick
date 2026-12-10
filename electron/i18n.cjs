'use strict';
/**
 * 主进程极简双语支持（与渲染进程 src/renderer/lib/i18n.ts 通过 app:set-language IPC 同步）。
 */
let lang = 'zh';

function setLang(l) {
  lang = l === 'en' ? 'en' : 'zh';
}

function getLang() {
  return lang;
}

function L(zh, en) {
  return lang === 'en' ? en : zh;
}

module.exports = { setLang, getLang, L };
