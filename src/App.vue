<template>
  <router-view/>
</template>
<script setup>
import { watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useStore } from 'vuex'

const route = useRoute()
const router = useRouter()
const store = useStore()

const whitePath = ['/login', '/index', '/']

watch(
  route,
  (to) => {
    if (!whitePath.includes(to.path)) {
      const tabObj = {
        name: to.name,
        path: to.path
      }
      store.commit('ADD_TABS', tabObj)
    }
  },
  { deep: true, immediate: true }
)

</script>
<style>
html,body,#app{
  height: 100%;
  width: 100%;
  margin: 0;
  padding: 0;
  overflow-x: hidden; /* 防止横向滚动条 */
}

.app-container{
  padding: 20px;
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
}
</style>