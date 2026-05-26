import { app, shell, BrowserWindow, ipcMain, dialog, Notification } from 'electron'
import { join } from 'path'
import { writeFile } from 'fs/promises'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.ico?asset'

function escapeCsvField(value) {
  const text = String(value ?? '')
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`
  }
  return text
}

function historyToCsv(entries) {
  const header = ['Type', 'Task', 'Duration', 'Timestamp']
  const rows = entries.map((entry) =>
    [entry.type, entry.task, entry.duration, entry.timestamp].map(escapeCsvField).join(',')
  )
  return [header.join(','), ...rows].join('\r\n')
}

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 520,
    height: 720,
    minWidth: 420,
    minHeight: 600,
    show: false,
    frame: false,
    backgroundColor: '#FFFFFF',
    icon,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: false,
      backgroundThrottling: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.protocol.focus')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  ipcMain.on('window-minimize', (event) => {
    BrowserWindow.fromWebContents(event.sender)?.minimize()
  })

  ipcMain.on('window-close', (event) => {
    BrowserWindow.fromWebContents(event.sender)?.close()
  })

  ipcMain.handle('session-complete', (event, { title, body }) => {
    const window = BrowserWindow.fromWebContents(event.sender)
    const focused = window?.isFocused() ?? true

    if (!focused && window) {
      window.flashFrame(true)
    }

    if (!focused && Notification.isSupported()) {
      new Notification({
        title,
        body,
        silent: true,
        icon
      }).show()
    }

    return { focused }
  })

  ipcMain.handle('export-history-csv', async (_event, entries) => {
    const { canceled, filePath } = await dialog.showSaveDialog({
      title: 'Export session history',
      defaultPath: `protocol-history-${new Date().toISOString().slice(0, 10)}.csv`,
      filters: [{ name: 'CSV Files', extensions: ['csv'] }]
    })

    if (canceled || !filePath) {
      return { success: false, canceled: true }
    }

    const csv = historyToCsv(entries)
    await writeFile(filePath, csv, 'utf8')
    return { success: true, filePath }
  })

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
