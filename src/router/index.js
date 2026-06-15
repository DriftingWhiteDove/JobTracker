import { createRouter, createWebHashHistory } from 'vue-router'
import Dashboard from '../views/Dashboard.vue'
import Kanban from '../views/Kanban.vue'
import Table from '../views/Table.vue'
import Detail from '../views/Detail.vue'
import Edit from '../views/Edit.vue'
import Stats from '../views/Stats.vue'
import Resume from '../views/Resume.vue'

const routes = [
  { path: '/', name: 'Dashboard', component: Dashboard },
  { path: '/kanban', name: 'Kanban', component: Kanban },
  { path: '/table', name: 'Table', component: Table },
  { path: '/detail/:id', name: 'Detail', component: Detail },
  { path: '/edit/:id?', name: 'Edit', component: Edit },
  { path: '/stats', name: 'Stats', component: Stats },
  { path: '/resume', name: 'Resume', component: Resume }
]

export default createRouter({
  history: createWebHashHistory(),
  routes
})
