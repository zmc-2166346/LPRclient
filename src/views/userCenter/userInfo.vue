<template>

  <el-form ref="userRef" :model="form" :rules="rules" label-width="100px" >
      <el-form-item label="手机号码：" prop="phonenumber">
         <el-input v-model="form.phonenumber" maxlength="11" />
      </el-form-item>
      <el-form-item label="用户邮箱：" prop="email">
         <el-input v-model="form.email" maxlength="50" />
      </el-form-item>
      <el-form-item>
      <el-button type="primary" @click="handleSubmit">保存</el-button>

      </el-form-item>
   </el-form>

</template>

<script setup>
import {defineEmits, defineProps, ref, watch, onMounted} from "vue";
import requestUtil,{getServerUrl} from "@/utils/request";
import { ElMessage } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import store from "@/store";
import Cookies from "js-cookie";
import {encrypt} from "@/utils/jsencrypt";
import qs from "qs";
import router from "@/router";

const props=defineProps(
    {
      user:{
        type:Object,
        default:()=>null,
        required:false
      }
    }
)

const form=ref({
  id:-1,
  phonenumber:'',
  email:''
})

const userRef=ref(null)

const rules = ref({
  email: [{ required: true, message: "邮箱地址不能为空", trigger: "blur" }, { type: "email", message: "请输入正确的邮箱地址", trigger: ["blur", "change"] }],
  phonenumber: [{ required: true, message: "手机号码不能为空", trigger: "blur" }, { pattern: /^1[3|4|5|6|7|8|9][0-9]\d{8}$/, message: "请输入正确的手机号码", trigger: "blur" }],
});

// 初始化表单数据
const initForm = () => {
  const userData = props.user || store.getters.GET_USERINFO || {}
  if (userData && (userData.id || userData.username)) {
    form.value = {
      id: userData.id || -1,
      phonenumber: userData.phonenumber || '',
      email: userData.email || ''
    }
  }
}

// 监听 props 变化
watch(() => props.user, (newUser) => {
  if (newUser) {
    initForm()
  }
}, { immediate: true, deep: true })

// 初始化
initForm()

// 如果用户信息不完整，尝试从后端获取
onMounted(async () => {
  const userData = props.user || store.getters.GET_USERINFO
  if (!userData || !userData.id) {
    try {
      const result = await requestUtil.get("user/info")
      const data = result.data
      if (data && data.code == 200 && data.user) {
        store.commit("SET_USERINFO", data.user)
        initForm()
      }
    } catch (error) {
      console.error("获取用户信息失败:", error)
    }
  }
})

const handleSubmit=()=>{

  userRef.value.validate(async (valid)=>{
    if(valid) {
      try {
        // 获取完整的用户信息，确保包含所有必要字段
        const currentUserData = props.user || store.getters.GET_USERINFO || {}
        
        // 合并表单数据与现有用户数据
        const saveData = {
          id: form.value.id,
          email: form.value.email || '',
          phonenumber: form.value.phonenumber || '',
          avatar: currentUserData.avatar || 'default.jpg',
          username: currentUserData.username || '',
          status: currentUserData.status || 1
        }
        
        let result = await requestUtil.post("user/save", saveData);
        let data = result.data;
        if (data && data.code == 200) {
          ElMessage.success("执行成功！")
          
          // 更新 store 中的用户信息
          const updatedUser = {
            ...currentUserData,
            ...form.value,
            ...saveData
          }
          store.commit("SET_USERINFO", updatedUser)
          
          // 如果是在父组件中使用，触发更新
          if (props.user) {
            initForm()
          }
        } else {
          ElMessage.error(data?.info || data?.msg || "保存失败")
        }
      } catch (error) {
        console.error("保存用户信息失败:", error)
        ElMessage.error(error.response?.data?.info || error.message || "保存失败，请重试")
      }
    }
  })
}


</script>

<style lang="scss" scoped>

</style>