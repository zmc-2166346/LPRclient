<template>
  <div class="app-container">
    <el-card>
      <template #header>
        <span>入场用户管理</span>
      </template>
      
      <el-table
        :data="tableData"
        stripe
        style="width: 100%"
        v-loading="loading"
      >
        <el-table-column prop="id" label="用户ID" width="100" align="center"/>
        <el-table-column prop="username" label="用户名" width="150" align="center"/>
        <el-table-column prop="email" label="邮箱" width="200" align="center"/>
        <el-table-column prop="phonenumber" label="手机号" width="150" align="center"/>
        <el-table-column prop="unpaid_count" label="未支付订单" width="120" align="center">
          <template v-slot="scope">
            <el-tag v-if="scope.row.unpaid_count > 0" type="warning">
              {{ scope.row.unpaid_count }} 笔
            </el-tag>
            <span v-else style="color: #909399">0 笔</span>
          </template>
        </el-table-column>
        <el-table-column prop="create_time" label="注册时间" width="180" align="center"/>
        <el-table-column prop="action" label="操作" width="150" fixed="right" align="center">
          <template v-slot="scope">
            <el-button type="primary" size="small" @click="handleViewDetail(scope.row.id)">
              查看详情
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
    
    <!-- 用户详情对话框 -->
    <el-dialog
      v-model="detailDialogVisible"
      title="用户详情"
      width="600px"
    >
      <div v-if="userDetail">
        <el-descriptions :column="2" border>
          <el-descriptions-item label="用户名">{{ userDetail.user?.username }}</el-descriptions-item>
          <el-descriptions-item label="邮箱">{{ userDetail.user?.email || '未设置' }}</el-descriptions-item>
          <el-descriptions-item label="手机号">{{ userDetail.user?.phonenumber || '未设置' }}</el-descriptions-item>
        </el-descriptions>
        
        <el-divider>车辆信息</el-divider>
        <el-table :data="userDetail.vehicles || []" stripe>
          <el-table-column prop="plate_number" label="车牌号" width="120" align="center"/>
          <el-table-column prop="vehicle_type" label="车辆类型" width="120" align="center"/>
          <el-table-column prop="brand" label="品牌" width="120" align="center"/>
          <el-table-column prop="color" label="颜色" width="100" align="center"/>
        </el-table>
        <div v-if="!userDetail.vehicles || userDetail.vehicles.length === 0" style="text-align: center; padding: 20px; color: #999">
          该用户暂无车辆信息
        </div>
      </div>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { parkingAdminApi } from '@/api'
import { ElMessage } from 'element-plus'

const tableData = ref([])
const total = ref(0)
const loading = ref(false)
const detailDialogVisible = ref(false)
const userDetail = ref(null)

const queryForm = ref({
  pageNum: 1,
  pageSize: 10
})

const initUserList = async () => {
  loading.value = true
  try {
    const res = await parkingAdminApi.getEntryUsers(queryForm.value)
    const data = res.data
    console.log('入场用户API响应:', data) // 调试日志
    if (data.code === 200) {
      // 后端返回格式: { code: 200, msg: "...", data: { data: [...], total: 100 } }
      const result = data.data || {}
      tableData.value = result.data || []
      total.value = result.total || 0
      console.log('解析后的数据:', { list: tableData.value, total: total.value }) // 调试日志
    } else {
      ElMessage.error(data.msg || '获取用户列表失败')
      tableData.value = []
      total.value = 0
    }
  } catch (error) {
    console.error('获取用户列表失败:', error)
    ElMessage.error('获取用户列表失败，请稍后重试')
    tableData.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

const handleViewDetail = async (userId) => {
  try {
    const res = await parkingAdminApi.getUserDetail({ user_id: userId })
    const data = res.data
    if (data.code === 200) {
      userDetail.value = data.data || data
      detailDialogVisible.value = true
    } else {
      ElMessage.error(data.msg || '获取用户详情失败')
    }
  } catch (error) {
    console.error('获取用户详情失败:', error)
    ElMessage.error('获取用户详情失败，请稍后重试')
  }
}

const handleSizeChange = (pageSize) => {
  queryForm.value.pageNum = 1
  queryForm.value.pageSize = pageSize
  initUserList()
}

const handleCurrentChange = (pageNum) => {
  queryForm.value.pageNum = pageNum
  initUserList()
}

onMounted(() => {
  initUserList()
})
</script>

<style lang="scss" scoped>
.app-container {
  padding: 20px;
}
</style>