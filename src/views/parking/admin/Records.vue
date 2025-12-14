<template>
  <div class="app-container">
    <el-card>
      <template #header>
        <span>停车记录管理</span>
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
        <el-table-column label="操作" width="120" fixed="right" align="center">
          <template v-slot="scope">
            <el-button 
              v-if="!scope.row.exit_time" 
              type="danger" 
              size="small" 
              @click="handleExit(scope.row)"
              :loading="exitingIds.includes(scope.row.id)"
            >
              出场
            </el-button>
            <span v-else style="color: #909399">已出场</span>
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
import { parkingAdminApi } from '@/api'
import { ElMessage, ElMessageBox } from 'element-plus'
import requestUtil from '@/utils/request'

const tableData = ref([])
const total = ref(0)
const loading = ref(false)
const exitingIds = ref([]) // 正在出场的记录ID列表

const queryForm = ref({
  pageNum: 1,
  pageSize: 10
})

const initRecordList = async () => {
  loading.value = true
  try {
    const res = await parkingAdminApi.getRecords(queryForm.value)
    const data = res.data
    console.log('停车记录API响应:', data) // 调试日志
    if (data.code === 200) {
      // 后端返回格式: { code: 200, msg: "...", data: { data: [...], total: 100 } }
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

// 手动出场
const handleExit = async (row) => {
  try {
    await ElMessageBox.confirm(
      `确认让车辆 ${row.plate_number} 出场吗？`,
      '确认出场',
      {
        confirmButtonText: '确认',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )
    
    exitingIds.value.push(row.id)
    try {
      const res = await requestUtil.post('parking/admin/records/manual-exit/', {
        record_id: row.id
      })
      
      if (res.data.code === 200) {
        ElMessage.success('出场成功')
        // 刷新列表
        initRecordList()
        // 触发全局事件，通知其他页面更新
        window.dispatchEvent(new CustomEvent('payment-success'))
      } else {
        // 检查是否有未支付订单的错误信息
        const errorData = res.data.data || {}
        if (errorData.unpaid_orders && errorData.unpaid_orders.length > 0) {
          // 显示未支付订单的详细信息
          const unpaidCount = errorData.count || 0
          const totalUnpaid = errorData.total_unpaid || 0
          ElMessageBox.alert(
            `该车辆有 ${unpaidCount} 个未支付的订单，总金额：¥${totalUnpaid.toFixed(2)}，请先完成支付后再出场。`,
            '无法出场',
            {
              confirmButtonText: '我知道了',
              type: 'warning'
            }
          )
        } else {
          ElMessage.error(res.data.msg || '出场失败')
        }
      }
    } catch (error) {
      console.error('出场失败:', error)
      // 检查响应中是否有未支付订单信息
      if (error.response && error.response.data) {
        const errorData = error.response.data.data || {}
        if (errorData.unpaid_orders && errorData.unpaid_orders.length > 0) {
          const unpaidCount = errorData.count || 0
          const totalUnpaid = errorData.total_unpaid || 0
          ElMessageBox.alert(
            `该车辆有 ${unpaidCount} 个未支付的订单，总金额：¥${totalUnpaid.toFixed(2)}，请先完成支付后再出场。`,
            '无法出场',
            {
              confirmButtonText: '我知道了',
              type: 'warning'
            }
          )
        } else {
          ElMessage.error(error.response.data?.msg || '出场失败，请稍后重试')
        }
      } else {
        ElMessage.error('出场失败，请稍后重试')
      }
    } finally {
      const index = exitingIds.value.indexOf(row.id)
      if (index > -1) {
        exitingIds.value.splice(index, 1)
      }
    }
  } catch (error) {
    // 用户取消
    console.log('用户取消出场')
  }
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
