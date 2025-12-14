<template>
  <div class="app-container">
    <el-card>
      <template #header>
        <span>停车记录</span>
      </template>

      <el-table
        :data="tableData"
        stripe
        style="width: 100%"
        v-loading="loading"
      >
        <el-table-column prop="plate_number" label="车牌号" width="120" align="center"/>
        <el-table-column prop="parking_lot_name" label="停车场" width="150" align="center"/>
        <el-table-column prop="entry_time" label="入场时间" width="180" align="center"/>
        <el-table-column prop="exit_time" label="出场时间" width="180" align="center">
          <template v-slot="scope">
            <span>{{ scope.row.exit_time || '未出场' }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="duration_minutes" label="停车时长" width="120" align="center">
          <template v-slot="scope">
            <span>{{ scope.row.duration_minutes ? `${scope.row.duration_minutes}分钟` : '-' }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="total_fee" label="费用" width="100" align="center">
          <template v-slot="scope">
            <span>¥{{ scope.row.total_fee ? scope.row.total_fee.toFixed(2) : '0.00' }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="payment_status" label="支付状态" width="100" align="center">
          <template v-slot="scope">
            <el-tag :type="scope.row.payment_status === '已支付' ? 'success' : 'warning'">
              {{ scope.row.payment_status || '未支付' }}
            </el-tag>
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
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { parkingUserApi } from '@/api'
import { ElMessage } from 'element-plus'

const tableData = ref([])
const total = ref(0)
const loading = ref(false)

const queryForm = ref({
  pageNum: 1,
  pageSize: 10
})

const initRecordList = async () => {
  loading.value = true
  try {
    const res = await parkingUserApi.getParkingRecords(queryForm.value)
    const data = res.data
    console.log('停车记录API响应:', data) // 调试日志
    if (data.code === 200) {
      const result = data.data || {}
      tableData.value = result.data || []
      total.value = result.total || 0
      console.log('解析后的数据:', { list: tableData.value, total: total.value }) // 调试日志
    } else {
      ElMessage.error(data.msg || '获取记录列表失败')
      tableData.value = []
      total.value = 0
    }
  } catch (error) {
    console.error('获取记录列表失败:', error)
    ElMessage.error('获取记录列表失败，请稍后重试')
    tableData.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

const handleSizeChange = (pageSize) => {
  queryForm.value.pageNum = 1
  queryForm.value.pageSize = pageSize
  initRecordList()
}

const handleCurrentChange = (pageNum) => {
  queryForm.value.pageNum = pageNum
  initRecordList()
}

onMounted(() => {
  initRecordList()
})
</script>

<style lang="scss" scoped>
.app-container {
  padding: 20px;
}
</style>


