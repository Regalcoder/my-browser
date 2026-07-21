const { ipcRenderer } = require('electron')

// Listen for mouse down presses anywhere inside the guest webpage DOM
window.addEventListener('mousedown', () => {
  // sendToHost sends a message straight to the parent <webview> element in renderer_4.js
  ipcRenderer.sendToHost('webview-left-click')
})