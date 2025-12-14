<template>
  <div class="app-container">
    <el-loading v-if="loading" text="加载用户信息中..."></el-loading>
    <el-row v-else :gutter="20">
      <el-col :span="6">
        <el-card class="box-card">
               <template v-slot:header>
                 <div class="clearfix">
                   <span>个人信息</span>
                 </div>
               </template>
               <div>
                  <div class="text-center">
                     <avatar :user="currentUser"/>
                  </div>
                  <ul class="list-group list-group-striped">
                     <li class="list-group-item">
                        用户名称
                        <div class="pull-right">{{currentUser.username || '-'}}</div>
                     </li>
                     <li class="list-group-item">
                        手机号码
                        <div class="pull-right">{{currentUser.phonenumber || '-'}}</div>
                     </li>
                     <li class="list-group-item">
                        用户邮箱
                        <div class="pull-right">{{currentUser.email || '-'}}</div>
                     </li>
                     <li class="list-group-item">
                        所属角色
                        <div class="pull-right">{{currentUser.roles || '-'}}</div>
                     </li>
                     <li class="list-group-item">
                        创建日期
                        <div class="pull-right">{{currentUser.create_time || currentUser.login_date || '-'}}</div>
                     </li>
                  </ul>
               </div>
            </el-card>
      </el-col>
      <el-col :span="18">
         <el-card>
               <template v-slot:header>
                 <div class="clearfix">
                   <span>基本资料</span>
                 </div>
               </template>
               <el-tabs v-model="activeTab">
                  <el-tab-pane label="基本资料" name="userinfo">
                      <userInfo :user="currentUser"/>
                  </el-tab-pane>
                  <el-tab-pane label="修改密码" name="resetPwd">
                      <resetPwd :user="currentUser"/>
                  </el-tab-pane>
               </el-tabs>
            </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>

import avatar from './avatar.vue'
import userInfo from './userInfo.vue'
import resetPwd from './resetPwd.vue'
import { ref, onMounted } from 'vue'
import store from '@/store'
import requestUtil from '@/utils/request'
import { ElMessage } from 'element-plus'
import router from '@/router'

const currentUser = ref({
  username: '',
  phonenumber: '',
  email: '',
  roles: '',
  login_date: '',
  avatar: 'default.jpg'
})

const activeTab = ref("userinfo")
const loading = ref(false)

// 从后端获取用户信息
const fetchUserInfo = async () => {
  loading.value = true
  try {
    const result = await requestUtil.get("user/info")
    const data = result.data
    
    if (data && data.code == 200) {
      // 如果返回的是完整的用户信息
      if (data.user) {
        currentUser.value = { ...data.user }
        // 更新 store
        store.commit("SET_USERINFO", currentUser.value)
      } else if (data.data && data.data.user_id) {
        // 如果返回的是 token payload，需要根据 user_id 获取完整用户信息
        const userId = data.data.user_id
        const actionResult = await requestUtil.get(`user/action?id=${userId}`)
        
        if (actionResult.data && actionResult.data.code == 200) {
          const userData = actionResult.data.user
          // 获取用户角色
          const roles = store.getters.GET_USERINFO?.roles || ''
          currentUser.value = {
            ...userData,
            roles: roles
          }
          
          // 更新 store
          store.commit("SET_USERINFO", currentUser.value)
        }
      }
    } else {
      ElMessage.error(data?.info || "获取用户信息失败")
    }
  } catch (error) {
    console.error("获取用户信息失败:", error)
    ElMessage.error("获取用户信息失败，请重新登录")
    // 如果获取失败，跳转到登录页
    setTimeout(() => {
      router.push('/login')
    }, 1500)
  } finally {
    loading.value = false
  }
}

// 监听 store 中的用户信息变化
const updateUserInfo = () => {
  const storedUser = store.getters.GET_USERINFO
  if (storedUser && (storedUser.id || storedUser.username)) {
    currentUser.value = { ...currentUser.value, ...storedUser }
  }
}

onMounted(() => {
  // 初始化用户信息（先从 store 获取）
  const storedUser = store.getters.GET_USERINFO
  if (storedUser && (storedUser.id || storedUser.username)) {
    currentUser.value = { ...storedUser }
  }
  
  // 从后端获取最新用户信息
  fetchUserInfo()
})

</script>

<style lang="scss" scoped>

  .list-group-striped>.list-group-item {
    border-left: 0;
    border-right: 0;
    border-radius: 0;
    padding-left: 0;
    padding-right: 0;
  }

  .list-group-item {
    border-bottom: 1px solid #e7eaec;
    border-top: 1px solid #e7eaec;
    margin-bottom: -1px;
    padding: 11px 0;
    font-size: 13px;
  }

  .pull-right{
    float: right!important;
  }

  ::v-deep .el-card__body{
    height:230px;
  }

  ::v-deep .box-card{
    height:450px;
  }

</style>