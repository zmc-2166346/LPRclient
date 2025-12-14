/**
 * API统一管理
 * 集中管理所有API端点，方便维护和修改
 */
import requestUtil from '@/utils/request'

// ==================== 用户相关API ====================
export const userApi = {
  // 登录
  login: (params) => requestUtil.post('user/login', params),
  
  // 获取验证码
  getCaptcha: () => requestUtil.get('user/captcha'),
  
  // 获取用户信息
  getUserInfo: () => requestUtil.get('user/info'),
  
  // 搜索用户
  searchUsers: (params) => requestUtil.post('user/search', params),
  
  // 保存用户（新增/修改）
  saveUser: (params) => requestUtil.post('user/save', params),
  
  // 删除用户
  deleteUser: (id) => requestUtil.del(`user/delete?id=${id}`),
  
  // 批量删除用户
  batchDeleteUsers: (ids) => requestUtil.post('user/batchDelete', { ids }),
  
  // 修改用户状态
  updateUserStatus: (params) => requestUtil.post('user/status', params),
  
  // 重置密码
  resetPassword: (id) => requestUtil.get(`user/resetPassword?id=${id}`),
  
  // 分配角色
  grantRole: (params) => requestUtil.post('user/grantRole', params),
  
  // 修改密码
  updatePassword: (params) => requestUtil.post('user/updatePwd', params),
  
  // 上传头像
  uploadAvatar: (formData) => requestUtil.fileUpload('user/avatar', formData),
  
  // 上传图片
  uploadImage: (formData) => requestUtil.fileUpload('user/image', formData)
}

// ==================== 角色相关API ====================
export const roleApi = {
  // 搜索角色
  searchRoles: (params) => requestUtil.post('role/search', params),
  
  // 获取所有角色
  getAllRoles: () => requestUtil.get('role/listAll'),
  
  // 保存角色（新增/修改）
  saveRole: (params) => requestUtil.post('role/save', params),
  
  // 删除角色
  deleteRole: (id) => requestUtil.del(`role/delete?id=${id}`),
  
  // 批量删除角色
  batchDeleteRoles: (ids) => requestUtil.post('role/batchDelete', { ids }),
  
  // 分配菜单权限
  grantMenus: (params) => requestUtil.post('role/grant', params),
  
  // 获取角色的菜单权限
  getRoleMenus: (id) => requestUtil.get(`role/menus?id=${id}`)
}

// ==================== 菜单相关API ====================
export const menuApi = {
  // 获取菜单树
  getMenuTree: () => requestUtil.get('menu/treeList'),
  
  // 获取菜单详情
  getMenuDetail: (id) => requestUtil.get(`menu/action?id=${id}`),
  
  // 保存菜单（新增/修改）
  saveMenu: (params) => requestUtil.post('menu/save', params),
  
  // 删除菜单
  deleteMenu: (id) => requestUtil.del(`menu/action?id=${id}`)
}

// ==================== 车牌识别相关API ====================
export const lprsApi = {
  // 上传车辆图片
  uploadCarImage: (formData) => {
    // 使用fileUpload方法处理multipart/form-data
    return requestUtil.fileUpload('lprs/uploadCarImage', formData)
  },
  
  // 识别车牌（通过已上传的文件名）
  recognize: (params) => requestUtil.post('lprs/recognize', params),
  
  // 识别车牌（通过base64图片数据）
  recognizeFromBase64: (params) => requestUtil.post('lprs/recognize-base64', params),
  
  // 获取识别历史记录
  getHistory: (params) => requestUtil.post('lprs/list', params),
  
  // 获取任务状态
  getTaskStatus: (taskId) => requestUtil.post('lprs/task/status', { task_id: taskId })
}

// ==================== 停车场用户端API ====================
export const parkingUserApi = {
  // 获取停车场列表
  getParkingLots: () => requestUtil.post('parking/parking-lots/list/', {}),
  
  // 注册车辆
  registerVehicle: (params) => requestUtil.post('parking/vehicle/register/', params),
  
  // 获取我的车辆列表
  getMyVehicles: () => requestUtil.post('parking/vehicle/list/', {}),
  
  // 更新车辆信息
  updateVehicle: (params) => requestUtil.post('parking/vehicle/update/', params),
  
  // 删除车辆
  deleteVehicle: (params) => requestUtil.post('parking/vehicle/delete/', params),
  
  
  // 支付
  pay: (params) => requestUtil.post('payment/payment/pay/', params),
  
  // 获取停车记录列表
  getParkingRecords: (params) => requestUtil.post('parking/record/list/', params),
  
  // 获取支付记录列表
  getPaymentRecords: (params) => requestUtil.post('payment/payment/list/', params),
  
  // 检查所有未支付订单
  checkAllUnpaidOrders: () => requestUtil.post('payment/unpaid-order/check/', {})
}

// ==================== 停车场管理员API ====================
export const parkingAdminApi = {
  // 获取管理员管理的停车场列表
  getParkingLots: (params) => requestUtil.post('parking/admin/parking-lots/list/', params),
  
  
  // 获取停车记录列表
  getRecords: (params) => requestUtil.post('parking/admin/records/list/', params),
  
  // 获取付费记录列表
  getPayments: (params) => requestUtil.post('payment/admin/payments/list/', params),
  
  // 获取入场用户列表
  getEntryUsers: (params) => requestUtil.post('parking/admin/entry-users/', params),
  
  // 获取用户详情
  getUserDetail: (params) => requestUtil.post('parking/admin/user/detail/', params),
  
  // 监控摄像头列表
  getCameras: (params) => requestUtil.post('monitoring/camera/list/', params),
  
  // 创建监控摄像头
  createCamera: (params) => requestUtil.post('monitoring/camera/create/', params),
  
  // 更新监控摄像头
  updateCamera: (params) => requestUtil.post('monitoring/camera/update/', params),
  
  // 删除监控摄像头
  deleteCamera: (params) => requestUtil.post('monitoring/camera/delete/', params),
  
  // 启动监控
  startMonitoring: (params) => requestUtil.post('monitoring/monitoring/start/', params),
  
  // 停止监控
  stopMonitoring: (params) => requestUtil.post('monitoring/monitoring/stop/', params),
  
  // 获取监控记录列表
  getMonitoringRecords: (params) => requestUtil.post('monitoring/records/list/', params),
  
  // 创建监控记录（保存识别结果）
  createMonitoringRecord: (params) => requestUtil.post('monitoring/records/record/create/', params),
  
  
  // 视频回放列表查询
  getVideoPlaybackList: (params) => requestUtil.post('monitoring/video/playback/list/', params),
  
  
  // 基于摄像头的自动进出场处理
  autoEntryExit: (params) => requestUtil.post('parking/auto-entry-exit/entry-exit/', params),
  
  // 手动录入入场记录
  manualEntry: (params) => requestUtil.post('parking/manual-entry/entry/', params)
}

// ==================== 停车场超级管理员API ====================
export const parkingSuperApi = {
  // 创建停车场
  createParkingLot: (params) => requestUtil.post('parking/super/parking-lot/create/', params),
  
  // 获取停车场列表
  getParkingLots: (params) => requestUtil.post('parking/super/parking-lot/parking-lots/', params),
  
  // 分配管理员
  assignAdmin: (params) => requestUtil.post('parking/super/admin/assign-admin/', params),
  
  // 获取统计数据（兼容路由：parking/super/statistics/list/ 仍然可用）
  getStatistics: (params) => requestUtil.post('payment/super/statistics/list/', params)
}

// ==================== 导出所有API ====================
export default {
  userApi,
  roleApi,
  menuApi,
  lprsApi,
  parkingUserApi,
  parkingAdminApi,
  parkingSuperApi
}

