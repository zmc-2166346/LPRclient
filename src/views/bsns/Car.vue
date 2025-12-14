<template>
  <el-form
      ref="formRef"
      :model="form"
      label-width="100px"
      style="text-align: center;padding-bottom:10px"
  >
    <el-upload
        name="car"
        :headers="headers"
        class="car-uploader"
        :action="getServerUrl()+'lprs/uploadCarImage'"
        :show-file-list="false"
        :on-success="handleSuccess"
        :on-error="handleError"
        :before-upload="beforeAvatarUpload"
    >
      <img v-if="imageUrl" :src="imageUrl" class="car"/>
      <el-icon v-else class="car-uploader-icon">
        <Plus/>
      </el-icon>
    </el-upload>
    <br/>
    <el-button @click="handleConfirm"  size="large" type="primary">识别车牌</el-button>
    <div style="padding: 20px"><strong><span style="font-size: 20px;">识别结果：</span><span style="font-size: 20px; color: red;">{{carNo}}</span></strong></div>
    <div style="padding: 10px" v-if="carNo">
      <el-button @click="handleManualEntry" size="large" type="success">手动录入入场</el-button>
    </div>
  </el-form>

  <!-- 手动录入入场对话框 -->
  <el-dialog
    v-model="entryDialogVisible"
    title="手动录入入场信息"
    width="600px"
    :close-on-click-modal="false"
  >
    <el-form
      ref="entryFormRef"
      :model="entryForm"
      :rules="entryFormRules"
      label-width="120px"
    >
      <el-form-item label="车牌号" prop="plate_number">
        <el-input v-model="entryForm.plate_number" placeholder="请输入车牌号" />
      </el-form-item>
      <el-form-item label="停车场" prop="parking_lot_id">
        <el-select 
          v-model="entryForm.parking_lot_id" 
          placeholder="请选择停车场" 
          style="width: 100%"
          filterable
        >
          <el-option
            v-for="lot in parkingLots"
            :key="lot.id"
            :label="lot.name"
            :value="lot.id"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="车主姓名" prop="owner_name">
        <el-input v-model="entryForm.owner_name" placeholder="请输入车主姓名" />
      </el-form-item>
      <el-form-item label="车主电话" prop="owner_phone">
        <el-input v-model="entryForm.owner_phone" placeholder="请输入车主电话（可选）" />
      </el-form-item>
      <el-form-item label="车辆类型">
        <el-select v-model="entryForm.vehicle_type" placeholder="请选择车辆类型" style="width: 100%">
          <el-option label="小型车" value="小型车" />
          <el-option label="中型车" value="中型车" />
          <el-option label="大型车" value="大型车" />
        </el-select>
      </el-form-item>
      <el-form-item label="品牌">
        <el-input v-model="entryForm.brand" placeholder="请输入品牌（可选）" />
      </el-form-item>
      <el-form-item label="颜色">
        <el-input v-model="entryForm.color" placeholder="请输入颜色（可选）" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="entryDialogVisible = false">取消</el-button>
      <el-button type="primary" @click="confirmManualEntry" :loading="submitting">
        确认录入
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup>

import {ref, onMounted} from "vue";
import requestUtil, {getServerUrl} from "@/utils/request";
import {ElMessage} from 'element-plus'
import {Plus} from '@element-plus/icons-vue'
import { parkingUserApi } from '@/api'

const headers = ref({
  Authorization: window.sessionStorage.getItem('token')
})

const form = ref({
  id: -1,
  car: ''
})

const formRef = ref(null)

const imageUrl = ref("")

const carNo=ref("")

// 手动录入相关
const entryDialogVisible = ref(false)
const entryFormRef = ref(null)
const submitting = ref(false)
const parkingLots = ref([])

const entryForm = ref({
  plate_number: '',
  parking_lot_id: null,
  owner_name: '',
  owner_phone: '',
  vehicle_type: '小型车',
  brand: '',
  color: ''
})

const entryFormRules = {
  plate_number: [
    { required: true, message: '请输入车牌号', trigger: 'blur' }
  ],
  parking_lot_id: [
    { required: true, message: '请选择停车场', trigger: 'change' }
  ],
  owner_name: [
    { required: true, message: '请输入车主姓名', trigger: 'blur' }
  ]
}

const handleSuccess = (res) => {
  // el-upload 的 on-success 回调接收的 res 是响应数据
  // 统一响应格式：res.data.data.title 或 res.data.title
  const title = res?.data?.data?.title || res?.data?.title || res?.title
  if (title) {
    imageUrl.value = getServerUrl() + 'media/images/' + title
    form.value.car = title
    ElMessage.success('图片上传成功')
  } else {
    console.error('上传响应格式错误:', res)
    ElMessage.error('上传失败，请重试')
  }
}

const handleError = (error) => {
  console.error('上传失败:', error)
  ElMessage.error('图片上传失败，请重试')
}

const handleConfirm=async () => {
  // 检查是否已上传图片
  if (!form.value.car) {
    ElMessage.warning('请先上传车辆图片');
    return;
  }
  
  try {
    // 只发送需要的字段
    let result = await requestUtil.post("lprs/recognize", {
      car: form.value.car
    });
    let data = result.data;
    if (data.code == 200) {
      // 统一响应格式：data.data.result
      carNo.value = data.data?.result || data.result || ''
      ElMessage.success(data.msg || '识别完成')
    } else {
      ElMessage.error(data.msg || data.errorInfo || '识别失败');
    }
  } catch (error) {
    console.error('识别失败:', error);
    ElMessage.error('识别失败，请稍后重试');
  }
}


const beforeAvatarUpload = (file) => {
  const isJPG = file.type === 'image/jpeg'
  const isLt2M = file.size / 1024 / 1024 < 2

  if (!isJPG) {
    ElMessage.error('图片必须是jpg格式')
  }
  if (!isLt2M) {
    ElMessage.error('图片大小不能超过2M!')
  }
  return isJPG && isLt2M
}

// 获取停车场列表
const initParkingLots = async () => {
  try {
    const res = await parkingUserApi.getParkingLots({
      pageNum: 1,
      pageSize: 100
    })
    if (res.data.code === 200) {
      const result = res.data.data || {}
      parkingLots.value = result.data || []
    }
  } catch (error) {
    console.error('获取停车场列表失败:', error)
  }
}

// 打开手动录入对话框
const handleManualEntry = () => {
  if (!carNo.value) {
    ElMessage.warning('请先识别车牌')
    return
  }
  if (!form.value.car) {
    ElMessage.warning('请先上传车辆图片')
    return
  }
  
  // 填充表单
  entryForm.value.plate_number = carNo.value
  entryForm.value.parking_lot_id = null
  entryForm.value.owner_name = ''
  entryForm.value.owner_phone = ''
  entryForm.value.vehicle_type = '小型车'
  entryForm.value.brand = ''
  entryForm.value.color = ''
  
  entryDialogVisible.value = true
}

// 确认手动录入
const confirmManualEntry = async () => {
  if (!entryFormRef.value) {
    return
  }
  
  await entryFormRef.value.validate(async (valid) => {
    if (!valid) {
      return
    }
    
    submitting.value = true
    try {
      const res = await requestUtil.post('parking/manual-entry/entry/', {
        plate_number: entryForm.value.plate_number,
        parking_lot_id: entryForm.value.parking_lot_id,
        entry_image: form.value.car,  // 使用上传的图片文件名
        owner_name: entryForm.value.owner_name,
        owner_phone: entryForm.value.owner_phone || '',
        vehicle_type: entryForm.value.vehicle_type,
        brand: entryForm.value.brand || '',
        color: entryForm.value.color || ''
      })
      
      if (res.data.code === 200) {
        ElMessage.success('入场记录创建成功')
        entryDialogVisible.value = false
        // 清空识别结果，准备下次识别
        carNo.value = ''
        form.value.car = ''
        imageUrl.value = ''
      } else {
        ElMessage.error(res.data.msg || '创建入场记录失败')
      }
    } catch (error) {
      console.error('创建入场记录失败:', error)
      ElMessage.error('创建入场记录失败，请稍后重试')
    } finally {
      submitting.value = false
    }
  })
}

onMounted(() => {
  initParkingLots()
})

</script>

<style>

.car-uploader .el-upload {
  border: 1px dashed #d9d9d9;
  border-radius: 6px;
  cursor: pointer;
  position: relative;
  overflow: hidden;
  width: 500px;
  height: 500px;
}

.car-uploader .el-upload  img{
  width: 500px;
  height: 500px;
}

.car-uploader .el-upload:hover {
  border-color: #409eff;
}

.el-icon.car-uploader-icon {
  font-size: 28px;
  color: #8c939d;
  width: 178px;
  height: 178px;
  text-align: center;
}

.car {
  width: 120px;
  height: 120px;
  display: block;
}


</style>