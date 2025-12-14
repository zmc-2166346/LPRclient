<template>
  <div class="app-container">
    <el-card>
      <template #header>
        <span>付费记录</span>
      </template>
      
      <el-table
        :data="tableData"
        stripe
        style="width: 100%"
        v-loading="loading"
      >
        <el-table-column prop="transaction_id" label="交易号" width="200" align="center"/>
        <el-table-column prop="plate_number" label="车牌号" width="120" align="center"/>
        <el-table-column prop="amount" label="金额" width="100" align="center">
          <template v-slot="scope">
            <span style="color: #f56c6c; font-weight: bold">¥{{ scope.row.amount || '0.00' }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="payment_method" label="支付方式" width="120" align="center"/>
        <el-table-column prop="pay_time" label="支付时间" width="180" align="center"/>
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
import { ref, onMounted, onUnmounted } from 'vue'
import { parkingAdminApi } from '@/api'
import { ElMessage } from 'element-plus'

const tableData = ref([])
const total = ref(0)
const loading = ref(false)

const queryForm = ref({
  pageNum: 1,
  pageSize: 10
})

const initPaymentList = async () => {
  loading.value = true
  try {
    const res = await parkingAdminApi.getPayments(queryForm.value)
    const data = res.data
    console.log('付费记录API响应:', data) // 调试日志
    if (data.code === 200) {
      // 后端返回格式: { code: 200, msg: "...", data: { data: [...], total: 100 } }
      const result = data.data || {}
      tableData.value = result.data || []
      total.value = result.total || 0
      console.log('解析后的数据:', { list: tableData.value, total: total.value }) // 调试日志
    } else {
      ElMessage.error(data.msg || '获取付费记录失败')
      tableData.value = []
      total.value = 0
    }
  } catch (error) {
    console.error('获取付费记录失败:', error)
    ElMessage.error('获取付费记录失败，请稍后重试')
    tableData.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

const handleSizeChange = (pageSize) => {
  queryForm.value.pageNum = 1
  queryForm.value.pageSize = pageSize
  initPaymentList()
}

const handleCurrentChange = (pageNum) => {
  queryForm.value.pageNum = pageNum
  initPaymentList()
}

// 监听全局支付成功事件
const handleGlobalPaymentSuccess = () => {
  // 刷新付费记录列表
  initPaymentList()
}

onMounted(() => {
  initPaymentList()
  // 监听全局支付成功事件
  window.addEventListener('payment-success', handleGlobalPaymentSuccess)
})

// 组件卸载时移除事件监听
onUnmounted(() => {
  window.removeEventListener('payment-success', handleGlobalPaymentSuccess)
})
</script>

<style lang="scss" scoped>
.app-container {
  padding: 20px;
}
</style>
