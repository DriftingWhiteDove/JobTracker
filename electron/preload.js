const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
  // Applications
  getApplications: (filters) => ipcRenderer.invoke('db:getApplications', filters),
  getApplication: (id) => ipcRenderer.invoke('db:getApplication', id),
  createApplication: (data) => ipcRenderer.invoke('db:createApplication', data),
  updateApplication: (id, data) => ipcRenderer.invoke('db:updateApplication', id, data),
  deleteApplication: (id) => ipcRenderer.invoke('db:deleteApplication', id),
  updateStatus: (id, status) => ipcRenderer.invoke('db:updateStatus', id, status),

  // Interviews
  createInterview: (data) => ipcRenderer.invoke('db:createInterview', data),
  updateInterview: (id, data) => ipcRenderer.invoke('db:updateInterview', id, data),
  deleteInterview: (id) => ipcRenderer.invoke('db:deleteInterview', id),

  // Tasks
  createTask: (data) => ipcRenderer.invoke('db:createTask', data),
  updateTask: (id, data) => ipcRenderer.invoke('db:updateTask', id, data),
  deleteTask: (id) => ipcRenderer.invoke('db:deleteTask', id),
  toggleTask: (id, completed) => ipcRenderer.invoke('db:toggleTask', id, completed),

  // Stats
  getStats: () => ipcRenderer.invoke('db:getStats'),
  getFunnelData: () => ipcRenderer.invoke('db:getFunnelData'),
  getTimelineData: () => ipcRenderer.invoke('db:getTimelineData'),
  getChannelData: () => ipcRenderer.invoke('db:getChannelData'),
  getUpcomingTasks: () => ipcRenderer.invoke('db:getUpcomingTasks'),
  getRecentActivity: () => ipcRenderer.invoke('db:getRecentActivity'),

  // Export / Import
  exportAll: () => ipcRenderer.invoke('db:exportAll'),
  importAll: (data) => ipcRenderer.invoke('db:importAll', data),

  // Kanban
  getInterviewStatus: () => ipcRenderer.invoke('db:getInterviewStatus'),

  // Seed
  seedSampleData: () => ipcRenderer.invoke('db:seedData'),

  // Resumes
  getResumes: () => ipcRenderer.invoke('db:getResumes'),
  getResume: (id) => ipcRenderer.invoke('db:getResume', id),
  createResume: (data) => ipcRenderer.invoke('db:createResume', data),
  updateResume: (id, data) => ipcRenderer.invoke('db:updateResume', id, data),
  deleteResume: (id) => ipcRenderer.invoke('db:deleteResume', id),

  // File dialogs
  selectPdf: () => ipcRenderer.invoke('dialog:selectPdf'),
  openPdf: (filePath) => ipcRenderer.invoke('shell:openPdf', filePath)
})
