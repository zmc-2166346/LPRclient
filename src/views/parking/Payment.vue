<template>
  <div class="app-container">
    <el-card>
      <template #header>
        <span>支付记录</span>
      </template>

      <el-table
        :data="tableData"
        stripe
        style="width: 100%"
        v-loading="loading"
      >
        <el-table-column prop="transaction_id" label="交易号" width="200" align="center"/>
        <el-table-column prop="plate_number" label="车牌号" width="120" align="center"/>
        <el-table-column prop="entry_time" label="入场时间" width="180" align="center"/>
        <el-table-column prop="exit_time" label="出场时间" width="180" align="center"/>
        <el-table-column prop="amount" label="金额" width="100" align="center">
          <template v-slot="scope">
            <span style="color: #f56c6c; font-weight: bold">¥{{ scope.row.amount || '0.00' }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="payment_method" label="支付方式" width="120" align="center"/>
        <el-table-column prop="pay_time" label="支付时间" width="180" align="center"/>
        <el-table-column prop="status" label="状态" width="100" align="center">
          <template v-slot="scope">
            <el-tag :type="scope.row.status === 1 ? 'success' : 'warning'">
              {{ scope.row.status === 1 ? '已支付' : '未支付' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="action" label="操作" width="120" fixed="right" align="center">
          <template v-slot="scope">
            <el-button 
              v-if="scope.row.status === 0" 
              type="primary" 
              size="small" 
              @click="handlePay(scope.row)"
            >
              支付
            </el-button>
            <span v-else style="color: #909399">-</span>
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

    <!-- 支付弹窗 -->
    <el-dialog
      v-model="payDialogVisible"
      title="支付订单"
      width="500px"
      :close-on-click-modal="false"
    >
      <div v-if="currentPayment">
        <el-descriptions :column="1" border>
          <el-descriptions-item label="交易号">
            {{ currentPayment.transaction_id }}
          </el-descriptions-item>
          <el-descriptions-item label="车牌号">
            {{ currentPayment.plate_number }}
          </el-descriptions-item>
          <el-descriptions-item label="入场时间">
            {{ currentPayment.entry_time || '-' }}
          </el-descriptions-item>
          <el-descriptions-item label="出场时间">
            {{ currentPayment.exit_time || '-' }}
          </el-descriptions-item>
          <el-descriptions-item label="支付金额">
            <span style="color: #f56c6c; font-size: 20px; font-weight: bold">
              ¥{{ currentPayment.amount || '0.00' }}
            </span>
          </el-descriptions-item>
        </el-descriptions>

        <div style="margin-top: 20px">
          <el-radio-group v-model="paymentMethod">
            <el-radio label="wechat">微信支付</el-radio>
            <el-radio label="alipay">支付宝</el-radio>
          </el-radio-group>
        </div>
      </div>
      <template #footer>
        <el-button @click="payDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="confirmPay" :loading="paying">
          确认支付
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { parkingUserApi } from '@/api'
import { ElMessage, ElMessageBox } from 'element-plus'

const tableData = ref([])
const total = ref(0)
const loading = ref(false)
const payDialogVisible = ref(false)
const currentPayment = ref(null)
const paymentMethod = ref('wechat')
const paying = ref(false)

const queryForm = ref({
  pageNum: 1,
  pageSize: 10
})

const initPaymentList = async () => {
  loading.value = true
  try {
    const res = await parkingUserApi.getPaymentRecords(queryForm.value)
    const data = res.data
    console.log('支付记录API响应:', data) // 调试日志
    if (data.code === 200) {
      const result = data.data || {}
      tableData.value = result.data || []
      total.value = result.total || 0
      console.log('解析后的数据:', { list: tableData.value, total: total.value }) // 调试日志
      
      // 检查是否有未支付订单
      checkUnpaidOrders()
    } else {
      ElMessage.error(data.msg || '获取支付记录失败')
      tableData.value = []
      total.value = 0
    }
  } catch (error) {
    console.error('获取支付记录失败:', error)
    ElMessage.error('获取支付记录失败，请稍后重试')
    tableData.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

// 检查所有未支付订单（使用sessionStorage避免重复弹窗）
const checkUnpaidOrders = async () => {
  try {
    // 调用API检查所有未支付订单
    const res = await parkingUserApi.checkAllUnpaidOrders()
    const data = res.data
    
    if (data.code === 200) {
      const result = data.data || {}
      const hasUnpaidOrders = result.has_unpaid_orders || false
      const unpaidOrders = result.unpaid_orders || []
      const totalAmount = result.total_amount || 0
      
      if (hasUnpaidOrders && unpaidOrders.length > 0) {
        const message = `您有 ${unpaidOrders.length} 个未支付订单，总金额：¥${totalAmount.toFixed(2)}，请及时支付`
        
        // 检查是否已经显示过弹窗（使用sessionStorage避免重复弹窗）
        const lastAlertTime = sessionStorage.getItem('unpaid_orders_alert_time')
        const now = Date.now()
        // 如果上次弹窗时间超过5分钟，或者没有记录，则显示弹窗
        if (!lastAlertTime || (now - parseInt(lastAlertTime)) > 5 * 60 * 1000) {
          ElMessageBox.alert(
            message,
            '未支付订单提醒',
            {
              confirmButtonText: '我知道了',
              type: 'warning',
              showClose: false
            }
          ).then(() => {
            // 记录弹窗显示时间
            sessionStorage.setItem('unpaid_orders_alert_time', now.toString())
          })
        }
      }
    }
  } catch (error) {
    console.error('检查未支付订单失败:', error)
    // 静默处理错误，不影响正常使用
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

// 处理支付
const handlePay = (row) => {
  currentPayment.value = {
    id: row.id, // 支付记录ID
    transaction_id: row.transaction_id,
    plate_number: row.plate_number,
    entry_time: row.entry_time,
    exit_time: row.exit_time,
    amount: row.amount,
    parking_record_id: row.parking_record_id
  }
  paymentMethod.value = 'wechat'
  payDialogVisible.value = true
}

// 确认支付
const confirmPay = async () => {
  if (!currentPayment.value) {
    return
  }

  paying.value = true
  try {
    // 调用支付API
    const res = await parkingUserApi.pay({
      payment_id: currentPayment.value.id,
      payment_method: paymentMethod.value,
      success: true
    })

    if (res.data.code === 200) {
      // 保存支付信息用于事件
      const paymentInfo = {
        payment_id: currentPayment.value?.id,
        amount: currentPayment.value?.amount
      }
      
      ElMessage.success('支付成功')
      payDialogVisible.value = false
      currentPayment.value = null
      
      // 刷新支付记录列表
      initPaymentList()
      
      // 触发全局支付成功事件，通知其他页面更新
      window.dispatchEvent(new CustomEvent('payment-success', {
        detail: paymentInfo
      }))
    } else {
      ElMessage.error(res.data.msg || '支付失败')
    }
  } catch (error) {
    console.error('支付失败:', error)
    ElMessage.error('支付失败，请稍后重试')
  } finally {
    paying.value = false
  }
}

onMounted(() => {
  initPaymentList()
})
</script>

<style lang="scss" scoped>
.app-container {
  padding: 20px;
}
</style>

