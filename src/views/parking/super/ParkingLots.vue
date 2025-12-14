<template>
  <div class="app-container">
    <el-card>
      <template #header>
        <div class="card-header">
          <span>停车场管理</span>
          <el-button type="primary" @click="handleDialogValue()">新增停车场</el-button>
        </div>
      </template>

      <el-table
        :data="tableData"
        stripe
        style="width: 100%"
        v-loading="loading"
      >
        <el-table-column prop="id" label="ID" width="80" align="center"/>
        <el-table-column prop="name" label="停车场名称" width="200" align="center"/>
        <el-table-column prop="address" label="地址" width="250"/>
        <el-table-column prop="total_spaces" label="总车位" width="100" align="center"/>
        <el-table-column prop="available_spaces" label="可用车位" width="100" align="center"/>
        <el-table-column prop="hourly_rate" label="每小时费率" width="120" align="center">
          <template v-slot="scope">
            <span>¥{{ scope.row.hourly_rate?.toFixed(2) || '0.00' }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="100" align="center">
          <template v-slot="scope">
            <el-tag :type="scope.row.status === 1 ? 'success' : 'danger'">
              {{ scope.row.status === 1 ? '启用' : '停用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="admin" label="管理员" width="150" align="center">
          <template v-slot="scope">
            <span v-if="scope.row.admin">{{ scope.row.admin.username }}</span>
            <el-tag v-else type="info" size="small">未分配</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="action" label="操作" width="200" fixed="right" align="center">
          <template v-slot="scope">
            <el-button type="primary" size="small" @click="handleAssignAdmin(scope.row)">
              分配管理员
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <el-pagination
        v-model:current-page="queryForm.pageNum"
        v-model:page-size="queryForm.pageSize"
        :page-sizes="[10, 20, 30, 50]"
        layout="total, sizes, prev, pager, next, jumper"
        :total="total"
        @size-change="handleSizeChange"
        @current-change="handleCurrentChange"
        style="margin-top: 20px"
      />
    </el-card>

    <!-- 新增/编辑停车场对话框 -->
    <el-dialog
      v-model="dialogVisible"
      :title="dialogTitle"
      width="600px"
    >
      <el-form :model="form" label-width="120px">
        <el-form-item label="停车场名称" required>
          <el-input v-model="form.name" placeholder="请输入停车场名称"/>
        </el-form-item>
        <el-form-item label="地址" required>
          <el-input v-model="form.address" placeholder="请输入地址"/>
        </el-form-item>
        <el-form-item label="总车位数" required>
          <el-input-number v-model="form.total_spaces" :min="1" :max="10000"/>
        </el-form-item>
        <el-form-item label="每小时费率" required>
          <el-input-number v-model="form.hourly_rate" :min="0" :precision="2" :step="0.1"/>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSave">保存</el-button>
      </template>
    </el-dialog>

    <!-- 分配管理员对话框 -->
    <el-dialog
      v-model="assignDialogVisible"
      title="分配管理员"
      width="500px"
    >
      <el-form label-width="100px">
        <el-form-item label="停车场">
          <el-input :value="currentParkingLot?.name" disabled/>
        </el-form-item>
        <el-form-item label="选择管理员">
          <el-select v-model="selectedAdminId" placeholder="请选择管理员" style="width: 100%">
            <el-option
              v-for="user in adminUsers"
              :key="user.id"
              :label="user.username"
              :value="user.id"
            />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="assignDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleConfirmAssign">确认</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { parkingSuperApi, userApi } from '@/api'
import { ElMessage } from 'element-plus'

const tableData = ref([])
const total = ref(0)
const loading = ref(false)
const dialogVisible = ref(false)
const assignDialogVisible = ref(false)
const dialogTitle = ref('新增停车场')
const currentParkingLot = ref(null)
const selectedAdminId = ref(null)
const adminUsers = ref([])

const queryForm = ref({
  pageNum: 1,
  pageSize: 10
})

const form = ref({
  id: null,
  name: '',
  address: '',
  total_spaces: 0,
  hourly_rate: 0
})

const initParkingLotList = async () => {
  loading.value = true
  try {
    const res = await parkingSuperApi.getParkingLots(queryForm.value)
    const data = res.data
    console.log('停车场列表API响应:', data) // 调试日志
    if (data.code === 200) {
      const result = data.data || {}
      tableData.value = result.data || []
      total.value = result.total || 0
      console.log('解析后的数据:', { list: tableData.value, total: total.value }) // 调试日志
    } else {
      ElMessage.error(data.msg || '获取停车场列表失败')
      tableData.value = []
      total.value = 0
    }
  } catch (error) {
    console.error('获取停车场列表失败:', error)
    ElMessage.error('获取停车场列表失败，请稍后重试')
    tableData.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

const handleDialogValue = () => {
  form.value = {
    id: null,
    name: '',
    address: '',
    total_spaces: 0,
    hourly_rate: 0
  }
  dialogTitle.value = '新增停车场'
  dialogVisible.value = true
}

const handleSave = async () => {
  if (!form.value.name || !form.value.address || !form.value.total_spaces || !form.value.hourly_rate) {
    ElMessage.warning('请填写完整信息')
    return
  }

  try {
    const res = await parkingSuperApi.createParkingLot(form.value)
    if (res.data.code === 200) {
      ElMessage.success('保存成功')
      dialogVisible.value = false
      initParkingLotList()
    } else {
      ElMessage.error(res.data.msg || '保存失败')
    }
  } catch (error) {
    console.error('保存失败:', error)
    ElMessage.error('保存失败，请稍后重试')
  }
}

const handleAssignAdmin = async (parkingLot) => {
  currentParkingLot.value = parkingLot
  selectedAdminId.value = parkingLot.admin?.id || null
  
  // 获取所有用户作为管理员候选
  try {
    const res = await userApi.searchUsers({ pageNum: 1, pageSize: 1000 })
    if (res.data.code === 200) {
      const result = res.data.data || res.data
      adminUsers.value = (result.userList || result.data || []).filter(u => u.status === 1)
    }
  } catch (error) {
    console.error('获取用户列表失败:', error)
  }
  
  assignDialogVisible.value = true
}

const handleConfirmAssign = async () => {
  if (!selectedAdminId.value) {
    ElMessage.warning('请选择管理员')
    return
  }

  try {
    const res = await parkingSuperApi.assignAdmin({
      parking_lot_id: currentParkingLot.value.id,
      user_id: selectedAdminId.value
    })
    if (res.data.code === 200) {
      ElMessage.success('分配管理员成功')
      assignDialogVisible.value = false
      initParkingLotList()
    } else {
      ElMessage.error(res.data.msg || '分配失败')
    }
  } catch (error) {
    console.error('分配管理员失败:', error)
    ElMessage.error('分配管理员失败，请稍后重试')
  }
}

const handleSizeChange = (pageSize) => {
  queryForm.value.pageNum = 1
  queryForm.value.pageSize = pageSize
  initParkingLotList()
}

const handleCurrentChange = (pageNum) => {
  queryForm.value.pageNum = pageNum
  initParkingLotList()
}

onMounted(() => {
  initParkingLotList()
})
</script>

<style lang="scss" scoped>
.app-container {
  padding: 20px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
</style>


