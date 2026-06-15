const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron')
const path = require('path')
const fs = require('fs')
const Database = require('./database')

const db = new Database()

let mainWindow = null

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 600,
    title: '求职投递管理',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL)
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }
}

// ─── IPC Handlers ───

function registerIpcHandlers() {
  // Applications
  ipcMain.handle('db:getApplications', async (_, filters) => db.getApplications(filters))
  ipcMain.handle('db:getApplication', async (_, id) => db.getApplication(id))
  ipcMain.handle('db:createApplication', async (_, data) => db.createApplication(data))
  ipcMain.handle('db:updateApplication', async (_, id, data) => db.updateApplication(id, data))
  ipcMain.handle('db:deleteApplication', async (_, id) => db.deleteApplication(id))
  ipcMain.handle('db:updateStatus', async (_, id, status) => db.updateStatus(id, status))

  // Interviews
  ipcMain.handle('db:createInterview', async (_, data) => db.createInterview(data))
  ipcMain.handle('db:updateInterview', async (_, id, data) => db.updateInterview(id, data))
  ipcMain.handle('db:deleteInterview', async (_, id) => db.deleteInterview(id))

  // Tasks
  ipcMain.handle('db:createTask', async (_, data) => db.createTask(data))
  ipcMain.handle('db:updateTask', async (_, id, data) => db.updateTask(id, data))
  ipcMain.handle('db:deleteTask', async (_, id) => db.deleteTask(id))
  ipcMain.handle('db:toggleTask', async (_, id, completed) => db.toggleTask(id, completed))

  // Stats
  ipcMain.handle('db:getStats', async () => db.getStats())
  ipcMain.handle('db:getFunnelData', async () => db.getFunnelData())
  ipcMain.handle('db:getTimelineData', async () => db.getTimelineData())
  ipcMain.handle('db:getChannelData', async () => db.getChannelData())
  ipcMain.handle('db:getUpcomingTasks', async () => db.getUpcomingTasks())
  ipcMain.handle('db:getRecentActivity', async () => db.getRecentActivity())

  // Kanban
  ipcMain.handle('db:getInterviewStatus', async () => db.getApplicationsWithInterviewStatus())

  // Resumes
  ipcMain.handle('db:getResumes', async () => db.getResumes())
  ipcMain.handle('db:getResume', async (_, id) => db.getResume(id))
  ipcMain.handle('db:createResume', async (_, data) => db.createResume(data))
  ipcMain.handle('db:updateResume', async (_, id, data) => db.updateResume(id, data))
  ipcMain.handle('db:deleteResume', async (_, id) => db.deleteResume(id))

  // Export / Import
  ipcMain.handle('db:exportAll', async () => db.exportAll())
  ipcMain.handle('db:importAll', async (_, data) => db.importAll(data))

  // Seed
  ipcMain.handle('db:seedData', async () => db.seedSampleData())

  // File dialogs
  ipcMain.handle('dialog:selectPdf', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: '选择简历PDF文件',
      filters: [{ name: 'PDF 文件', extensions: ['pdf'] }],
      properties: ['openFile']
    })
    if (result.canceled || result.filePaths.length === 0) return null

    const srcPath = result.filePaths[0]
    const srcName = path.basename(srcPath)

    // Copy to data/resumes/ directory
    const targetDir = path.join(__dirname, '..', 'data', 'resumes')
    if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true })

    const uniqueName = Date.now() + '_' + srcName
    const destPath = path.join(targetDir, uniqueName)
    fs.copyFileSync(srcPath, destPath)

    return { file_name: srcName, file_path: destPath }
  })

  ipcMain.handle('shell:openPdf', async (_, filePath) => {
    if (!filePath || !fs.existsSync(filePath)) return false
    shell.openPath(filePath)
    return true
  })
}

app.whenReady().then(async () => {
  await db.init()
  registerIpcHandlers()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  db.save()
  if (process.platform !== 'darwin') app.quit()
})
