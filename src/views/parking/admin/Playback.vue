<template>
  <div class="app-container">
    <el-card>
      <template #header>
        <span>视频回放</span>
      </template>

      <!-- 筛选条件 -->
      <el-form :inline="true" :model="queryForm" class="demo-form-inline" style="margin-bottom: 20px">
        <el-form-item label="停车场">
          <el-select 
            v-model="queryForm.parking_lot_id" 
            placeholder="全部" 
            clearable 
            style="width: 200px"
            @change="handleParkingLotChange"
          >
            <el-option
              v-for="lot in parkingLots"
              :key="lot.id"
              :label="lot.name"
              :value="lot.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="摄像头">
          <el-select 
            v-model="queryForm.camera_id" 
            placeholder="全部" 
            clearable 
            style="width: 200px"
            :disabled="!queryForm.parking_lot_id"
          >
            <el-option
              v-for="camera in cameras"
              :key="camera.id"
              :label="camera.name"
              :value="camera.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="时间范围">
          <el-date-picker
            v-model="dateRange"
            type="datetimerange"
            range-separator="至"
            start-placeholder="开始时间"
            end-placeholder="结束时间"
            format="YYYY-MM-DD HH:mm:ss"
            value-format="YYYY-MM-DD HH:mm:ss"
            style="width: 400px"
            @change="handleDateRangeChange"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="handleQuery">查询</el-button>
          <el-button @click="handleReset">重置</el-button>
        </el-form-item>
      </el-form>

      <!-- 统计信息 -->
      <el-row :gutter="20" style="margin-bottom: 20px">
        <el-col :span="8">
          <el-statistic title="视频总数" :value="total">
            <template #suffix>
              <span>个</span>
            </template>
          </el-statistic>
        </el-col>
        <el-col :span="8">
          <el-statistic title="总时长" :value="totalDuration">
            <template #suffix>
              <span>分钟</span>
            </template>
          </el-statistic>
        </el-col>
        <el-col :span="8">
          <el-statistic title="总大小" :value="totalSize">
            <template #suffix>
              <span>MB</span>
            </template>
          </el-statistic>
        </el-col>
      </el-row>

      <!-- 视频回放列表 -->
      <el-table
        :data="tableData"
        stripe
        style="width: 100%"
        v-loading="loading"
      >
        <el-table-column prop="record_time" label="录制时间" width="180" align="center" sortable/>
        <el-table-column prop="parking_lot_name" label="停车场" width="150" align="center"/>
        <el-table-column prop="camera_name" label="摄像头" width="150" align="center">
          <template v-slot="scope">
            {{ scope.row.camera_name || '默认摄像头' }}
          </template>
        </el-table-column>
        <el-table-column prop="duration_seconds" label="时长" width="100" align="center">
          <template v-slot="scope">
            {{ formatDuration(scope.row.duration_seconds) }}
          </template>
        </el-table-column>
        <el-table-column prop="file_size_mb" label="文件大小" width="120" align="center">
          <template v-slot="scope">
            {{ scope.row.file_size_mb ? scope.row.file_size_mb + ' MB' : '-' }}
          </template>
        </el-table-column>
        <el-table-column prop="filename" label="文件名" min-width="200" align="center" show-overflow-tooltip/>
        <el-table-column label="操作" width="200" fixed="right" align="center">
          <template v-slot="scope">
            <el-button 
              type="primary" 
              size="small" 
              @click="handlePlayVideo(scope.row)"
            >
              播放
            </el-button>
            <el-button 
              type="success" 
              size="small" 
              @click="handleDownload(scope.row)"
            >
              下载
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <!-- 分页 -->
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

    <!-- 视频播放对话框 -->
    <el-dialog
      v-model="videoDialogVisible"
      title="视频回放"
      width="800px"
      @close="handleCloseVideo"
    >
      <div v-if="currentVideo" class="video-content">
        <video
          ref="videoPlayer"
          :src="getVideoUrl(currentVideo.url)"
          controls
          style="width: 100%; max-height: 500px"
        >
          您的浏览器不支持视频播放
        </video>
        <el-descriptions :column="2" border style="margin-top: 20px">
          <el-descriptions-item label="录制时间">
            {{ currentVideo.record_time }}
          </el-descriptions-item>
          <el-descriptions-item label="停车场">
            {{ currentVideo.parking_lot_name }}
          </el-descriptions-item>
          <el-descriptions-item label="摄像头">
            {{ currentVideo.camera_name || '默认摄像头' }}
          </el-descriptions-item>
          <el-descriptions-item label="时长">
            {{ formatDuration(currentVideo.duration_seconds) }}
          </el-descriptions-item>
          <el-descriptions-item label="文件大小">
            {{ currentVideo.file_size_mb ? currentVideo.file_size_mb + ' MB' : '-' }}
          </el-descriptions-item>
          <el-descriptions-item label="文件名">
            {{ currentVideo.filename }}
          </el-descriptions-item>
        </el-descriptions>
      </div>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted, computed } from 'vue'
import { parkingAdminApi } from '@/api'
import { getServerUrl } from '@/utils/request'
import { ElMessage } from 'element-plus'
import { Picture } from '@element-plus/icons-vue'

const tableData = ref([])
const total = ref(0)
const loading = ref(false)
const parkingLots = ref([])
const cameras = ref([])
const dateRange = ref(null)
const videoDialogVisible = ref(false)
const currentVideo = ref(null)
const videoPlayer = ref(null)

const queryForm = ref({
  parking_lot_id: null,
  camera_id: null,
  start_time: null,
  end_time: null,
  pageNum: 1,
  pageSize: 10
})

// 统计信息
const totalDuration = computed(() => {
  const totalSeconds = tableData.value.reduce((sum, record) => {
    return sum + (record.duration_seconds || 0)
  }, 0)
  return Math.round(totalSeconds / 60) // 转换为分钟
})

const totalSize = computed(() => {
  const totalMB = tableData.value.reduce((sum, record) => {
    return sum + (record.file_size_mb || 0)
  }, 0)
  return Math.round(totalMB * 100) / 100 // 保留2位小数
})

// 初始化停车场列表
const initParkingLots = async () => {
  try {
    const res = await parkingAdminApi.getCameras({})
    if (res.data.code === 200) {
      // 从摄像头列表中提取唯一的停车场
      const cameraList = res.data.data || []
      const lotMap = new Map()
      cameraList.forEach(camera => {
        if (camera.parking_lot_id && camera.parking_lot_name) {
          if (!lotMap.has(camera.parking_lot_id)) {
            lotMap.set(camera.parking_lot_id, {
              id: camera.parking_lot_id,
              name: camera.parking_lot_name
            })
          }
        }
      })
      parkingLots.value = Array.from(lotMap.values())
    }
  } catch (error) {
    console.error('获取停车场列表失败:', error)
  }
}

// 初始化摄像头列表
const initCameras = async (parkingLotId = null) => {
  try {
    const params = {}
    if (parkingLotId) {
      params.parking_lot_id = parkingLotId
    }
    const res = await parkingAdminApi.getCameras(params)
    if (res.data.code === 200) {
      cameras.value = res.data.data || []
    }
  } catch (error) {
    console.error('获取摄像头列表失败:', error)
  }
}

// 停车场变化时更新摄像头列表
const handleParkingLotChange = (parkingLotId) => {
  queryForm.value.camera_id = null
  if (parkingLotId) {
    initCameras(parkingLotId)
  } else {
    cameras.value = []
  }
}

// 时间范围变化
const handleDateRangeChange = (dates) => {
  if (dates && dates.length === 2) {
    queryForm.value.start_time = dates[0]
    queryForm.value.end_time = dates[1]
  } else {
    queryForm.value.start_time = null
    queryForm.value.end_time = null
  }
}

// 获取视频回放列表
const initRecordList = async () => {
  loading.value = true
  try {
    const params = {
      pageNum: queryForm.value.pageNum,
      pageSize: queryForm.value.pageSize,
      order: 'desc'  // 按时间降序，最新的在前
    }
    
    if (queryForm.value.parking_lot_id) {
      params.parking_lot_id = queryForm.value.parking_lot_id
    }
    if (queryForm.value.camera_id) {
      params.camera_id = queryForm.value.camera_id
    }
    if (queryForm.value.start_time) {
      params.start_time = queryForm.value.start_time
    }
    if (queryForm.value.end_time) {
      params.end_time = queryForm.value.end_time
    }

    // 调用视频回放列表API
    const res = await parkingAdminApi.getVideoPlaybackList(params)
    const data = res.data
    if (data.code === 200) {
      const result = data.data || {}
      tableData.value = result.data || []
      total.value = result.total || 0
    } else {
      ElMessage.error(data.msg || '获取视频回放列表失败')
      tableData.value = []
      total.value = 0
    }
  } catch (error) {
    console.error('获取视频回放列表失败:', error)
    ElMessage.error('获取视频回放列表失败，请稍后重试')
    tableData.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

// 查询
const handleQuery = () => {
  queryForm.value.pageNum = 1
  initRecordList()
}

// 重置
const handleReset = () => {
  queryForm.value = {
    parking_lot_id: null,
    camera_id: null,
    start_time: null,
    end_time: null,
    pageNum: 1,
    pageSize: 10
  }
  dateRange.value = null
  cameras.value = []
  initRecordList()
}

// 分页
const handleSizeChange = (pageSize) => {
  queryForm.value.pageNum = 1
  queryForm.value.pageSize = pageSize
  initRecordList()
}

const handleCurrentChange = (pageNum) => {
  queryForm.value.pageNum = pageNum
  initRecordList()
}

// 获取图片URL
const getImageUrl = (url) => {
  if (!url) return ''
  if (url.startsWith('http://') || url.startsWith('https://')) {
    return url
  }
  if (url.startsWith('/')) {
    return getServerUrl() + url.substring(1)
  }
  return getServerUrl() + url
}

// 格式化时长
const formatDuration = (seconds) => {
  if (!seconds) return '0秒'
  const minutes = Math.floor(seconds / 60)
  const secs = seconds % 60
  if (minutes > 0) {
    return `${minutes}分${secs}秒`
  }
  return `${secs}秒`
}

// 获取视频URL
const getVideoUrl = (url) => {
  if (!url) return ''
  if (url.startsWith('http://') || url.startsWith('https://')) {
    return url
  }
  if (url.startsWith('/')) {
    return getServerUrl() + url.substring(1)
  }
  return getServerUrl() + url
}

// 播放视频
const handlePlayVideo = (record) => {
  currentVideo.value = record
  videoDialogVisible.value = true
  // 等待对话框打开后播放视频
  setTimeout(() => {
    if (videoPlayer.value) {
      videoPlayer.value.load()
    }
  }, 100)
}

// 关闭视频
const handleCloseVideo = () => {
  if (videoPlayer.value) {
    videoPlayer.value.pause()
    videoPlayer.value.currentTime = 0
  }
  currentVideo.value = null
}

// 下载视频
const handleDownload = (record) => {
  const videoUrl = getVideoUrl(record.url)
  const link = document.createElement('a')
  link.href = videoUrl
  link.download = record.filename || 'video.mp4'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}

onMounted(() => {
  initParkingLots()
  initCameras()
  initRecordList()
})
</script>

<style lang="scss" scoped>
.app-container {
  padding: 20px;
}

.image-slot {
  display: flex;
  justify-content: center;
  align-items: center;
  width: 100%;
  height: 100%;
  background: #f5f7fa;
  color: #909399;
  font-size: 30px;
}

.detail-content {
  padding: 10px 0;
}
</style>

