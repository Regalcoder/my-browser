const { app, BrowserWindow, ipcMain, dialog } = require('electron')
const path = require('path')

const { autoUpdater } = require('electron-updater')


// 📍 ADD THIS BLOCK HERE:
autoUpdater.autoDownload = true

function checkForUpdates() {
    // Only check for updates when running in a packaged build
    if (!app.isPackaged) return
    autoUpdater.checkForUpdatesAndNotify()
}

// Keep a reference to the main window globally so our webview listener can access it
let win;

function createWindow () {  
    win = new BrowserWindow({
        width: 1200,
        height: 800,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            webviewTag: true, // Allows <webview> usage
            preload: path.join(__dirname, 'preload.js')
        }
    })

    win.loadFile('index.html')

    // Intercept and manage file downloads
    win.webContents.session.on('will-download', (event, item, webContents) => {
        // Automatically save to the user's default Downloads folder without prompting
        // (You can change this behavior later if you want a "Save As" popup)
        
        const fileName = item.getFilename();
        const totalBytes = item.getTotalBytes();

        // Listen for data chunks coming in
        item.on('updated', (event, state) => {
            if (state === 'interrupted') {
                win.webContents.send('download-status', { fileName, state: 'interrupted' });
            } else if (state === 'progressing') {
                if (totalBytes > 0) {
                    const receivedBytes = item.getReceivedBytes();
                    // Calculate percentage
                    const progress = (receivedBytes / totalBytes) * 100;
                    
                    // Send progress to renderer.js
                    win.webContents.send('download-status', {
                        fileName,
                        state: 'progressing',
                        progress: Math.round(progress)
                    });
                }
            }
        });

        // Listen for when the file is completely done
        item.once('done', (event, state) => {
            win.webContents.send('download-status', {
                fileName,
                state: state === 'completed' ? 'completed' : 'failed'
            });
        });
    });
}

// Intercept all web contents created across the entire app (including webviews)
app.on('web-contents-created', (event, wc) => {
    // Check if the content is actually an embedded <webview> tag
    if (wc.getType() === 'webview') {
        
        // Intercept window.open() or target="_blank" coming from INSIDE the webview
        wc.setWindowOpenHandler((details) => {
            if (win && details.url) {
                // Send the URL straight down to renderer.js to create a tab
                win.webContents.send('open-new-tab', details.url)
            }
            
            // Hard deny Electron's native engine from spinning up a separate OS window
            return { action: 'deny' }
        })
    }
})

app.whenReady().then(() => {
    createWindow()

    checkForUpdates()
})

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit()
    }
})

// Listen for the news request from renderer.js and fetch it natively via Node.js
ipcMain.handle('fetch-news-native', async () => {
    const apiKey = '7177a39b9cf64fa980c885ee3723e782'
    const targetUrl = `https://newsapi.org/v2/top-headlines?country=us&pageSize=10&apiKey=${apiKey}`
    
    try {
        const response = await fetch(targetUrl)
        if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status}`)
        }
        const data = await response.json()
        return { success: true, data }
    } catch (error) {
        return { success: false, error: error.message }
    }
})

autoUpdater.on('update-available', () => {
    console.log('New update found. Downloading in background...')
})

autoUpdater.on('update-downloaded', (info) => {
    dialog.showMessageBox({
        type: 'info',
        title: 'Update Ready',
        message: `A new version (${info.version}) of Aether Browser is ready. Restart now to apply updates?`,
        buttons: ['Restart Now', 'Later']
    }).then((result) => {
        if (result.response === 0) {
            autoUpdater.quitAndInstall()
        }
    })
})

autoUpdater.on('error', (err) => {
    console.error('Auto-updater error:', err)
})