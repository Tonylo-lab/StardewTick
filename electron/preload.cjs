'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pelican', {
  isElectron: true,
  market: {
    search: (keyword, exchange) => ipcRenderer.invoke('market:search', keyword, exchange),
    quotes: (secids) => ipcRenderer.invoke('market:quotes', secids),
    trends: (secid) => ipcRenderer.invoke('market:trends', secid),
    kline: (secid, period, limit) => ipcRenderer.invoke('market:kline', secid, period, limit),
    setSource: (source) => ipcRenderer.invoke('market:set-source', source),
    earnings: (items) => ipcRenderer.invoke('calendar:earnings', items),
  },
  win: {
    minimize: () => ipcRenderer.send('win:minimize'),
    toggleMaximize: () => ipcRenderer.send('win:toggle-maximize'),
    close: () => ipcRenderer.send('win:close'),
    setMini: (mini) => ipcRenderer.invoke('win:set-mini', !!mini),
    setAlwaysOnTop: (on) => ipcRenderer.invoke('win:always-on-top', !!on),
    setZoom: (factor) => ipcRenderer.send('win:set-zoom', Number(factor)),
  },
  setLanguage: (lang) => ipcRenderer.send('app:set-language', lang),
  openExternal: (url) => ipcRenderer.send('open-external', url),
});
