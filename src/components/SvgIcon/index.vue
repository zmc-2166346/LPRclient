<template>
  <component :is="iconComponent" v-if="iconComponent" class="svg-icon" />
  <i v-else class="svg-icon-placeholder"></i>
</template>

<script setup>
import { computed, h } from 'vue'
import { User, Lock, Picture } from '@element-plus/icons-vue'

const props = defineProps({
  icon: {
    type: String,
    required: true
  }
})

// 图标映射：将自定义图标名称映射到 Element Plus 图标组件
const iconMap = {
  'user': User,
  'password': Lock,
  'validCode': Picture,
}

const iconComponent = computed(() => {
  // 如果图标在映射中，返回对应的组件
  if (iconMap[props.icon]) {
    return iconMap[props.icon]
  }
  // 否则返回默认图标
  return User
})
</script>

<style scoped>
.svg-icon {
  font-size: 16px;
  color: #909399;
}

.svg-icon-placeholder {
  display: inline-block;
  width: 16px;
  height: 16px;
}
</style>

