<template>
  <div class="app-container">
    <!-- 摄像头控制 -->
    <el-card class="camera-control">
      <template #header>
        <span>摄像头控制</span>
      </template>
      <div class="control-buttons">
        <el-select 
          v-model="selectedDeviceId" 
          placeholder="选择摄像头设备" 
          style="width: 200px; margin-right: 10px"
          :disabled="isCameraOpen"
          @change="handleCameraChange"
        >
          <el-option
            v-for="device in availableCameras"
            :key="device.deviceId"
            :label="device.label || `摄像头 ${device.index + 1}`"
            :value="device.deviceId"
          />
        </el-select>
        <el-select 
          v-model="selectedCameraId" 
          placeholder="选择监控摄像头（可选）" 
          style="width: 200px; margin-right: 10px"
          clearable
        >
          <el-option
            v-for="camera in cameras"
            :key="camera.id"
            :label="`${camera.name} (${camera.parking_lot_name})`"
            :value="camera.id"
          />
        </el-select>
        <el-checkbox v-model="autoSave" style="margin-right: 10px">自动保存记录</el-checkbox>
        <el-select 
          v-model="cameraType" 
          placeholder="选择摄像头类型" 
          style="width: 150px; margin-right: 10px"
          clearable
        >
          <el-option label="进场摄像头" value="entry" />
          <el-option label="出场摄像头" value="exit" />
        </el-select>
        <el-button 
          type="primary"
          size="default"
          @click="detectCameras"
          :loading="isDetecting"
          :disabled="isCameraOpen"
        >
          刷新摄像头列表
        </el-button>
        <el-button 
          type="success" 
          size="large"
          :icon="isCameraOpen ? 'VideoCamera' : 'VideoPlay'"
          @click="toggleCamera"
          :disabled="isCameraOpening"
        >
          {{ isCameraOpen ? '关闭摄像头' : '打开摄像头' }}
        </el-button>
        <el-button 
          type="warning" 
          size="large"
          icon="Camera"
          @click="capturePhoto"
          :disabled="!isCameraOpen || isCapturing"
          :loading="isCapturing"
        >
          拍照识别
        </el-button>
      </div>
    </el-card>

    <!-- 画布显示区域 -->
    <el-card class="canvas-container">
      <template #header>
        <span>摄像头画面</span>
      </template>
      <div class="canvas-wrapper">
        <canvas
          ref="displayCanvas"
          class="display-canvas"
          :class="{ 'canvas-active': isCameraOpen }"
        ></canvas>
        <div v-if="!isCameraOpen" class="no-video-overlay">
          <el-icon :size="60"><VideoCamera /></el-icon>
          <p>请先打开摄像头</p>
        </div>
      </div>
    </el-card>

    <!-- 隐藏的video元素，用于获取视频流 -->
    <video
      ref="videoElement"
      autoplay
      playsinline
      muted
      style="display: none;"
    ></video>

    <!-- 识别结果 -->
    <el-card class="recognition-result" v-if="recognitionResult">
      <template #header>
        <span>识别结果</span>
      </template>
      <div class="result-content">
        <div class="result-item">
          <span class="label">车牌号：</span>
          <span class="value plate-number">{{ recognitionResult.plateNumber || '未识别' }}</span>
        </div>
        <div class="result-item" v-if="recognitionResult.status">
          <span class="label">识别状态：</span>
          <el-tag :type="recognitionResult.status === 'success' ? 'success' : 'warning'">
            {{ recognitionResult.status === 'success' ? '识别成功' : '识别中' }}
          </el-tag>
        </div>
        <div class="result-item" v-if="recognitionResult.imageUrl">
          <span class="label">识别图片：</span>
          <img :src="recognitionResult.imageUrl" class="result-image" alt="识别图片" />
        </div>
      </div>
    </el-card>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, nextTick } from 'vue'
import { lprsApi, parkingAdminApi } from '@/api'
import { getServerUrl } from '@/utils/request'
import { ElMessage } from 'element-plus'
import { VideoCamera } from '@element-plus/icons-vue'

// 摄像头控制状态
const isCameraOpen = ref(false)
const isCameraOpening = ref(false)
const selectedDeviceId = ref(null)
const availableCameras = ref([])
const isDetecting = ref(false)
const isCapturing = ref(false)
const capturedImage = ref(null)
const recognitionResult = ref(null)
const cameras = ref([])
const selectedCameraId = ref(null)
const autoSave = ref(true) // 是否自动保存记录
const cameraType = ref(null) // 摄像头类型：'entry'（进场）或 'exit'（出场）
const recordingSessionId = ref(null) // 录制会话ID
const userParkingLotId = ref(null) // 用户管理的停车场ID（自动获取）
let frameIndex = 0 // 帧索引
let frameSendInterval = null // 发送帧的定时器
let plateDetectionInterval = null // 车牌检测定时器（每秒一次）
// 记录最近检测到的车牌和时间，用于防重复检测（10秒内同一车牌不重复上传）
const recentPlateDetections = new Map() // Map<plateNumber, timestamp>
const PLATE_DETECTION_COOLDOWN = 10000 // 10秒冷却期（毫秒）

// DOM引用
const videoElement = ref(null)
const canvasElement = ref(null)
const displayCanvas = ref(null) // 画布显示元素
let stream = null
let animationFrameId = null // 动画帧ID，用于停止画布绘制
let mediaRecorder = null // MediaRecorder对象，用于录制视频
let recordedChunks = [] // 录制的视频片段
let recordingInterval = null // 录制定时器

// 检测摄像头（使用浏览器API）
const detectCameras = async () => {
  if (isDetecting.value) return
  isDetecting.value = true
  
  try {
    // 检查浏览器是否支持MediaDevices API
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
      ElMessage.error('您的浏览器不支持摄像头访问功能，请使用Chrome、Firefox、Edge等现代浏览器')
      return
    }

    // 重要：先请求一次摄像头权限，否则很多浏览器不会返回设备的真实标签
    // 这不会真正打开摄像头，只是为了获取权限和设备信息
    let tempStream = null
    try {
      // 请求一个临时的视频流来获取权限
      tempStream = await navigator.mediaDevices.getUserMedia({ 
        video: true,
        audio: false 
      })
      // 立即停止这个临时流
      if (tempStream) {
        tempStream.getTracks().forEach(track => track.stop())
      }
    } catch (permError) {
      console.warn('请求摄像头权限时出错:', permError)
      if (permError.name === 'NotAllowedError' || permError.name === 'PermissionDeniedError') {
        ElMessage.error('摄像头权限被拒绝，请在浏览器设置中允许访问摄像头')
        return
      } else if (permError.name === 'NotFoundError' || permError.name === 'DevicesNotFoundError') {
        ElMessage.warning('未找到摄像头设备，请确保摄像头已正确连接')
        availableCameras.value = []
        selectedDeviceId.value = null
        return
      }
      // 其他错误继续尝试枚举设备
    }

    // 获取所有媒体设备（现在应该能获取到完整的设备信息）
    const devices = await navigator.mediaDevices.enumerateDevices()
    
    // 过滤出视频输入设备（摄像头），确保有有效的deviceId
    const videoDevices = devices.filter(device => {
      return device.kind === 'videoinput' && device.deviceId && device.deviceId !== 'default'
    })
    
    console.log('检测到的所有设备:', devices)
    console.log('过滤后的视频设备:', videoDevices)
    
    if (videoDevices.length === 0) {
      // 如果过滤后没有设备，尝试使用所有videoinput设备（包括没有deviceId的）
      const allVideoDevices = devices.filter(device => device.kind === 'videoinput')
      if (allVideoDevices.length > 0) {
        console.warn('检测到视频设备但没有有效的deviceId，可能需要先请求权限')
        ElMessage.warning('检测到摄像头但无法获取详细信息，请先点击"打开摄像头"授权权限')
      } else {
        ElMessage.warning('未检测到可用摄像头，请确保摄像头已正确连接并授予权限')
      }
      availableCameras.value = []
      selectedDeviceId.value = null
      return
    }

    // 格式化摄像头列表
    availableCameras.value = videoDevices.map((device, index) => ({
      deviceId: device.deviceId,
      label: device.label || `摄像头 ${index + 1}`,
      index: index
    }))

    // 自动选择第一个摄像头（如果当前没有选择）
    if (!selectedDeviceId.value || !availableCameras.value.find(c => c.deviceId === selectedDeviceId.value)) {
      selectedDeviceId.value = availableCameras.value[0].deviceId
    }

    ElMessage.success(`检测到 ${availableCameras.value.length} 个可用摄像头`)
  } catch (error) {
    console.error('检测摄像头失败:', error)
    let errorMsg = '检测摄像头失败'
    
    if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
      errorMsg = '摄像头权限被拒绝，请在浏览器设置中允许访问摄像头'
    } else if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
      errorMsg = '未找到摄像头设备，请确保摄像头已正确连接'
    } else {
      errorMsg = error.message || '未知错误'
    }
    
    ElMessage.error(errorMsg)
  } finally {
    isDetecting.value = false
  }
}

// 摄像头选择变化
const handleCameraChange = async (deviceId) => {
  if (isCameraOpen.value) {
    // 如果摄像头已打开，先关闭再切换
    await closeCamera()
    // 等待关闭完成后再打开新摄像头
    setTimeout(async () => {
      if (deviceId) {
        await openCamera()
      }
    }, 100)
  }
}

// 打开摄像头（使用浏览器API）
const openCamera = async () => {
  console.log('=== 开始打开摄像头 ===')
  console.log('当前状态:', {
    isCameraOpening: isCameraOpening.value,
    isCameraOpen: isCameraOpen.value,
    selectedDeviceId: selectedDeviceId.value,
    availableCamerasCount: availableCameras.value.length,
    hasVideoElement: !!videoElement.value,
    hasDisplayCanvas: !!displayCanvas.value
  })
  
  if (isCameraOpening.value) {
    console.warn('摄像头正在打开中，跳过重复请求')
    return
  }
  
  // 如果没有选择设备，尝试使用默认设备
  if (!selectedDeviceId.value && availableCameras.value.length === 0) {
    console.warn('没有可用的摄像头设备')
    ElMessage.warning('请先检测并选择摄像头设备')
    return
  }
  
  isCameraOpening.value = true
  console.log('设置 isCameraOpening = true')
  
  try {
    // 检查浏览器是否支持getUserMedia
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      console.error('浏览器不支持 getUserMedia')
      ElMessage.error('您的浏览器不支持摄像头访问功能，请使用Chrome、Firefox、Edge等现代浏览器')
      return
    }

    // 请求摄像头权限并获取视频流
    // 构建约束条件
    const constraints = {
      video: {
        width: { ideal: 1280 },
        height: { ideal: 720 }
      }
    }

    // 如果选择了特定设备，使用该设备
    if (selectedDeviceId.value) {
      constraints.video.deviceId = { exact: selectedDeviceId.value }
      console.log('使用指定设备:', selectedDeviceId.value)
    } else {
      // 如果没有选择设备，优先使用后置摄像头（移动设备）
      constraints.video.facingMode = { ideal: 'environment' }
      console.log('使用默认设备（后置摄像头）')
    }

    console.log('请求摄像头权限，约束条件:', JSON.stringify(constraints, null, 2))
    console.log('调用 getUserMedia...')
    
    stream = await navigator.mediaDevices.getUserMedia(constraints)
    
    console.log('getUserMedia 成功，获取到视频流:', {
      stream: !!stream,
      tracks: stream ? stream.getTracks().length : 0,
      trackInfo: stream ? stream.getTracks().map(t => ({
        kind: t.kind,
        label: t.label,
        enabled: t.enabled,
        readyState: t.readyState
      })) : []
    })
    
    // 先设置状态，确保video元素被渲染
    isCameraOpen.value = true
    capturedImage.value = null
    recognitionResult.value = null
    
    // 等待DOM更新，确保video元素已渲染
    await nextTick()
    
    console.log('DOM更新后检查video元素:', {
      hasVideoElement: !!videoElement.value,
      hasDisplayCanvas: !!displayCanvas.value
    })
    
    // 先设置状态，确保video元素被渲染
    isCameraOpen.value = true
    capturedImage.value = null
    recognitionResult.value = null
    
    // 等待DOM更新，确保video元素已渲染
    await nextTick()
    
    console.log('DOM更新后检查video元素:', {
      hasVideoElement: !!videoElement.value,
      hasDisplayCanvas: !!displayCanvas.value
    })
    
    // 将视频流绑定到video元素
    if (videoElement.value) {
      console.log('绑定视频流到 video 元素')
      videoElement.value.srcObject = stream
      
      // 确保视频播放
      videoElement.value.play().then(() => {
        console.log('✓ 视频开始播放')
      }).catch(error => {
        console.error('✗ 视频播放失败:', error)
      })
      
      console.log('video 元素状态:', {
        srcObject: !!videoElement.value.srcObject,
        readyState: videoElement.value.readyState,
        videoWidth: videoElement.value.videoWidth,
        videoHeight: videoElement.value.videoHeight
      })
      
      // 等待视频加载后开始绘制到画布
      let retryCount = 0
      const maxRetries = 100
      
      const startDrawingWhenReady = () => {
        retryCount++
        const video = videoElement.value
        
        if (!video) {
          console.error('video 元素不存在')
          return
        }
        
        console.log(`尝试启动画布绘制 (${retryCount}/${maxRetries}):`, {
          videoWidth: video.videoWidth,
          videoHeight: video.videoHeight,
          readyState: video.readyState,
          isCameraOpen: isCameraOpen.value,
          hasStream: !!stream
        })
        
        if (video.videoWidth > 0 && video.videoHeight > 0) {
          console.log('✓ 视频尺寸已确定，开始绘制画布', {
            width: video.videoWidth,
            height: video.videoHeight
          })
          startCanvasDrawing()
        } else if (retryCount < maxRetries) {
          // 如果视频尺寸还未确定，延迟重试
          console.log(`视频尺寸未确定，${100}ms 后重试...`)
          setTimeout(startDrawingWhenReady, 100)
        } else {
          console.error('等待视频尺寸超时，尝试强制启动绘制')
          // 超时后强制启动，使用默认尺寸
          startCanvasDrawing()
        }
      }
      
      // 监听视频元数据加载完成
      videoElement.value.onloadedmetadata = () => {
        console.log('✓ onloadedmetadata 事件触发:', {
          videoWidth: videoElement.value.videoWidth,
          videoHeight: videoElement.value.videoHeight,
          duration: videoElement.value.duration
        })
        startDrawingWhenReady()
      }
      
      // 监听视频可以播放
      videoElement.value.oncanplay = () => {
        console.log('✓ oncanplay 事件触发:', {
          videoWidth: videoElement.value.videoWidth,
          videoHeight: videoElement.value.videoHeight,
          readyState: videoElement.value.readyState
        })
        startDrawingWhenReady()
      }
      
      // 监听视频开始播放
      videoElement.value.onplaying = () => {
        console.log('✓ onplaying 事件触发: 视频开始播放')
      }
      
      // 监听视频播放错误
      videoElement.value.onerror = (error) => {
        console.error('✗ video 元素错误:', error)
      }
      
      // 如果视频已经加载，立即尝试开始绘制
      if (videoElement.value.readyState >= 2) {
        console.log('视频已就绪，立即尝试启动绘制')
        startDrawingWhenReady()
      } else {
        console.log('视频未就绪，等待事件触发，readyState:', videoElement.value.readyState)
        // 延迟启动，等待事件
        setTimeout(startDrawingWhenReady, 100)
      }
      
      ElMessage.success('摄像头已打开')
      console.log('=== 摄像头打开流程完成 ===')
      
      // 启动后端视频录制（接收帧模式）
      await startBackendRecording()
    } else {
      console.error('video 元素不存在！')
      ElMessage.error('视频元素未找到，请刷新页面重试')
    }
  } catch (error) {
    console.error('✗ 打开摄像头失败:', error)
    console.error('错误详情:', {
      name: error.name,
      message: error.message,
      stack: error.stack
    })
    
    let errorMsg = '打开摄像头失败'
    
    if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
      errorMsg = '摄像头权限被拒绝，请在浏览器设置中允许访问摄像头'
    } else if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
      errorMsg = '未找到摄像头设备'
    } else if (error.name === 'NotReadableError' || error.name === 'TrackStartError') {
      errorMsg = '摄像头被其他应用占用，请关闭其他应用后重试'
    } else {
      errorMsg = `${error.name}: ${error.message || '打开摄像头失败'}`
    }
    
    ElMessage.error(errorMsg)
  } finally {
    isCameraOpening.value = false
    console.log('设置 isCameraOpening = false')
  }
}

// 开始绘制到画布
const startCanvasDrawing = () => {
  console.log('=== 开始启动画布绘制 ===')
  console.log('检查必要元素:', {
    hasVideo: !!videoElement.value,
    hasCanvas: !!displayCanvas.value,
    isOpen: isCameraOpen.value,
    hasStream: !!stream
  })
  
  if (!videoElement.value || !displayCanvas.value || !isCameraOpen.value) {
    console.warn('✗ 无法开始绘制画布：缺少必要元素', {
      hasVideo: !!videoElement.value,
      hasCanvas: !!displayCanvas.value,
      isOpen: isCameraOpen.value
    })
    return
  }
  
  // 如果已经在绘制，先停止
  if (animationFrameId) {
    console.log('停止之前的绘制循环')
    stopCanvasDrawing()
  }
  
  const video = videoElement.value
  const canvas = displayCanvas.value
  const ctx = canvas.getContext('2d')
  
  console.log('视频元素状态:', {
    videoWidth: video.videoWidth,
    videoHeight: video.videoHeight,
    readyState: video.readyState,
    srcObject: !!video.srcObject
  })
  
  // 等待视频尺寸确定
  const initCanvas = () => {
    if (video.videoWidth > 0 && video.videoHeight > 0) {
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      console.log('✓ 画布尺寸已设置:', { width: canvas.width, height: canvas.height })
      return true
    }
    console.log('视频尺寸未确定:', { videoWidth: video.videoWidth, videoHeight: video.videoHeight })
    return false
  }
  
  // 如果视频尺寸未确定，等待一段时间后重试
  if (!initCanvas()) {
    console.log('视频尺寸未确定，等待中...')
    let retryCount = 0
    const maxRetries = 50
    const retryInit = setInterval(() => {
      if (initCanvas() || retryCount++ >= maxRetries) {
        clearInterval(retryInit)
        if (retryCount > maxRetries) {
          console.error('✗ 等待视频尺寸超时，使用默认尺寸')
          canvas.width = 1280
          canvas.height = 720
        }
      }
    }, 100)
  }
  
  // 绘制函数
  let frameCount = 0
  const draw = () => {
    if (!isCameraOpen.value || !video || !canvas || !stream) {
      console.log('✗ 停止绘制：摄像头已关闭或流已断开')
      stopCanvasDrawing()
      return
    }
    
    try {
      // 检查视频是否准备好
      if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
        // 如果视频尺寸变化，更新画布尺寸
        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
          canvas.width = video.videoWidth
          canvas.height = video.videoHeight
          console.log('画布尺寸已更新:', { width: canvas.width, height: canvas.height })
        }
        
        // 先清空画布（重要：确保每次绘制都是干净的）
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        
        // 确保视频正在播放
        if (video.paused) {
          video.play().catch(err => {
            if (frameCount % 60 === 0) {
              console.warn('视频暂停，尝试播放:', err)
            }
          })
        }
        
        // 绘制视频帧到画布
        try {
          // 检查视频是否有有效尺寸
          if (video.videoWidth > 0 && video.videoHeight > 0) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
          } else {
            if (frameCount % 60 === 0) {
              console.warn('视频尺寸无效，跳过绘制:', {
                videoWidth: video.videoWidth,
                videoHeight: video.videoHeight
              })
            }
          }
        } catch (error) {
          if (frameCount % 60 === 0) {
            console.error('绘制视频帧失败:', error, {
              videoWidth: video.videoWidth,
              videoHeight: video.videoHeight,
              canvasWidth: canvas.width,
              canvasHeight: canvas.height,
              readyState: video.readyState,
              paused: video.paused,
              hasSrcObject: !!video.srcObject
            })
          }
        }
        
        // 在右上角绘制时间
        const now = new Date()
        const timeString = now.toLocaleString('zh-CN', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false
        })
        
        // 设置文字样式
        ctx.fillStyle = '#00ff00' // 绿色文字
        ctx.strokeStyle = '#000000' // 黑色描边
        ctx.lineWidth = 3
        ctx.font = 'bold 24px Arial'
        ctx.textAlign = 'right'
        ctx.textBaseline = 'top'
        
        // 绘制文字描边（黑色，用于增强可读性）
        ctx.strokeText(timeString, canvas.width - 10, 10)
        // 绘制文字填充（绿色）
        ctx.fillText(timeString, canvas.width - 10, 10)
        
        // 每60帧输出一次日志（约1秒）
        if (frameCount++ % 60 === 0) {
          console.log(`画布绘制中... (${frameCount} 帧)`, {
            canvasSize: `${canvas.width}x${canvas.height}`,
            videoSize: `${video.videoWidth}x${video.videoHeight}`,
            readyState: video.readyState,
            time: timeString,
            hasVideoStream: !!video.srcObject,
            videoPlaying: !video.paused
          })
        }
      } else {
        if (frameCount % 60 === 0) {
          console.warn('视频未准备好:', {
            readyState: video.readyState,
            videoWidth: video.videoWidth,
            videoHeight: video.videoHeight,
            hasSrcObject: !!video.srcObject
          })
        }
      }
      
      // 继续下一帧
      animationFrameId = requestAnimationFrame(draw)
    } catch (error) {
      console.error('✗ 绘制画布失败:', error)
      stopCanvasDrawing()
    }
  }
  
  // 延迟一小段时间确保画布已初始化，然后开始绘制
  console.log('200ms 后开始绘制循环...')
  setTimeout(() => {
    if (isCameraOpen.value && video && canvas && stream) {
      console.log('✓ 开始绘制循环')
      frameCount = 0
      draw()
    } else {
      console.error('✗ 延迟后检查失败，无法开始绘制')
    }
  }, 200)
}

// 停止绘制到画布
const stopCanvasDrawing = () => {
  if (animationFrameId) {
    cancelAnimationFrame(animationFrameId)
    animationFrameId = null
    console.log('画布绘制已停止')
  }
  
  // 清空画布
  if (displayCanvas.value) {
    const ctx = displayCanvas.value.getContext('2d')
    if (displayCanvas.value.width > 0 && displayCanvas.value.height > 0) {
      ctx.clearRect(0, 0, displayCanvas.value.width, displayCanvas.value.height)
    }
  }
}

// 获取用户管理的停车场ID
const getUserParkingLotId = async () => {
  try {
    // 调用后端API获取用户管理的停车场列表
    const res = await parkingAdminApi.getParkingLots({})
    if (res.data && res.data.code === 200) {
      const parkingLots = res.data.data || []
      if (parkingLots.length > 0) {
        // 使用第一个管理的停车场ID
        userParkingLotId.value = parkingLots[0].id
        console.log('获取到用户管理的停车场ID:', userParkingLotId.value)
        return userParkingLotId.value
      }
    }
    // 如果没有管理的停车场，使用默认值0
    userParkingLotId.value = 0
    console.log('未找到管理的停车场，使用默认值0')
    return 0
  } catch (error) {
    console.error('获取用户管理的停车场失败:', error)
    userParkingLotId.value = 0
    return 0
  }
}

// 启动后端视频录制（接收帧模式）
const startBackendRecording = async () => {
  try {
    console.log('=== 启动后端视频帧录制 ===')
    
    // 自动获取用户管理的停车场ID
    let parkingLotId = userParkingLotId.value
    if (parkingLotId === null) {
      // 如果还没有获取，先获取
      parkingLotId = await getUserParkingLotId()
    }
    
    const params = {
      camera_id: selectedCameraId.value || 0,  // 如果选择了摄像头，使用其ID，否则使用0（默认摄像头）
      parking_lot_id: parkingLotId  // 自动获取的用户管理的停车场ID
    }
    console.log('启动录制参数:', params)
    
    const res = await parkingAdminApi.startMonitoring(params)
    console.log('启动录制响应:', res)
    console.log('响应数据:', res.data)
    
    if (res.data && res.data.code === 200) {
      recordingSessionId.value = res.data.data?.session_id
      console.log('✓ 后端视频帧录制已启动, session_id:', recordingSessionId.value)
      ElMessage.success('后端视频录制已启动，将定期发送视频帧')
      
      // 开始定期发送视频帧
      startSendingFrames()
      // 开始自动车牌检测（每秒一次）
      startAutoPlateDetection()
    } else {
      // 提取错误信息
      const errorMsg = res.data?.msg || res.data?.data?.msg || '未知错误'
      console.error('✗ 启动后端视频录制失败:', errorMsg)
      console.error('完整响应数据:', JSON.stringify(res.data, null, 2))
      ElMessage.error('启动后端视频录制失败: ' + errorMsg)
    }
  } catch (error) {
    console.error('启动后端视频录制异常:', error)
    console.error('错误详情:', {
      message: error.message,
      response: error.response,
      responseData: error.response?.data,
      status: error.response?.status,
      statusText: error.response?.statusText
    })
    
    // 提取错误信息
    let errorMsg = '未知错误'
    if (error.response?.data) {
      const data = error.response.data
      errorMsg = data.msg || data.message || data.info || data.error || JSON.stringify(data)
      console.error('后端返回的错误数据:', data)
    } else if (error.message) {
      errorMsg = error.message
    }
    
    console.error('最终错误信息:', errorMsg)
    ElMessage.error('启动后端视频录制失败: ' + errorMsg)
  }
}

// 开始定期发送视频帧到后端
const startSendingFrames = () => {
  if (frameSendInterval) {
    clearInterval(frameSendInterval)
  }
  
  frameIndex = 0
  
  // 每33ms发送一帧（约30fps）
  frameSendInterval = setInterval(() => {
    if (!recordingSessionId.value || !displayCanvas.value || !isCameraOpen.value) {
      return
    }
    
    try {
      // 从canvas获取当前帧（base64编码）
      const canvas = displayCanvas.value
      const frameData = canvas.toDataURL('image/jpeg', 0.8)  // JPEG格式，质量0.8
      
      // 发送帧到后端（异步，不阻塞）
      sendFrameToBackend(recordingSessionId.value, frameData, frameIndex++)
    } catch (error) {
      console.error('捕获帧失败:', error)
    }
  }, 33)  // 约30fps
  
  console.log('开始定期发送视频帧，间隔: 33ms (30fps)')
}

// 停止发送视频帧
const stopSendingFrames = () => {
  if (frameSendInterval) {
    clearInterval(frameSendInterval)
    frameSendInterval = null
    console.log('已停止发送视频帧')
  }
}

// 开始自动车牌检测（每秒一次）
const startAutoPlateDetection = () => {
  if (plateDetectionInterval) {
    clearInterval(plateDetectionInterval)
  }
  
  console.log('开始自动车牌检测，间隔: 1秒')
  
  // 每秒检测一次
  plateDetectionInterval = setInterval(async () => {
    if (!isCameraOpen.value || !displayCanvas.value || !userParkingLotId.value) {
      return
    }
    
    try {
      await detectAndProcessPlate()
    } catch (error) {
      console.error('自动车牌检测失败:', error)
    }
  }, 1000)  // 每秒一次
}

// 停止自动车牌检测
const stopAutoPlateDetection = () => {
  if (plateDetectionInterval) {
    clearInterval(plateDetectionInterval)
    plateDetectionInterval = null
    console.log('已停止自动车牌检测')
  }
}

// 检测并处理车牌
const detectAndProcessPlate = async () => {
  try {
    // 从canvas获取当前帧
    const canvas = displayCanvas.value
    if (!canvas) {
      return
    }
    
    // 将canvas转换为base64（用于识别）
    const base64Data = canvas.toDataURL('image/jpeg', 0.9)
    
    try {
      // 1. 先调用识别API（使用base64，不保存图片）
      let recognizeRes
      try {
        recognizeRes = await lprsApi.recognizeFromBase64({
          image_data: base64Data
        })
      } catch (error) {
        // 识别失败是正常情况（不是所有帧都有车牌），静默处理
        const errorMsg = error.response?.data?.msg || ''
        if (error.response?.status === 400 && (
          errorMsg.includes('车牌识别失败') || 
          errorMsg.includes('未识别到有效车牌') ||
          errorMsg.includes('未识别到车牌') ||
          errorMsg.includes('识别结果不符合标准')
        )) {
          // 未识别到车牌，正常情况，静默跳过
          return
        }
        // 其他错误才记录（每100次记录一次，避免日志过多）
        if (frameIndex % 100 === 0) {
          console.warn('车牌识别API调用异常:', error.message)
        }
        return
      }
      
      if (!recognizeRes.data || recognizeRes.data.code !== 200) {
        // 识别失败，正常情况，静默跳过
        return
      }
      
      const plateNumber = recognizeRes.data.data?.result || recognizeRes.data.result || ''
      if (!plateNumber) {
        // 未识别到车牌，跳过
        return
      }
      
      // 检查是否在冷却期内重复检测到同一车牌
      const currentTime = Date.now()
      const lastDetectionTime = recentPlateDetections.get(plateNumber)
      
      if (lastDetectionTime && (currentTime - lastDetectionTime) < PLATE_DETECTION_COOLDOWN) {
        // 在冷却期内重复检测到同一车牌，跳过上传
        const remainingTime = Math.ceil((PLATE_DETECTION_COOLDOWN - (currentTime - lastDetectionTime)) / 1000)
        // 静默跳过，不输出日志（避免日志过多）
        return
      }
      
      // 更新检测记录
      recentPlateDetections.set(plateNumber, currentTime)
      
      // 清理过期的记录（超过冷却期2倍的记录）
      const expiredTime = currentTime - PLATE_DETECTION_COOLDOWN * 2
      for (const [plate, timestamp] of recentPlateDetections.entries()) {
        if (timestamp < expiredTime) {
          recentPlateDetections.delete(plate)
        }
      }
      
      console.log(`检测到车牌: ${plateNumber}`)
      
      // 2. 识别成功后才上传图片并保存
      const timestamp = new Date().getTime()
      const fileName = `${timestamp}.jpg`
      const blob = await new Promise((resolve) => {
        canvas.toBlob(resolve, 'image/jpeg', 0.9)
      })
      
      if (!blob) {
        return
      }
      
      const formData = new FormData()
      formData.append('car', blob, fileName)
      
      const uploadRes = await lprsApi.uploadCarImage(formData)
      if (!uploadRes.data || uploadRes.data.code !== 200) {
        console.warn('图片上传失败，但车牌已识别')
        // 即使上传失败，也继续处理，使用临时文件名
      }
      
      const imageFileName = uploadRes.data?.data?.title || uploadRes.data?.data?.data?.title || fileName
      
      // 3. 使用基于摄像头的自动进出场API
      // 如果没有选择摄像头，使用默认摄像头ID 0
      const cameraId = selectedCameraId.value || 0
      
      // 如果用户没有选择摄像头类型且没有选择监控摄像头，提示用户
      if (!cameraType.value && !cameraId) {
        ElMessage.warning('请选择摄像头类型（进场/出场）或选择监控摄像头')
        return
      }
      
      // 如果用户选择了摄像头类型，使用用户选择；否则使用摄像头配置的position字段
      const autoRes = await parkingAdminApi.autoEntryExit({
        camera_id: cameraId,
        image: imageFileName,
        camera_type: cameraType.value  // 'entry' 或 'exit'，如果为空则使用摄像头配置
      })
      
      if (!autoRes.data || autoRes.data.code !== 200) {
        console.warn('自动进出场处理失败:', autoRes.data?.msg)
        return
      }
      
      const action = autoRes.data.data?.action
      const reason = autoRes.data.data?.reason
      
      if (action === 'entry') {
        // 入场成功
        console.log(`✓ 车辆 ${plateNumber} 自动入场成功`)
        ElMessage.success(`车辆 ${plateNumber} 已自动入场`)
        
        // 更新识别结果显示
        recognitionResult.value = {
          plateNumber: plateNumber,
          status: 'success',
          imageUrl: getServerUrl() + 'media/images/' + imageFileName
        }
      } else if (action === 'exit') {
        // 出场成功
        console.log(`✓ 车辆 ${plateNumber} 自动出场成功`)
        const totalFee = autoRes.data.data?.total_fee || 0
        ElMessage.success(`车辆 ${plateNumber} 已自动出场，费用：¥${totalFee.toFixed(2)}`)
        
        // 更新识别结果显示
        recognitionResult.value = {
          plateNumber: plateNumber,
          status: 'success',
          imageUrl: getServerUrl() + 'media/images/' + imageFileName
        }
      } else if (action === 'skipped') {
        // 跳过处理（已入场/未入场/重复识别等）
        console.log(`车牌 ${plateNumber} 处理被跳过: ${reason}`)
        if (reason && reason.includes('已识别过')) {
          // 如果是重复识别，不显示消息，避免打扰
          return
        }
        // 如果是因为车辆已入场而跳过，显示警告信息
        if (reason && reason.includes('已入场')) {
          ElMessage.warning(`车辆 ${plateNumber} 已入场，无需重复入场`)
        } else {
          ElMessage.info(`车牌 ${plateNumber}: ${reason || '已跳过处理'}`)
        }
        
        // 更新识别结果显示
        recognitionResult.value = {
          plateNumber: plateNumber,
          status: 'warning',
          imageUrl: getServerUrl() + 'media/images/' + imageFileName,
          message: reason || '已跳过处理'
        }
      } else {
        console.warn('未知的处理结果:', autoRes.data.data)
      }
      
    } catch (error) {
      // 静默处理错误，避免频繁显示错误提示
      // 识别失败是正常情况，不需要显示错误
      const errorMsg = error.response?.data?.msg || ''
      if (error.response?.status === 400 && (
        errorMsg.includes('车牌识别失败') || 
        errorMsg.includes('未识别到有效车牌') ||
        errorMsg.includes('未识别到车牌') ||
        errorMsg.includes('识别结果不符合标准')
      )) {
        // 未识别到车牌，正常情况，静默跳过
        return
      }
      // 其他错误才记录（每100次记录一次，避免日志过多）
      if (frameIndex % 100 === 0) {
        console.warn('处理车牌检测异常:', error.message)
      }
    }
    
  } catch (error) {
    console.error('车牌检测异常:', error)
  }
}

// 发送视频帧到后端
const sendFrameToBackend = async (sessionId, frameData, index) => {
  try {
    // 使用fetch直接发送，避免阻塞
    const response = await fetch(getServerUrl() + 'monitoring/video/frame/upload/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'AUTHORIZATION': window.sessionStorage.getItem('token') || ''
      },
      body: JSON.stringify({
        session_id: sessionId,
        frame_data: frameData,
        frame_index: index
      })
    })
    
    // 不等待响应，避免阻塞
    if (!response.ok && index % 100 === 0) {  // 每100帧记录一次错误
      console.warn(`发送帧失败 (${index}):`, response.status)
    }
  } catch (error) {
    // 静默处理错误，避免影响性能
    if (index % 100 === 0) {
      console.warn(`发送帧异常 (${index}):`, error.message)
    }
  }
}

// 停止后端视频录制
const stopBackendRecording = async () => {
  // 先停止发送帧
  stopSendingFrames()
  
  if (!recordingSessionId.value) {
    return
  }
  
  try {
    console.log('=== 停止后端视频录制 ===')
    const params = {
      session_id: recordingSessionId.value
    }
    console.log('停止录制参数:', params)
    
    const res = await parkingAdminApi.stopMonitoring(params)
    if (res.data && res.data.code === 200) {
      console.log('✓ 后端视频录制已停止:', res.data)
      ElMessage.success('后端视频录制已停止')
    } else {
      console.error('✗ 停止后端视频录制失败:', res.data?.msg)
    }
  } catch (error) {
    console.error('停止后端视频录制异常:', error)
  } finally {
    recordingSessionId.value = null
    frameIndex = 0
  }
}

// 关闭摄像头
const closeCamera = async () => {
  try {
    // 先停止后端视频录制
    await stopBackendRecording()
    
    // 停止画布绘制
    stopCanvasDrawing()
    
    // 停止所有视频轨道
    if (stream) {
      stream.getTracks().forEach(track => {
        track.stop()
        console.log('视频轨道已停止:', track.kind)
      })
      stream = null
    }

    // 清空video元素
    if (videoElement.value) {
      videoElement.value.srcObject = null
      // 移除事件监听器
      videoElement.value.onloadedmetadata = null
      videoElement.value.oncanplay = null
    }

    isCameraOpen.value = false
    ElMessage.success('摄像头已关闭')
  } catch (error) {
    console.error('关闭摄像头失败:', error)
    ElMessage.error('关闭摄像头失败')
  }
}

// 切换摄像头（打开/关闭）
const toggleCamera = async () => {
  if (isCameraOpen.value) {
    await closeCamera()
  } else {
    await openCamera()
  }
}

// 拍照并识别车牌
const capturePhoto = async () => {
  if (!isCameraOpen.value || !videoElement.value || isCapturing.value) return
  
  isCapturing.value = true
  
  try {
    // 创建canvas元素用于拍照
    const video = videoElement.value
    const canvas = canvasElement.value
    
    if (!canvas) {
      ElMessage.error('无法创建画布')
      return
    }

    // 设置canvas尺寸与视频一致
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight

    // 将视频帧绘制到canvas
    const ctx = canvas.getContext('2d')
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

    // 将canvas转换为blob
    canvas.toBlob(async (blob) => {
      if (!blob) {
        ElMessage.error('拍照失败')
        isCapturing.value = false
        return
      }

      // 显示拍摄的图片
      capturedImage.value = canvas.toDataURL('image/jpeg', 0.8)

      // 创建FormData上传图片
      const formData = new FormData()
      const timestamp = new Date().getTime()
      const fileName = `capture_${timestamp}.jpg`
      formData.append('car', blob, fileName)

      try {
        // 上传图片
        const uploadRes = await lprsApi.uploadCarImage(formData)

        if (uploadRes.data && uploadRes.data.code === 200) {
          const imageFileName = uploadRes.data.data?.title || uploadRes.data.data?.data?.title
          
          if (imageFileName) {
            // 调用车牌识别API
            const recognizeRes = await lprsApi.recognize({
              car: imageFileName
            })

            if (recognizeRes.data && recognizeRes.data.code === 200) {
              const result = recognizeRes.data.data?.result || recognizeRes.data.result || ''
              
              recognitionResult.value = {
                plateNumber: result,
                status: result ? 'success' : 'processing',
                imageUrl: getServerUrl() + 'media/images/' + imageFileName
              }

              if (result) {
                ElMessage.success(`识别成功：${result}`)
              } else {
                ElMessage.warning('未识别到车牌号')
              }

              // 自动保存监控记录
              if (autoSave.value && selectedCameraId.value) {
                await saveMonitoringRecord(imageFileName, result)
              }
            } else {
              ElMessage.error(recognizeRes.data?.msg || '识别失败')
            }
          } else {
            ElMessage.error('上传响应格式错误')
          }
        } else {
          ElMessage.error(uploadRes.data?.msg || '图片上传失败')
        }
      } catch (error) {
        console.error('识别失败:', error)
        ElMessage.error('识别失败：' + (error.response?.data?.msg || error.message || '未知错误'))
      } finally {
        isCapturing.value = false
      }
    }, 'image/jpeg', 0.8)
  } catch (error) {
    console.error('拍照失败:', error)
    ElMessage.error('拍照失败：' + (error.message || '未知错误'))
    isCapturing.value = false
  }
}

// 初始化摄像头列表
const initCameras = async () => {
  try {
    const res = await parkingAdminApi.getCameras({})
    if (res.data.code === 200) {
      cameras.value = res.data.data || []
      if (cameras.value.length === 0) {
        console.log('未找到配置的监控摄像头')
      }
    }
  } catch (error) {
    console.error('获取摄像头列表失败:', error)
  }
}

// 保存监控记录
const saveMonitoringRecord = async (imageFileName, plateNumber) => {
  try {
    const params = {
      image_filename: imageFileName,
      plate_number: plateNumber || null,
      recognition_status: plateNumber ? 'success' : 'failed'
    }
    
    if (selectedCameraId.value) {
      params.camera_id = selectedCameraId.value
    } else {
      // 如果没有选择摄像头，不保存记录
      return
    }

    const res = await parkingAdminApi.createMonitoringRecord(params)
    if (res.data.code === 200) {
      console.log('监控记录保存成功')
    } else {
      console.error('保存监控记录失败:', res.data.msg)
    }
  } catch (error) {
    console.error('保存监控记录失败:', error)
  }
}

onMounted(() => {
  // 页面加载时自动检测摄像头
  detectCameras()
  // 初始化监控摄像头列表
  initCameras()
  // 自动获取用户管理的停车场ID
  getUserParkingLotId()
})

onUnmounted(() => {
  // 停止发送帧
  stopSendingFrames()
  // 停止自动车牌检测
  stopAutoPlateDetection()
  
  // 停止后端录制
  if (recordingSessionId.value) {
    stopBackendRecording()
  }
  
  // 停止画布绘制
  stopCanvasDrawing()
  
  // 关闭摄像头
  if (isCameraOpen.value) {
    closeCamera()
  }
  
  // 清理车牌检测记录
  recentPlateDetections.clear()
})
</script>

<style scoped>
.app-container {
  padding: 20px;
}

.camera-control {
  margin-bottom: 20px;
}

.canvas-container {
  margin-bottom: 20px;
}

.canvas-wrapper {
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 400px;
  background-color: #000;
  border-radius: 4px;
  overflow: hidden;
}

.display-canvas {
  max-width: 100%;
  max-height: 600px;
  width: auto;
  height: auto;
  display: block;
  background-color: #000;
}

.display-canvas.canvas-active {
  border: 2px solid #409eff;
  box-shadow: 0 0 10px rgba(64, 158, 255, 0.5);
}

.no-video-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #999;
  background-color: rgba(0, 0, 0, 0.7);
  z-index: 1;
}

.no-video-overlay p {
  margin-top: 20px;
  font-size: 16px;
}

.control-buttons {
  display: flex;
  align-items: center;
  padding: 20px 0;
  justify-content: center;
  flex-wrap: wrap;
  gap: 10px;
}

.video-container {
  margin-bottom: 20px;
}

.video-wrapper {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 400px;
  background-color: #000;
  border-radius: 4px;
  overflow: hidden;
}

.video-preview {
  max-width: 100%;
  max-height: 600px;
  width: auto;
  height: auto;
  display: block;
}

.no-video {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #999;
  min-height: 400px;
}

.no-video p {
  margin-top: 20px;
  font-size: 16px;
}

.recognition-result {
  margin-bottom: 20px;
}

.result-content {
  padding: 20px;
}

.result-item {
  margin-bottom: 15px;
  display: flex;
  align-items: center;
}

.result-item .label {
  font-weight: bold;
  margin-right: 10px;
  min-width: 100px;
}

.result-item .value {
  font-size: 18px;
}

.plate-number {
  color: #409eff;
  font-size: 24px;
  font-weight: bold;
}

.result-image {
  max-width: 100%;
  max-height: 300px;
  border-radius: 4px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}
</style>

