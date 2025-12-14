<template>
  <div class="app-container">
    <el-card>
      <template #header>
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <span>我的车辆</span>
          <el-button type="primary" @click="handleDialogValue" @mousedown="handleDialogValue" style="z-index: 10; position: relative; cursor: pointer;">添加车辆</el-button>
        </div>
      </template>

      <el-table
        :data="tableData"
        stripe
        style="width: 100%"
        v-loading="loading"
      >
        <el-table-column prop="plate_number" label="车牌号" width="150" align="center"/>
        <el-table-column prop="vehicle_type" label="车辆类型" width="120" align="center"/>
        <el-table-column prop="brand" label="品牌" width="120" align="center"/>
        <el-table-column prop="color" label="颜色" width="100" align="center"/>
        <el-table-column prop="create_time" label="注册时间" width="180" align="center"/>
        <el-table-column prop="action" label="操作" width="200" fixed="right" align="center">
          <template v-slot="scope">
            <el-button type="primary" size="small" @click="handleEdit(scope.row)">编辑</el-button>
            <el-popconfirm title="确定要删除这辆车吗？" @confirm="handleDelete(scope.row.id)">
              <template #reference>
                <el-button type="danger" size="small">删除</el-button>
              </template>
            </el-popconfirm>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <!-- 添加/编辑车辆对话框 -->
    <el-dialog
      v-model="dialogVisible"
      :title="dialogTitle"
      width="500px"
    >
      <el-form :model="form" label-width="100px">
        <el-form-item label="车牌号" required>
          <el-input 
            v-model="form.plate_number" 
            placeholder="请输入车牌号"
            :disabled="!!form.id"
          />
        </el-form-item>
        <el-form-item label="车辆类型">
          <el-select v-model="form.vehicle_type" placeholder="请选择车辆类型" style="width: 100%">
            <el-option label="小型车" value="小型车"/>
            <el-option label="中型车" value="中型车"/>
            <el-option label="大型车" value="大型车"/>
          </el-select>
        </el-form-item>
        <el-form-item label="品牌">
          <el-input v-model="form.brand" placeholder="请输入品牌"/>
        </el-form-item>
        <el-form-item label="颜色">
          <el-input v-model="form.color" placeholder="请输入颜色"/>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSave">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { parkingUserApi } from '@/api'
import { ElMessage } from 'element-plus'

const tableData = ref([])
const loading = ref(false)
const dialogVisible = ref(false)
const dialogTitle = ref('添加车辆')
const form = ref({
  id: null,
  plate_number: '',
  vehicle_type: '小型车',
  brand: '',
  color: ''
})

const initVehicleList = async () => {
  loading.value = true
  try {
    const res = await parkingUserApi.getMyVehicles()
    if (res.data.code === 200) {
      tableData.value = res.data.data || []
    } else {
      ElMessage.error(res.data.msg || '获取车辆列表失败')
      tableData.value = []
    }
  } catch (error) {
    console.error('获取车辆列表失败:', error)
    ElMessage.error('获取车辆列表失败，请稍后重试')
    tableData.value = []
  } finally {
    loading.value = false
  }
}

const handleDialogValue = () => {
  console.log('handleDialogValue 被调用')
  try {
    form.value = {
      id: null,
      plate_number: '',
      vehicle_type: '小型车',
      brand: '',
      color: ''
    }
    dialogTitle.value = '添加车辆'
    dialogVisible.value = true
    console.log('dialogVisible:', dialogVisible.value)
    console.log('form.value:', form.value)
  } catch (error) {
    console.error('handleDialogValue 错误:', error)
  }
}

const handleEdit = (row) => {
  form.value = {
    id: row.id,
    plate_number: row.plate_number,
    vehicle_type: row.vehicle_type,
    brand: row.brand || '',
    color: row.color || ''
  }
  dialogTitle.value = '编辑车辆'
  dialogVisible.value = true
}

const handleSave = async () => {
  if (!form.value.plate_number) {
    ElMessage.warning('请输入车牌号')
    return
  }

  try {
    let res
    if (form.value.id) {
      res = await parkingUserApi.updateVehicle(form.value)
    } else {
      res = await parkingUserApi.registerVehicle(form.value)
    }

    if (res.data.code === 200) {
      ElMessage.success(res.data.msg || '保存成功')
      dialogVisible.value = false
      // 延迟一下再刷新，确保后端数据已保存
      setTimeout(() => {
        initVehicleList()
      }, 100)
    } else {
      ElMessage.error(res.data.msg || '保存失败')
    }
  } catch (error) {
    console.error('保存失败:', error)
    ElMessage.error('保存失败，请稍后重试')
  }
}

const handleDelete = async (id) => {
  try {
    const res = await parkingUserApi.deleteVehicle({ id })
    if (res.data.code === 200) {
      ElMessage.success('删除成功')
      initVehicleList()
    } else {
      ElMessage.error(res.data.msg || '删除失败')
    }
  } catch (error) {
    console.error('删除失败:', error)
    ElMessage.error('删除失败，请稍后重试')
  }
}

onMounted(() => {
  initVehicleList()
})
</script>

<style lang="scss" scoped>
.app-container {
  padding: 20px;
}
</style>

