# API统一管理使用说明

## 概述

所有API端点已统一管理在 `src/api/index.js` 文件中，按功能模块分类组织。

## 使用方式

### 1. 导入API模块

```javascript
// 导入整个API对象
import api from '@/api'

// 或按需导入特定模块
import { parkingAdminApi, lprsApi, userApi } from '@/api'
```

### 2. 调用API

```javascript
// 示例：获取入场用户列表
import { parkingAdminApi } from '@/api'

const initUserList = async () => {
  try {
    const res = await parkingAdminApi.getEntryUsers({
      pageNum: 1,
      pageSize: 10
    })
    
    if (res.data.code === 200) {
      const result = res.data.data || res.data
      // 处理数据
    }
  } catch (error) {
    console.error('获取失败:', error)
  }
}
```

## API模块分类

### 1. userApi - 用户相关API
- `login(params)` - 登录
- `getCaptcha()` - 获取验证码
- `getUserInfo()` - 获取用户信息
- `searchUsers(params)` - 搜索用户
- `saveUser(params)` - 保存用户
- `deleteUser(id)` - 删除用户
- `updateUserStatus(params)` - 修改用户状态
- `resetPassword(id)` - 重置密码
- `grantRole(params)` - 分配角色
- `updatePassword(params)` - 修改密码
- `uploadAvatar(formData)` - 上传头像
- `uploadImage(formData)` - 上传图片

### 2. roleApi - 角色相关API
- `searchRoles(params)` - 搜索角色
- `getAllRoles()` - 获取所有角色
- `saveRole(params)` - 保存角色
- `deleteRole(id)` - 删除角色
- `grantMenus(params)` - 分配菜单权限
- `getRoleMenus(id)` - 获取角色的菜单权限

### 3. menuApi - 菜单相关API
- `getMenuTree()` - 获取菜单树
- `getMenuDetail(id)` - 获取菜单详情
- `saveMenu(params)` - 保存菜单
- `deleteMenu(id)` - 删除菜单

### 4. lprsApi - 车牌识别相关API
- `uploadCarImage(formData)` - 上传车辆图片
- `recognize(params)` - 识别车牌
- `getHistory(params)` - 获取识别历史记录

### 5. parkingUserApi - 停车场用户端API
- `getParkingLots()` - 获取停车场列表
- `registerVehicle(params)` - 注册车辆
- `getMyVehicles()` - 获取我的车辆列表
- `updateVehicle(params)` - 更新车辆信息
- `deleteVehicle(params)` - 删除车辆
- `pay(params)` - 支付
- `getParkingRecords(params)` - 获取停车记录列表
- `getPaymentRecords(params)` - 获取支付记录列表

### 6. parkingAdminApi - 停车场管理员API
- `getRecords(params)` - 获取停车记录列表
- `getPayments(params)` - 获取付费记录列表
- `getEntryUsers(params)` - 获取入场用户列表
- `getUserDetail(params)` - 获取用户详情
- `getCameras(params)` - 监控摄像头列表
- `createCamera(params)` - 创建监控摄像头
- `updateCamera(params)` - 更新监控摄像头
- `deleteCamera(params)` - 删除监控摄像头
- `startMonitoring(params)` - 启动监控
- `stopMonitoring(params)` - 停止监控
- `getMonitoringRecords(params)` - 获取监控记录列表

### 7. parkingSuperApi - 停车场超级管理员API
- `createParkingLot(params)` - 创建停车场
- `getParkingLots(params)` - 获取停车场列表
- `assignAdmin(params)` - 分配管理员
- `getStatistics(params)` - 获取统计数据

## 迁移指南

### 旧方式（不推荐）
```javascript
import requestUtil from '@/utils/request'

const res = await requestUtil.post('parking/admin/records', params)
```

### 新方式（推荐）
```javascript
import { parkingAdminApi } from '@/api'

const res = await parkingAdminApi.getRecords(params)
```

## 优势

1. **统一管理**：所有API端点集中在一个文件中，方便维护
2. **类型提示**：IDE可以提供更好的代码补全和类型检查
3. **易于修改**：API路径变更只需修改一处
4. **代码可读性**：语义化的方法名，代码更易理解
5. **避免硬编码**：不再在组件中硬编码API路径

## 注意事项

1. 所有API方法返回Promise，需要使用async/await或.then()处理
2. 响应格式统一为：`{ code: 200, msg: '...', data: {...} }`
3. 错误处理已在request.js中统一处理，但建议在组件中也要处理业务错误
4. 文件上传使用`fileUpload`方法，会自动设置正确的Content-Type

