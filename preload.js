const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
    // Property 1: Your existing tab channel
    onOpenNewTab: (callback) => ipcRenderer.on('open-new-tab', (event, url) => callback(url)),
    
    // Property 2: Your brand new download channel (separated by a comma)
    onDownloadStatus: (callback) => ipcRenderer.on('download-status', (event, data) => callback(data)),

    fetchNewsNative: () => ipcRenderer.invoke('fetch-news-native')
})