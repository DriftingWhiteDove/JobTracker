const initSqlJs = require('sql.js')
const fs = require('fs')
const path = require('path')

const DB_PATH = path.join('D:', 'JobTracker', 'data', 'jobtracker.db')

class Database {
  constructor() {
    this.db = null
    this.SQL = null
    this.initPromise = null
  }

  async init() {
    if (this.initPromise) return this.initPromise
    this.initPromise = this._init()
    return this.initPromise
  }

  async _init() {
    this.SQL = await initSqlJs()

    const dir = path.dirname(DB_PATH)
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }

    if (fs.existsSync(DB_PATH)) {
      const buffer = fs.readFileSync(DB_PATH)
      this.db = new this.SQL.Database(buffer)
    } else {
      this.db = new this.SQL.Database()
      this.createTables()
      this.save()
    }
    return this
  }

  createTables() {
    this.db.run(`
      CREATE TABLE IF NOT EXISTS applications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        company TEXT NOT NULL,
        position TEXT NOT NULL,
        jd_url TEXT DEFAULT '',
        channel TEXT DEFAULT '',
        salary_min REAL DEFAULT 0,
        salary_max REAL DEFAULT 0,
        resume_version TEXT DEFAULT '',
        resume_id INTEGER DEFAULT 0,
        hr_name TEXT DEFAULT '',
        hr_phone TEXT DEFAULT '',
        hr_email TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'pending',
        applied_date TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        notes TEXT DEFAULT '',
        created_at TEXT NOT NULL
      )
    `)
    this.db.run(`
      CREATE TABLE IF NOT EXISTS interviews (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        application_id INTEGER NOT NULL,
        round INTEGER NOT NULL,
        interview_date TEXT NOT NULL,
        interview_mode TEXT DEFAULT '',
        interviewer TEXT DEFAULT '',
        content TEXT DEFAULT '',
        feedback TEXT DEFAULT '',
        rating INTEGER DEFAULT 0,
        created_at TEXT NOT NULL,
        FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE
      )
    `)
    this.db.run(`
      CREATE TABLE IF NOT EXISTS tasks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        application_id INTEGER,
        title TEXT NOT NULL,
        due_date TEXT DEFAULT '',
        completed INTEGER DEFAULT 0,
        type TEXT DEFAULT 'follow_up',
        created_at TEXT NOT NULL,
        FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE
      )
    `)
    this.db.run(`
      CREATE TABLE IF NOT EXISTS resumes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        file_name TEXT DEFAULT '',
        file_path TEXT DEFAULT '',
        version TEXT DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    `)
    // Add resume_id column if upgrading from older version
    const cols = this.db.exec("PRAGMA table_info(applications)")
    const hasResumeId = cols[0] && cols[0].values && cols[0].values.some(r => r[1] === 'resume_id')
    if (!hasResumeId) {
      try { this.db.run("ALTER TABLE applications ADD COLUMN resume_id INTEGER DEFAULT 0") } catch {}
    }
  }

  save() {
    const data = this.db.export()
    fs.writeFileSync(DB_PATH, Buffer.from(data))
  }

  // ─── Applications ───

  getApplications(filters = {}) {
    let sql = 'SELECT * FROM applications'
    const conditions = []
    const params = {}

    if (filters.status && filters.status !== 'all') {
      conditions.push('status = $status')
      params.$status = filters.status
    }
    if (filters.search) {
      conditions.push('(company LIKE $search OR position LIKE $search)')
      params.$search = `%${filters.search}%`
    }
    if (filters.channel) {
      conditions.push('channel = $channel')
      params.$channel = filters.channel
    }

    if (conditions.length > 0) {
      sql += ' WHERE ' + conditions.join(' AND ')
    }
    sql += ' ORDER BY updated_at DESC'

    const stmt = this.db.prepare(sql)
    if (Object.keys(params).length > 0) stmt.bind(params)
    const rows = []
    while (stmt.step()) {
      rows.push(stmt.getAsObject())
    }
    stmt.free()
    return rows
  }

  getApplication(id) {
    const stmt = this.db.prepare('SELECT * FROM applications WHERE id = $id')
    stmt.bind({ $id: id })
    let app = null
    if (stmt.step()) {
      app = stmt.getAsObject()
    }
    stmt.free()
    if (!app) return null

    // Get interviews
    const iStmt = this.db.prepare(
      'SELECT * FROM interviews WHERE application_id = $id ORDER BY interview_date DESC'
    )
    iStmt.bind({ $id: id })
    const interviews = []
    while (iStmt.step()) {
      interviews.push(iStmt.getAsObject())
    }
    iStmt.free()

    // Get tasks
    const tStmt = this.db.prepare(
      'SELECT * FROM tasks WHERE application_id = $id ORDER BY created_at DESC'
    )
    tStmt.bind({ $id: id })
    const tasks = []
    while (tStmt.step()) {
      tasks.push(tStmt.getAsObject())
    }
    tStmt.free()

    // Get resume info
    let resume = null
    if (app.resume_id && app.resume_id > 0) {
      const rStmt = this.db.prepare('SELECT id, name, version, file_path FROM resumes WHERE id = $id')
      rStmt.bind({ $id: app.resume_id })
      if (rStmt.step()) resume = rStmt.getAsObject()
      rStmt.free()
    }

    return { ...app, interviews, tasks, resume }
  }

  createApplication(data) {
    const now = new Date().toISOString().slice(0, 19).replace('T', ' ')
    this.db.run(
      `INSERT INTO applications (company, position, jd_url, channel, salary_min, salary_max,
        resume_version, resume_id, hr_name, hr_phone, hr_email, status, applied_date, notes, updated_at, created_at)
      VALUES ($company, $position, $jd_url, $channel, $salary_min, $salary_max,
        $resume_version, $resume_id, $hr_name, $hr_phone, $hr_email, $status, $applied_date, $notes, $updated_at, $created_at)`,
      {
        $company: data.company,
        $position: data.position,
        $jd_url: data.jd_url || '',
        $channel: data.channel || '',
        $salary_min: data.salary_min || 0,
        $salary_max: data.salary_max || 0,
        $resume_version: data.resume_version || '',
        $resume_id: data.resume_id || 0,
        $hr_name: data.hr_name || '',
        $hr_phone: data.hr_phone || '',
        $hr_email: data.hr_email || '',
        $status: data.status || 'applied',
        $applied_date: data.applied_date || now.slice(0, 10),
        $notes: data.notes || '',
        $updated_at: now,
        $created_at: now
      }
    )
    const id = this.db.exec('SELECT last_insert_rowid() as id')[0].values[0][0]
    this.save()
    return id
  }

  updateApplication(id, data) {
    const now = new Date().toISOString().slice(0, 19).replace('T', ' ')
    const fields = []
    const params = { $id: id }

    const allowed = ['company', 'position', 'jd_url', 'channel', 'salary_min', 'salary_max',
      'resume_version', 'resume_id', 'hr_name', 'hr_phone', 'hr_email', 'status', 'applied_date', 'notes']

    for (const key of allowed) {
      if (data[key] !== undefined) {
        fields.push(`${key} = $${key}`)
        params[`$${key}`] = data[key]
      }
    }
    fields.push('updated_at = $updated_at')
    params.$updated_at = now

    this.db.run(
      `UPDATE applications SET ${fields.join(', ')} WHERE id = $id`,
      params
    )
    this.save()
  }

  updateStatus(id, status) {
    const now = new Date().toISOString().slice(0, 19).replace('T', ' ')
    this.db.run(
      'UPDATE applications SET status = $status, updated_at = $updated_at WHERE id = $id',
      { $id: id, $status: status, $updated_at: now }
    )
    this.save()
  }

  deleteApplication(id) {
    this.db.run('DELETE FROM interviews WHERE application_id = $id', { $id: id })
    this.db.run('DELETE FROM tasks WHERE application_id = $id', { $id: id })
    this.db.run('DELETE FROM applications WHERE id = $id', { $id: id })
    this.save()
  }

  // ─── Interviews ───

  createInterview(data) {
    const now = new Date().toISOString().slice(0, 19).replace('T', ' ')
    this.db.run(
      `INSERT INTO interviews (application_id, round, interview_date, interview_mode,
        interviewer, content, feedback, rating, created_at)
      VALUES ($application_id, $round, $interview_date, $interview_mode,
        $interviewer, $content, $feedback, $rating, $created_at)`,
      {
        $application_id: data.application_id,
        $round: data.round,
        $interview_date: data.interview_date,
        $interview_mode: data.interview_mode || '',
        $interviewer: data.interviewer || '',
        $content: data.content || '',
        $feedback: data.feedback || '',
        $rating: data.rating || 0,
        $created_at: now
      }
    )
    // Update application status and timestamp
    this.db.run(
      'UPDATE applications SET status = $status, updated_at = $updated_at WHERE id = $id',
      { $id: data.application_id, $status: 'interview', $updated_at: now }
    )
    const id = this.db.exec('SELECT last_insert_rowid() as id')[0].values[0][0]
    this.save()
    return id
  }

  updateInterview(id, data) {
    const fields = []
    const params = { $id: id }
    const allowed = ['round', 'interview_date', 'interview_mode', 'interviewer', 'content', 'feedback', 'rating']
    for (const key of allowed) {
      if (data[key] !== undefined) {
        fields.push(`${key} = $${key}`)
        params[`$${key}`] = data[key]
      }
    }
    if (fields.length > 0) {
      this.db.run(`UPDATE interviews SET ${fields.join(', ')} WHERE id = $id`, params)
      this.save()
    }
  }

  deleteInterview(id) {
    this.db.run('DELETE FROM interviews WHERE id = $id', { $id: id })
    this.save()
  }

  // ─── Tasks ───

  createTask(data) {
    const now = new Date().toISOString().slice(0, 19).replace('T', ' ')
    this.db.run(
      `INSERT INTO tasks (application_id, title, due_date, completed, type, created_at)
      VALUES ($application_id, $title, $due_date, $completed, $type, $created_at)`,
      {
        $application_id: data.application_id || null,
        $title: data.title,
        $due_date: data.due_date || '',
        $completed: data.completed || 0,
        $type: data.type || 'follow_up',
        $created_at: now
      }
    )
    const id = this.db.exec('SELECT last_insert_rowid() as id')[0].values[0][0]
    this.save()
    return id
  }

  updateTask(id, data) {
    const fields = []
    const params = { $id: id }
    const allowed = ['title', 'due_date', 'completed', 'type']
    for (const key of allowed) {
      if (data[key] !== undefined) {
        fields.push(`${key} = $${key}`)
        params[`$${key}`] = data[key]
      }
    }
    if (fields.length > 0) {
      this.db.run(`UPDATE tasks SET ${fields.join(', ')} WHERE id = $id`, params)
      this.save()
    }
  }

  toggleTask(id, completed) {
    this.db.run('UPDATE tasks SET completed = $completed WHERE id = $id', { $id: id, $completed: completed ? 1 : 0 })
    this.save()
  }

  deleteTask(id) {
    this.db.run('DELETE FROM tasks WHERE id = $id', { $id: id })
    this.save()
  }

  // ─── Stats ───

  getStats() {
    const total = this.db.exec('SELECT COUNT(*) as c FROM applications')[0].values[0][0]
    const byStatus = {}
    const statusStmt = this.db.prepare('SELECT status, COUNT(*) as c FROM applications GROUP BY status')
    while (statusStmt.step()) {
      const row = statusStmt.getAsObject()
      byStatus[row.status] = row.c
    }
    statusStmt.free()

    const interviews = this.db.exec('SELECT COUNT(*) as c FROM interviews')[0].values[0][0]
    const offers = byStatus['offer'] || 0
    const rejected = byStatus['rejected'] || 0

    return {
      total,
      byStatus,
      interviews,
      interviewRate: total > 0 ? Math.round((interviews / total) * 100) : 0,
      offerRate: total > 0 ? Math.round((offers / total) * 100) : 0,
      rejectRate: total > 0 ? Math.round((rejected / total) * 100) : 0
    }
  }

  getFunnelData() {
    const total = this.db.exec('SELECT COUNT(*) as c FROM applications')[0].values[0][0]
    const screening = this.db.exec(
      "SELECT COUNT(*) as c FROM applications WHERE status IN ('screening', 'interview', 'offer')"
    )[0].values[0][0]
    const interview = this.db.exec(
      "SELECT COUNT(*) as c FROM applications WHERE status IN ('interview', 'offer')"
    )[0].values[0][0]
    const offer = this.db.exec(
      "SELECT COUNT(*) as c FROM applications WHERE status = 'offer'"
    )[0].values[0][0]

    return [
      { name: '投递', value: total },
      { name: '简历通过', value: screening },
      { name: '面试', value: interview },
      { name: 'Offer', value: offer }
    ]
  }

  getTimelineData() {
    const rows = this.db.exec(
      "SELECT applied_date, COUNT(*) as c FROM applications GROUP BY applied_date ORDER BY applied_date"
    )
    if (!rows || rows.length === 0 || !rows[0].values) return []
    return rows[0].values.map(r => ({ date: r[0], count: r[1] }))
  }

  getChannelData() {
    const rows = this.db.exec(
      "SELECT channel, COUNT(*) as c FROM applications WHERE channel != '' GROUP BY channel ORDER BY c DESC"
    )
    if (!rows || rows.length === 0 || !rows[0].values) return []
    return rows[0].values.map(r => ({ name: r[0], value: r[1] }))
  }

  getUpcomingTasks() {
    const tStmt = this.db.prepare(
      `SELECT t.*, a.company, a.position
       FROM tasks t JOIN applications a ON t.application_id = a.id
       WHERE t.completed = 0 AND t.due_date != ''
       ORDER BY t.due_date ASC LIMIT 10`
    )
    const tasks = []
    while (tStmt.step()) {
      tasks.push(tStmt.getAsObject())
    }
    tStmt.free()
    return tasks
  }

  getRecentActivity(limit = 10) {
    const rows = this.db.exec(
      `SELECT id, company, position, status, updated_at FROM applications ORDER BY updated_at DESC LIMIT ${limit}`
    )
    if (!rows || rows.length === 0 || !rows[0].values) return []
    return rows[0].values.map(r => ({
      id: r[0], company: r[1], position: r[2], status: r[3], updated_at: r[4]
    }))
  }

  seedSampleData() {
    const count = this.db.exec('SELECT COUNT(*) as c FROM applications')[0].values[0][0]
    if (count > 0) return { skipped: true, reason: 'database already has data' }

    const now = new Date().toISOString().slice(0, 19).replace('T', ' ')
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 19).replace('T', ' ')
    const twoDays = new Date(Date.now() - 2*86400000).toISOString().slice(0, 19).replace('T', ' ')
    const threeDays = new Date(Date.now() - 3*86400000).toISOString().slice(0, 19).replace('T', ' ')

    const samples = [
      { company: '字节跳动', position: '前端开发实习生', channel: 'BOSS直聘', status: 'screening', applied_date: threeDays.slice(0,10), salary_min: 8, salary_max: 12 },
      { company: '阿里巴巴', position: '后端开发实习生', channel: '内推', status: 'interview', applied_date: twoDays.slice(0,10), salary_min: 10, salary_max: 15 },
      { company: '腾讯', position: '全栈开发实习生', channel: '官网', status: 'offer', applied_date: threeDays.slice(0,10), salary_min: 9, salary_max: 14 },
      { company: '美团', position: '测试开发实习生', channel: 'BOSS直聘', status: 'rejected', applied_date: threeDays.slice(0,10), salary_min: 7, salary_max: 10 },
      { company: '小红书', position: 'AI应用开发实习生', channel: '猎聘', status: 'applied', applied_date: yesterday.slice(0,10), salary_min: 8, salary_max: 12 },
      { company: '快手', position: '前端开发实习生', channel: 'BOSS直聘', status: 'pending', applied_date: now.slice(0,10), salary_min: 7, salary_max: 11 },
      { company: '智谱AI', position: 'LLM应用开发实习生', channel: '官网', status: 'screening', applied_date: twoDays.slice(0,10), salary_min: 10, salary_max: 16 },
      { company: '有赞', position: '前端开发实习生', channel: 'BOSS直聘', status: 'applied', applied_date: yesterday.slice(0,10), salary_min: 6, salary_max: 9 },
    ]

    // Create a sample resume
    this.db.run(
      `INSERT INTO resumes (name, file_name, file_path, version, created_at, updated_at)
      VALUES ($name, '', '', 'v2.0', $now, $now)`,
      {
        $name: '通用后端开发简历',
        $now: now
      }
    )
    const resumeId = this.db.exec('SELECT last_insert_rowid() as id')[0].values[0][0]

    for (let i = 0; i < samples.length; i++) {
      const app = samples[i]
      this.db.run(
        `INSERT INTO applications (company, position, jd_url, channel, salary_min, salary_max,
          resume_version, resume_id, hr_name, hr_phone, hr_email, status, applied_date, notes, updated_at, created_at)
        VALUES ($company, $position, '', $channel, $salary_min, $salary_max,
          $resume_version, $resume_id, '', '', '', $status, $applied_date, '', $now, $now)`,
        { $company: app.company, $position: app.position, $channel: app.channel,
          $salary_min: app.salary_min, $salary_max: app.salary_max,
          $resume_version: i < 4 ? '通用后端开发简历 (v2.0)' : '',
          $resume_id: i < 4 ? resumeId : 0,
          $status: app.status, $applied_date: app.applied_date, $now: now }
      )
    }

    // Add an interview for 阿里巴巴
    const aliId = this.db.exec("SELECT id FROM applications WHERE company='阿里巴巴' LIMIT 1")[0].values[0][0]
    this.db.run(
      `INSERT INTO interviews (application_id, round, interview_date, interview_mode, interviewer, content, feedback, rating, created_at)
      VALUES ($id, 1, $date, '视频', '张工', '自我介绍、项目经历、基础算法', '技术基础扎实，沟通良好', 4, $now)`,
      { $id: aliId, $date: yesterday.slice(0,10), $now: now }
    )

    // Add tasks
    this.db.run(
      `INSERT INTO tasks (application_id, title, due_date, completed, type, created_at)
      VALUES ($id, '跟进字节跳动面试结果', $date, 0, 'follow_up', $now)`,
      { $id: this.db.exec("SELECT id FROM applications WHERE company='字节跳动' LIMIT 1")[0].values[0][0],
        $date: new Date(Date.now() + 86400000).toISOString().slice(0,10), $now: now }
    )
    this.db.run(
      `INSERT INTO tasks (application_id, title, due_date, completed, type, created_at)
      VALUES ($id, '准备快手简历投递', '', 0, 'other', $now)`,
      { $id: this.db.exec("SELECT id FROM applications WHERE company='快手' LIMIT 1")[0].values[0][0], $now: now }
    )

    this.save()
    return { skipped: false, count: samples.length }
  }

  getApplicationsWithInterviewStatus() {
    const rows = this.db.exec(
      `SELECT a.id, CASE WHEN COUNT(i.id) > 0 THEN 1 ELSE 0 END as has_interview
       FROM applications a LEFT JOIN interviews i ON a.id = i.application_id
       GROUP BY a.id`
    )
    const map = {}
    if (rows && rows.length > 0 && rows[0].values) {
      for (const r of rows[0].values) {
        map[r[0]] = !!r[1]
      }
    }
    return map
  }

  // ─── Resumes ───

  getResumes() {
    const stmt = this.db.prepare('SELECT * FROM resumes ORDER BY updated_at DESC')
    const rows = []
    while (stmt.step()) rows.push(stmt.getAsObject())
    stmt.free()
    return rows
  }

  getResume(id) {
    const stmt = this.db.prepare('SELECT * FROM resumes WHERE id = $id')
    stmt.bind({ $id: id })
    let r = null
    if (stmt.step()) r = stmt.getAsObject()
    stmt.free()
    return r
  }

  createResume(data) {
    const now = new Date().toISOString().slice(0, 19).replace('T', ' ')
    this.db.run(
      `INSERT INTO resumes (name, file_name, file_path, version, created_at, updated_at)
      VALUES ($name, $file_name, $file_path, $version, $created_at, $updated_at)`,
      {
        $name: data.name,
        $file_name: data.file_name || '',
        $file_path: data.file_path || '',
        $version: data.version || 'v1',
        $created_at: now,
        $updated_at: now
      }
    )
    const id = this.db.exec('SELECT last_insert_rowid() as id')[0].values[0][0]
    this.save()
    return id
  }

  updateResume(id, data) {
    const now = new Date().toISOString().slice(0, 19).replace('T', ' ')
    const fields = []
    const params = { $id: id, $updated_at: now }
    const allowed = ['name', 'file_name', 'file_path', 'version']
    for (const key of allowed) {
      if (data[key] !== undefined) {
        fields.push(`${key} = $${key}`)
        params[`$${key}`] = data[key]
      }
    }
    fields.push('updated_at = $updated_at')
    this.db.run(`UPDATE resumes SET ${fields.join(', ')} WHERE id = $id`, params)
    this.save()
  }

  deleteResume(id) {
    // Delete the physical PDF file
    const r = this.getResume(id)
    if (r && r.file_path && fs.existsSync(r.file_path)) {
      try { fs.unlinkSync(r.file_path) } catch {}
    }
    this.db.run('DELETE FROM resumes WHERE id = $id', { $id: id })
    // Unlink from applications
    this.db.run('UPDATE applications SET resume_id = 0, resume_version = \'\' WHERE resume_id = $id', { $id: id })
    this.save()
  }

  // ─── Export / Import ───

  exportAll() {
    const apps = this.db.exec('SELECT * FROM applications ORDER BY id')
    const interviews = this.db.exec('SELECT * FROM interviews ORDER BY id')
    const tasks = this.db.exec('SELECT * FROM tasks ORDER BY id')
    const resumes = this.db.exec('SELECT * FROM resumes ORDER BY id')

    const appColumns = ['id','company','position','jd_url','channel','salary_min','salary_max','resume_version','resume_id','hr_name','hr_phone','hr_email','status','applied_date','updated_at','notes','created_at']
    const ivColumns = ['id','application_id','round','interview_date','interview_mode','interviewer','content','feedback','rating','created_at']
    const taskColumns = ['id','application_id','title','due_date','completed','type','created_at']
    const resumeColumns = ['id','name','file_name','file_path','version','created_at','updated_at']

    const toObjects = (rows, cols) => (rows && rows[0] && rows[0].values || []).map(r => {
      const obj = {}
      cols.forEach((c, i) => { obj[c] = r[i] })
      return obj
    })

    return {
      version: 1,
      exported_at: new Date().toISOString(),
      applications: toObjects(apps, appColumns),
      interviews: toObjects(interviews, ivColumns),
      tasks: toObjects(tasks, taskColumns),
      resumes: toObjects(resumes, resumeColumns)
    }
  }

  importAll(data) {
    if (!data.applications || !data.interviews || !data.tasks) {
      throw new Error('无效的导入文件：缺少 applications/interviews/tasks')
    }

    // Clear existing data
    this.db.run('DELETE FROM tasks')
    this.db.run('DELETE FROM interviews')
    this.db.run('DELETE FROM applications')
    this.db.run('DELETE FROM resumes')

    const now = new Date().toISOString().slice(0, 19).replace('T', ' ')

    for (const app of data.applications) {
      this.db.run(
        `INSERT INTO applications (id, company, position, jd_url, channel, salary_min, salary_max,
          resume_version, resume_id, hr_name, hr_phone, hr_email, status, applied_date, notes, updated_at, created_at)
        VALUES ($id, $company, $position, $jd_url, $channel, $salary_min, $salary_max,
          $resume_version, $resume_id, $hr_name, $hr_phone, $hr_email, $status, $applied_date, $notes, $updated_at, $created_at)`,
        {
          $id: app.id,
          $company: app.company,
          $position: app.position,
          $jd_url: app.jd_url || '',
          $channel: app.channel || '',
          $salary_min: app.salary_min || 0,
          $salary_max: app.salary_max || 0,
          $resume_version: app.resume_version || '',
          $resume_id: app.resume_id || 0,
          $hr_name: app.hr_name || '',
          $hr_phone: app.hr_phone || '',
          $hr_email: app.hr_email || '',
          $status: app.status || 'applied',
          $applied_date: app.applied_date || now.slice(0, 10),
          $notes: app.notes || '',
          $updated_at: app.updated_at || now,
          $created_at: app.created_at || now
        }
      )
    }

    for (const iv of data.interviews) {
      this.db.run(
        `INSERT INTO interviews (id, application_id, round, interview_date, interview_mode,
          interviewer, content, feedback, rating, created_at)
        VALUES ($id, $application_id, $round, $interview_date, $interview_mode,
          $interviewer, $content, $feedback, $rating, $created_at)`,
        {
          $id: iv.id,
          $application_id: iv.application_id,
          $round: iv.round,
          $interview_date: iv.interview_date,
          $interview_mode: iv.interview_mode || '',
          $interviewer: iv.interviewer || '',
          $content: iv.content || '',
          $feedback: iv.feedback || '',
          $rating: iv.rating || 0,
          $created_at: iv.created_at || now
        }
      )
    }

    for (const t of data.tasks) {
      this.db.run(
        `INSERT INTO tasks (id, application_id, title, due_date, completed, type, created_at)
        VALUES ($id, $application_id, $title, $due_date, $completed, $type, $created_at)`,
        {
          $id: t.id,
          $application_id: t.application_id || null,
          $title: t.title,
          $due_date: t.due_date || '',
          $completed: t.completed || 0,
          $type: t.type || 'follow_up',
          $created_at: t.created_at || now
        }
      )
    }

    if (data.resumes) {
      for (const r of data.resumes) {
        this.db.run(
          `INSERT INTO resumes (id, name, file_name, file_path, version, created_at, updated_at)
          VALUES ($id, $name, $file_name, $file_path, $version, $created_at, $updated_at)`,
          {
            $id: r.id,
            $name: r.name,
            $file_name: r.file_name || '',
            $file_path: r.file_path || '',
            $version: r.version || 'v1',
            $created_at: r.created_at || now,
            $updated_at: r.updated_at || now
          }
        )
      }
    }

    this.save()
    return {
      applications: data.applications.length,
      interviews: data.interviews.length,
      tasks: data.tasks.length,
      resumes: data.resumes ? data.resumes.length : 0
    }
  }
}

module.exports = Database
