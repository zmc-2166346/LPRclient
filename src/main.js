import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import store from './store'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import '@/assets/styles/border.css'
import '@/assets/styles/reset.css'
import '@/styles/table.scss'

// 路由权限控制
import '@/router/permission.js'

// 国际化中文
import zhCn from 'element-plus/es/locale/lang/zh-cn'

// 导入 SvgIcon 组件
import SvgIcon from '@/components/SvgIcon/index.vue'

const app = createApp(App)

// 注册 Element Plus（只注册一次）
app.use(ElementPlus, {
  locale: zhCn,
})

// 注册全局组件
app.component('svg-icon', SvgIcon)

// 注册路由和状态管理
app.use(store)
app.use(router)

// 挂载应用
app.mount('#app')