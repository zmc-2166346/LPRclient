<template>
  <div class="app-container">
    <el-card>
      <template #header>
        <span>手动录入入场记录</span>
      </template>

      <el-form
        ref="formRef"
        :model="form"
        :rules="formRules"
        label-width="120px"
        style="max-width: 800px"
      >
        <el-form-item label="车牌号" prop="plate_number">
          <el-input 
            v-model="form.plate_number" 
            placeholder="请输入车牌号（如：津A12345）" 
            style="width: 300px"
            clearable
          />
        </el-form-item>

        <el-form-item label="停车场" v-if="currentParkingLot">
          <el-input 
            :value="currentParkingLot.name" 
            disabled
            style="width: 300px"
          />
        </el-form-item>

        <el-form-item label="车主姓名" prop="owner_name">
          <el-input 
            v-model="form.owner_name" 
            placeholder="请输入车主姓名" 
            style="width: 300px"
            clearable
          />
        </el-form-item>

        <el-form-item label="车主电话" prop="owner_phone">
          <el-input 
            v-model="form.owner_phone" 
            placeholder="请输入车主电话（可选）" 
            style="width: 300px"
            clearable
          />
        </el-form-item>

        <el-form-item label="车辆类型" prop="vehicle_type">
          <el-select 
            v-model="form.vehicle_type" 
            placeholder="请选择车辆类型" 
            style="width: 300px"
          >
            <el-option label="小型车" value="小型车" />
            <el-option label="中型车" value="中型车" />
            <el-option label="大型车" value="大型车" />
          </el-select>
        </el-form-item>

        <el-form-item label="品牌">
          <el-input 
            v-model="form.brand" 
            placeholder="请输入品牌（可选）" 
            style="width: 300px"
            clearable
          />
        </el-form-item>

        <el-form-item label="颜色">
          <el-input 
            v-model="form.color" 
            placeholder="请输入颜色（可选）" 
            style="width: 300px"
            clearable
          />
        </el-form-item>

        <el-form-item>
          <el-button type="primary" @click="handleSubmit" :loading="submitting">
            确认录入
          </el-button>
          <el-button @click="handleReset">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { parkingAdminApi } from '@/api'
import { ElMessage } from 'element-plus'
import requestUtil from '@/utils/request'

const formRef = ref(null)
const submitting = ref(false)
const parkingLots = ref([])
const currentParkingLot = ref(null)

const form = ref({
  plate_number: '',
  parking_lot_id: null,
  owner_name: '',
  owner_phone: '',
  vehicle_type: '小型车',
  brand: '',
  color: ''
})

const formRules = {
  plate_number: [
    { required: true, message: '请输入车牌号', trigger: 'blur' },
    { pattern: /^[京津沪渝冀豫云辽黑湘皖鲁新苏浙赣鄂桂甘晋蒙陕吉闽贵粤青藏川宁琼使领][A-Z][0-9A-Z]{5,6}$/, message: '请输入正确的车牌号格式', trigger: 'blur' }
  ],
  owner_name: [
    { required: true, message: '请输入车主姓名', trigger: 'blur' }
  ],
  vehicle_type: [
    { required: true, message: '请选择车辆类型', trigger: 'change' }
  ]
}

// 获取当前管理员管理的停车场列表
const initParkingLots = async () => {
  try {
    const res = await parkingAdminApi.getParkingLots({
      pageNum: 1,
      pageSize: 100
    })
    console.log('获取停车场列表响应:', res.data) // 调试日志
    if (res.data.code === 200) {
      // 后端直接返回数组，不是 { data: [...] } 格式
      parkingLots.value = res.data.data || []
      console.log('解析后的停车场列表:', parkingLots.value) // 调试日志
      
      // 自动关联当前管理员管理的停车场
      if (parkingLots.value.length > 0) {
        // 如果只有一个停车场，自动使用它
        // 如果有多个停车场，使用第一个
        currentParkingLot.value = parkingLots.value[0]
        form.value.parking_lot_id = currentParkingLot.value.id
        console.log('自动关联停车场:', currentParkingLot.value) // 调试日志
      } else {
        ElMessage.warning('您没有管理的停车场，无法录入入场记录')
      }
    } else {
      console.error('获取停车场列表失败，响应码:', res.data.code, '消息:', res.data.msg)
      ElMessage.error(res.data.msg || '获取停车场列表失败')
    }
  } catch (error) {
    console.error('获取停车场列表失败:', error)
    ElMessage.error('获取停车场列表失败')
  }
}

// 提交表单
const handleSubmit = async () => {
  if (!formRef.value) {
    return
  }

  // 检查停车场是否已设置
  if (!form.value.parking_lot_id || !currentParkingLot.value) {
    ElMessage.error('无法获取停车场信息，请刷新页面重试')
    return
  }

  await formRef.value.validate(async (valid) => {
    if (!valid) {
      return
    }

    submitting.value = true
    try {
      const res = await requestUtil.post('parking/manual-entry/entry/', {
        plate_number: form.value.plate_number,
        parking_lot_id: form.value.parking_lot_id,
        entry_image: '',  // 手动录入不需要图片
        owner_name: form.value.owner_name,
        owner_phone: form.value.owner_phone || '',
        vehicle_type: form.value.vehicle_type,
        brand: form.value.brand || '',
        color: form.value.color || ''
      })

      if (res.data.code === 200) {
        ElMessage.success('入场记录创建成功')
        handleReset()
      } else {
        ElMessage.error(res.data.msg || '创建入场记录失败')
      }
    } catch (error) {
      console.error('创建入场记录失败:', error)
      
      // 检查是否是车辆已入场但未出场的错误
      let errorMsg = '创建入场记录失败，请稍后重试'
      
      if (error.response && error.response.data) {
        const data = error.response.data
        // 处理错误信息可能是字符串或数组的情况
        let msg = ''
        if (Array.isArray(data.msg)) {
          msg = data.msg[0] || ''
        } else {
          msg = data.msg || data.message || ''
        }
        
        // 检查是否包含车辆已入场的错误信息
        if (msg.includes('该车辆已在停车场') || msg.includes('请先完成出场') || msg.includes('入场未出场')) {
          // 提取停车场名称和入场时间
          const parkingLotMatch = msg.match(/停车场【([^】]+)】/)
          const entryTimeMatch = msg.match(/入场时间：([^，]+)/)
          
          const parkingLotName = parkingLotMatch ? parkingLotMatch[1] : ''
          const entryTime = entryTimeMatch ? entryTimeMatch[1] : ''
          
          // 构建友好的提示信息
          if (parkingLotName && entryTime) {
            errorMsg = `该车辆已在停车场【${parkingLotName}】中，入场时间：${entryTime}，请先完成出场后再入场`
          } else if (parkingLotName) {
            errorMsg = `该车辆已在停车场【${parkingLotName}】中，请先完成出场后再入场`
          } else {
            errorMsg = '该车辆已入场但未出场，请先完成出场后再入场'
          }
          
          // 使用警告提示而不是错误提示，因为这是业务逻辑提示
          ElMessage.warning(errorMsg)
          return
        } else if (msg) {
          // 其他错误信息直接显示
          errorMsg = Array.isArray(msg) ? msg[0] : msg
        }
      }
      
      ElMessage.error(errorMsg)
    } finally {
      submitting.value = false
    }
  })
}

// 重置表单
const handleReset = () => {
  if (formRef.value) {
    formRef.value.resetFields()
    form.value = {
      plate_number: '',
      parking_lot_id: currentParkingLot.value?.id || null,
      owner_name: '',
      owner_phone: '',
      vehicle_type: '小型车',
      brand: '',
      color: ''
    }
  }
}

onMounted(() => {
  initParkingLots()
})
</script>

<style lang="scss" scoped>
.app-container {
  padding: 20px;
}
</style>

