<template>


    <el-form
        ref="formRef"
        :model="form"
        label-width="100px"
        style="text-align: center;padding-bottom:10px"
    >

      <el-upload
          name="avatar"
          :headers="headers"
          class="avatar-uploader"
          :action="getServerUrl()+'user/uploadImage'"
          :show-file-list="false"
          :on-success="handleAvatarSuccess"
          :on-error="handleAvatarError"
          :before-upload="beforeAvatarUpload"
      >
        <img v-if="imageUrl" :src="imageUrl" class="avatar" />
        <el-icon v-else class="avatar-uploader-icon"><Plus /></el-icon>
      </el-upload>

      <el-button @click="handleConfirm" >确认更换</el-button>

    </el-form>


</template>

<script setup>

import {defineEmits, defineProps, ref, watch} from "vue";
import requestUtil,{getServerUrl} from "@/utils/request";
import { ElMessage } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import store from "@/store";



const props=defineProps(
    {
      user:{
        type:Object,
        default:()=>null,
        required:false
      }
    }
)

const headers=ref({
  Authorization:store.getters.GET_TOKEN
})

const form=ref({
  id:-1,
  avatar:'default.jpg'
})

const formRef=ref(null)

const imageUrl=ref("")

// 初始化表单数据
const initForm = () => {
  const userData = props.user || store.getters.GET_USERINFO || {}
  if (userData && (userData.id || userData.username)) {
    form.value = {
      id: userData.id || -1,
      avatar: userData.avatar || 'default.jpg'
    }
    imageUrl.value = getServerUrl() + 'media/userAvatar/' + form.value.avatar
  } else {
    imageUrl.value = getServerUrl() + 'media/userAvatar/default.jpg'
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

const handleAvatarSuccess=(res)=>{
  // 兼容统一响应格式：res.data.data.title 或 res.data.title 或 res.title
  const title = res?.data?.data?.title || res?.data?.title || res?.title
  if (title) {
    imageUrl.value = getServerUrl() + 'media/userAvatar/' + title
    form.value.avatar = title
    ElMessage.success('头像上传成功')
  } else {
    console.error('上传响应格式错误:', res)
    ElMessage.error('头像上传失败，请重试')
  }
}


const handleAvatarError = (error) => {
  console.error('上传失败:', error)
  ElMessage.error('头像上传失败，请重试')
}

const beforeAvatarUpload = (file) => {
  const isJPG = file.type === 'image/jpeg' || file.type === 'image/png'
  const isLt2M = file.size / 1024 / 1024 < 2

  if (!isJPG) {
    ElMessage.error('图片必须是JPG或PNG格式')
    return false
  }
  if (!isLt2M) {
    ElMessage.error('图片大小不能超过2M!')
    return false
  }
  return true
}

  const handleConfirm=async()=>{

          let result=await requestUtil.post("user/updateAvatar",form.value);
          let data=result.data;
          if(data.code==200){
            ElMessage.success("执行成功！")
            store.commit("SET_USERINFO",form.value)
          }else{
            ElMessage.error(data.errorInfo);
          }

  }

</script>

<style>

.avatar-uploader .el-upload {
  border: 1px dashed #d9d9d9;
  border-radius: 6px;
  cursor: pointer;
  position: relative;
  overflow: hidden;
}
.avatar-uploader .el-upload:hover {
  border-color: #409eff;
}
.el-icon.avatar-uploader-icon {
  font-size: 28px;
  color: #8c939d;
  width: 178px;
  height: 178px;
  text-align: center;
}
.avatar {
  width: 120px;
  height: 120px;
  display: block;
}



</style>