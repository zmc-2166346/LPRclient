import { createRouter, createWebHashHistory } from 'vue-router'

// 静态路由配置（Vite 兼容）
const routes = [
  {
    path: '/',
    name: 'Layout',
    component: () => import('@/layout/index.vue'),
    redirect: '/index',
    children: [
      {
        path: '/index',
        name: '首页',
        component: () => import('@/views/index/index.vue')
      },
      {
        path: '/userCenter',
        name: '个人中心',
        component: () => import('@/views/userCenter/index.vue')
      }
    ]
  },
  {
    path: '/login',
    name: 'login',
    component: () => import('@/views/Login.vue')
  }
]

const router = createRouter({
  history: createWebHashHistory(),
  routes
})



export default router
