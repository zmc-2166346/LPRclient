<template>
  <div class="app-container">
    <el-card>
      <template #header>
        <div class="card-header">
          <span>费用统计</span>
        </div>
      </template>

      <el-form :inline="true" :model="queryForm" class="demo-form-inline">
        <el-form-item label="停车场">
          <el-select v-model="queryForm.parking_lot_id" placeholder="全部" clearable style="width: 200px">
            <el-option
              v-for="lot in validParkingLots"
              :key="lot.id"
              :label="lot.name"
              :value="lot.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="开始日期">
          <el-date-picker
            v-model="queryForm.start_date"
            type="date"
            placeholder="选择开始日期"
            format="YYYY-MM-DD"
            value-format="YYYY-MM-DD"
          />
        </el-form-item>
        <el-form-item label="结束日期">
          <el-date-picker
            v-model="queryForm.end_date"
            type="date"
            placeholder="选择结束日期"
            format="YYYY-MM-DD"
            value-format="YYYY-MM-DD"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="queryStatistics">查询</el-button>
          <el-button @click="handleReset">重置</el-button>
        </el-form-item>
      </el-form>

      <el-row :gutter="20" style="margin-top: 30px">
        <el-col :span="12">
          <el-statistic title="总收入" :value="statisticsData.total_amount">
            <template #prefix>
              <span>¥</span>
            </template>
          </el-statistic>
        </el-col>
        <el-col :span="12">
          <el-statistic title="总订单数" :value="statisticsData.total_count">
            <template #suffix>
              <span>笔</span>
            </template>
          </el-statistic>
        </el-col>
      </el-row>
    </el-card>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { parkingSuperApi } from '@/api'
import { ElMessage } from 'element-plus'

const parkingLots = ref([])
const statisticsData = ref({
  total_amount: 0,
  total_count: 0
})

const queryForm = ref({
  parking_lot_id: null,
  start_date: null,
  end_date: null
})

// 过滤掉无效的停车场（id为null或undefined）
const validParkingLots = computed(() => {
  return parkingLots.value.filter(lot => lot.id != null && lot.id !== undefined)
})

const initParkingLots = async () => {
  try {
    const res = await parkingSuperApi.getParkingLots({
      pageNum: 1,
      pageSize: 100
    })
    if (res.data.code === 200) {
      const result = res.data.data || {}
      parkingLots.value = result.data || []
    }
  } catch (error) {
    console.error('获取停车场列表失败', error)
  }
}

const queryStatistics = async () => {
  try {
    const params = {}
    if (queryForm.value.parking_lot_id) {
      params.parking_lot_id = queryForm.value.parking_lot_id
    }
    if (queryForm.value.start_date) {
      params.start_date = queryForm.value.start_date
    }
    if (queryForm.value.end_date) {
      params.end_date = queryForm.value.end_date
    }

    const res = await parkingSuperApi.getStatistics(params)
    if (res.data.code === 200) {
      statisticsData.value = res.data.data || {
        total_amount: 0,
        total_count: 0
      }
    } else {
      ElMessage.error(res.data.msg || '获取统计数据失败')
    }
  } catch (error) {
    console.error('获取统计数据失败:', error)
    ElMessage.error('获取统计数据失败')
  }
}

const handleReset = () => {
  queryForm.value = {
    parking_lot_id: null,
    start_date: null,
    end_date: null
  }
  queryStatistics()
}

// 监听全局支付成功事件
const handleGlobalPaymentSuccess = () => {
  queryStatistics()
}

onMounted(() => {
  initParkingLots()
  queryStatistics()
  // 监听全局支付成功事件
  window.addEventListener('payment-success', handleGlobalPaymentSuccess)
})

// 组件卸载时移除事件监听
onUnmounted(() => {
  window.removeEventListener('payment-success', handleGlobalPaymentSuccess)
})
</script>

<style lang="scss" scoped>
.card-header {
  font-size: 18px;
  font-weight: bold;
}
</style>

