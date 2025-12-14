// 路由守卫实现（Vite 兼容）
import store from "@/store";
import router from "@/router/index";

router.beforeEach((to, from, next)=>{
    try {
        let token=sessionStorage.getItem("token")
        let hasRoutes=store.state.hasRoutes;
        
        // 安全解析 menuList
        let menuList = null
        try {
            const menuListStr = sessionStorage.getItem("menuList")
            if (menuListStr) {
                menuList = JSON.parse(menuListStr)
            }
        } catch (e) {
            console.warn("Failed to parse menuList:", e)
            menuList = null
        }
        
        const whiteList=['/login'] // 白名单
        
        // 如果有 token，说明已登录
        if(token){
        // 如果还没有绑定路由，且有菜单列表，则绑定路由
        if(!hasRoutes){
            if(menuList && Array.isArray(menuList) && menuList.length > 0){
                console.log('[Vite Router] 开始绑定路由，菜单数量:', menuList.length)
                bindRoute(menuList);
                store.commit("SET_ROUTES_STATE",true)
                // 使用 setTimeout 确保路由绑定完成后再导航，避免警告
                setTimeout(() => {
                    next({ ...to, replace: true })
                }, 0)
            } else {
                console.warn('[Vite Router] 菜单列表为空，无法绑定路由')
                store.commit("SET_ROUTES_STATE",true)
                next();
            }
        } else {
            // 如果路由已加载，检查目标路由是否存在
            // 如果路由不存在，且路由在菜单中，则重新绑定路由
            if (menuList && Array.isArray(menuList) && menuList.length > 0) {
                // 先检查路由是否已绑定（通过尝试解析）
                let routeExists = false
                try {
                    const resolved = router.resolve(to.path)
                    // 检查路由是否有效（有名称且不是404）
                    routeExists = resolved && resolved.name !== null && resolved.name !== undefined && resolved.name !== '404'
                } catch (e) {
                    routeExists = false
                }
                
                // 如果路由不存在，检查是否在菜单中
                if (!routeExists) {
                    // 检查目标路由是否在菜单中
                    const routeInMenu = menuList.some(menu => 
                        menu.children && Array.isArray(menu.children) && 
                        menu.children.some(child => child && child.path === to.path)
                    )
                    
                    if (routeInMenu) {
                        // 路由在菜单中但未绑定，重新绑定所有路由
                        console.log(`[Vite Router] 路由 ${to.path} 在菜单中但未绑定，重新绑定路由`)
                        bindRoute(menuList)
                        // 使用 nextTick 确保路由绑定完成后再导航
                        setTimeout(() => {
                            next({ ...to, replace: true })
                        }, 0)
                        return
                    }
                }
            }
            next()
        }
        }else{
            // 没有 token，需要登录
            if(whiteList.includes(to.path)){
                next(); // 放行登录页
            }else{
                next("/login") // 跳转登录页面
            }
        }
    } catch (error) {
        console.error('[Router Guard] Error in beforeEach:', error)
        // 如果出错，尝试跳转到登录页
        if (to.path !== '/login') {
            next("/login")
        } else {
            next()
        }
    }
})

// 动态绑定路由
const bindRoute=(menuList)=>{
    if(!menuList || !Array.isArray(menuList)) {
        console.warn('[Vite Router] menuList is not valid:', menuList)
        return
    }
    
    let boundCount = 0
    menuList.forEach(menu=>{
        if(menu && menu.children && Array.isArray(menu.children)){
            menu.children.forEach(m=>{
                let route=menuToRoute(m,menu.name);
                if(route){
                    router.addRoute('Layout', route)
                    boundCount++
                    if (import.meta.env.DEV) {
                        console.log(`[Vite Router] Route bound: ${route.path} -> ${route.name}`)
                    }
                }
            })
        }
    })
    
    if (import.meta.env.DEV) {
        console.log(`[Vite Router] Total routes bound: ${boundCount}`)
    }
}

// 使用 import.meta.glob 预加载所有视图组件（Vite 兼容方式）
// eager: false 表示懒加载，返回异步导入函数
// 使用相对路径确保 Vite 可以正确解析（从 router 目录到 views 目录）
const viewModules = import.meta.glob('../views/**/*.vue', { eager: false })

// 创建路径映射：将菜单组件路径（如 "sys/role/index"）映射到实际的文件路径
const componentPathMap = new Map()

// 初始化路径映射表
Object.keys(viewModules).forEach(filePath => {
    // 从完整路径中提取相对路径
    // 例如：../views/sys/role/index.vue -> sys/role/index
    const relativePath = filePath
        .replace(/^\.\.\/views\//, '')
        .replace(/\.vue$/, '')
        .toLowerCase()
    
    // 存储导入函数（这些函数已经是异步导入函数，可以直接使用）
    componentPathMap.set(relativePath, viewModules[filePath])
    
    // 同时存储不带 /index 的版本（例如：sys/role/index -> 同时存储 sys/role）
    if (relativePath.endsWith('/index')) {
        const pathWithoutIndex = relativePath.replace(/\/index$/, '')
        componentPathMap.set(pathWithoutIndex, viewModules[filePath])
    }
})

// 调试：打印所有可用的组件路径（仅在开发环境）
if (import.meta.env.DEV) {
    console.log('[Vite Router] Available component paths:', Array.from(componentPathMap.keys()))
    console.log('[Vite Router] View modules sample:', Object.keys(viewModules).slice(0, 5))
}

// 菜单转成路由
const menuToRoute = (menu,parentName) => {
    if (!menu.component) {
        return null
    }
    
    // 规范化组件路径（移除可能的路径分隔符和文件扩展名）
    let componentPath = menu.component
        .replace(/\\/g, '/')           // 统一使用正斜杠
        .replace(/^\/+/, '')           // 移除开头的斜杠
        .replace(/\.vue$/, '')         // 移除 .vue 扩展名
        .toLowerCase()                 // 转换为小写以匹配 componentPathMap
    
    if (import.meta.env.DEV) {
        console.log(`[Vite Router] Looking for component: "${menu.component}" -> normalized: "${componentPath}"`)
    }
    
    // 从映射表中获取组件加载函数（先尝试精确匹配）
    let componentLoader = componentPathMap.get(componentPath)
    
    // 如果精确匹配失败，尝试多种变体
    if (!componentLoader) {
        // 尝试不带 /index 后缀
        const pathWithoutIndex = componentPath.replace(/\/index$/, '')
        if (pathWithoutIndex !== componentPath) {
            componentLoader = componentPathMap.get(pathWithoutIndex)
            if (componentLoader && import.meta.env.DEV) {
                console.log(`[Vite Router] Matched without /index: ${componentPath} -> ${pathWithoutIndex}`)
            }
        }
        
        // 如果还是找不到，尝试添加 /index 后缀
        if (!componentLoader && !componentPath.endsWith('/index')) {
            componentLoader = componentPathMap.get(componentPath + '/index')
            if (componentLoader && import.meta.env.DEV) {
                console.log(`[Vite Router] Matched with /index: ${componentPath} -> ${componentPath}/index`)
            }
        }
        
        // 最后尝试在所有路径中搜索（模糊匹配）
        if (!componentLoader) {
            for (const [key, loader] of componentPathMap.entries()) {
                // 检查是否以组件路径结尾或组件路径以 key 结尾
                if (key.endsWith(componentPath) || componentPath.endsWith(key)) {
                    componentLoader = loader
                    if (import.meta.env.DEV) {
                        console.log(`[Vite Router] Fuzzy matched: ${componentPath} -> ${key}`)
                    }
                    break
                }
            }
        }
    }
    
    if (!componentLoader) {
        console.warn(`[Vite Router] Component not found for: ${menu.component}`, 
            'Normalized:', componentPath,
            'Available components:', Array.from(componentPathMap.keys()))
        return null
    }
    
    // 确保 componentLoader 是一个函数
    if (typeof componentLoader !== 'function') {
        console.error(`[Vite Router] Component loader is not a function for: ${menu.component}`, componentLoader)
        return null
    }
    
    if (import.meta.env.DEV) {
        console.log(`[Vite Router] Route matched: ${menu.path} -> ${menu.component}`)
    }
    
    // 创建路由对象
    // component 使用 import.meta.glob 返回的异步导入函数
    // 这个函数在调用时会返回一个 Promise，Vue Router 会自动处理
    let route = {
        name: menu.name,
        path: menu.path,
        meta: {
            parentName: parentName
        },
        component: componentLoader  // import.meta.glob 返回的异步导入函数，Vite 会自动处理
    }

    return route
}

