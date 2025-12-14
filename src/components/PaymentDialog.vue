<template>
  <el-dialog
    v-model="visible"
    title="支付停车费用"
    width="600px"
    :close-on-click-modal="false"
    :close-on-press-escape="false"
    :show-close="false"
  >
    <div v-if="paymentRecord && paymentRecord.id" class="payment-info">
      <el-descriptions :column="2" border>
        <el-descriptions-item label="交易流水号">{{ paymentRecord.transaction_id }}</el-descriptions-item>
        <el-descriptions-item label="车牌号">{{ paymentRecord.plate_number }}</el-descriptions-item>
        <el-descriptions-item label="支付金额">
          <span class="fee-amount">¥{{ paymentRecord.amount }}</span>
        </el-descriptions-item>
        <el-descriptions-item label="支付方式">{{ paymentRecord.payment_method }}</el-descriptions-item>
        <el-descriptions-item label="创建时间" :span="2">{{ paymentRecord.create_time }}</el-descriptions-item>
      </el-descriptions>

      <div class="payment-methods">
        <h3>选择支付方式</h3>
        <el-radio-group v-model="paymentMethod">
          <el-radio value="wechat">微信支付</el-radio>
          <el-radio value="alipay">支付宝</el-radio>
          <el-radio value="balance">余额支付</el-radio>
        </el-radio-group>
      </div>
    </div>

    <template #footer>
      <span class="dialog-footer">
        <el-button @click="handleCancel">稍后支付</el-button>
        <el-button type="success" @click="handleMockPayment" :loading="paymentLoading">
          模拟支付
        </el-button>
        <el-button type="primary" @click="handleConfirmPayment" :loading="paymentLoading">
          确认支付
        </el-button>
      </span>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, watch } from 'vue'
import requestUtil from '@/utils/request'
import { ElMessage } from 'element-plus'

const props = defineProps({
  modelValue: {
    type: Boolean,
    default: false
  },
  paymentRecord: {
    type: Object,
    default: () => ({})
  }
})

const emit = defineEmits(['update:modelValue', 'payment-success', 'payment-cancel'])

const visible = ref(false)
const paymentLoading = ref(false)
const paymentMethod = ref('wechat')

watch(() => props.modelValue, (val) => {
  visible.value = val
  if (val) {
    paymentMethod.value = 'wechat'
  }
})

watch(visible, (val) => {
  emit('update:modelValue', val)
})

// 模拟支付（直接显示成功，不调用后端）
const handleMockPayment = () => {
  if (!props.paymentRecord || !props.paymentRecord.id) {
    ElMessage.warning('支付信息不完整')
    return
  }

  paymentLoading.value = true
  
  // 模拟支付延迟
  setTimeout(() => {
    ElMessage.success('支付成功！')
    visible.value = false
    paymentLoading.value = false
    // 触发全局支付成功事件
    window.dispatchEvent(new CustomEvent('payment-success'))
    emit('payment-success')
  }, 800)
}

const handleConfirmPayment = async () => {
  if (!props.paymentRecord || !props.paymentRecord.id) {
    ElMessage.warning('支付信息不完整')
    return
  }

  paymentLoading.value = true
  try {
    const paymentId = props.paymentRecord.id
    
    // 执行支付，传递支付方式
    const payRes = await requestUtil.post('payment/payment/pay/', {
      payment_id: paymentId,
      success: true,
      payment_method: paymentMethod.value
    })

    if (payRes.data.code === 200) {
      ElMessage.success('支付成功')
      visible.value = false
      // 触发全局支付成功事件
      window.dispatchEvent(new CustomEvent('payment-success'))
      emit('payment-success')
    } else {
      ElMessage.error(payRes.data.msg || '支付失败')
    }
  } catch (error) {
    console.error('支付失败:', error)
    const errorMsg = error.response?.data?.msg || error.message || '支付失败，请重试'
    ElMessage.error(errorMsg)
  } finally {
    paymentLoading.value = false
  }
}

const handleCancel = () => {
  visible.value = false
  emit('payment-cancel')
}
</script>

<style lang="scss" scoped>
.payment-info {
  margin-bottom: 20px;
}

.fee-amount {
  color: #f56c6c;
  font-size: 20px;
  font-weight: bold;
}

.payment-methods {
  margin-top: 20px;
  
  h3 {
    margin-bottom: 15px;
    font-size: 16px;
  }
  
  .el-radio-group {
    display: flex;
    gap: 20px;
  }
}
</style>






