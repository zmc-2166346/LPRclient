<template>
  <div class="app-container">

    <el-table
        :data="tableData"
        stripe
        style="width: 100%"
       >
      <el-table-column prop="id" label="编号" width="100" align="center"/>
     <el-table-column prop="carimage" label="汽车图像" width="300" align="center">
        <template v-slot="scope">
          <img :src="getServerUrl()+'media/images/'+scope.row.carimage" width="200" height="200"/>
        </template>
      </el-table-column>
      <el-table-column prop="result" label="识别结果" width="200" align="center"/>
      <el-table-column prop="username" label="检测用户" width="150" align="center"/>
      <el-table-column prop="create_time" label="创建时间"  align="center" :formatter="formatDate"/>
    </el-table>
    <el-pagination
        v-model:currentPage="queryForm.pageNum"
        v-model:page-size="queryForm.pageSize"
        :page-sizes="[10, 20, 30, 40,50]"
        layout="total, sizes, prev, pager, next, jumper"
        :total="total"
        @size-change="handleSizeChange"
        @current-change="handleCurrentChange"
    />
  </div>
</template>

<script setup>
import {ref} from "vue";
import requestUtil,{getServerUrl} from "@/utils/request";
import { ElMessage, ElMessageBox } from 'element-plus'


const tableData=ref([])

const total=ref(0)

const queryForm=ref({
  pageNum:1,
  pageSize:10
})


const id=ref(-1)


const initCarList=async()=>{
  try {
    const res=await requestUtil.post("lprs/list",queryForm.value)
    const data = res.data
    if (data.code == 200) {
      // 统一响应格式：data.data.carList 或 data.carList
      const result = data.data || data
      tableData.value = result.carList || []
      total.value = result.total || 0
    } else {
      ElMessage.error(data.msg || '获取记录失败')
      tableData.value = []
      total.value = 0
    }
  } catch (error) {
    console.error('获取记录失败:', error)
    ElMessage.error('获取记录失败，请稍后重试')
    tableData.value = []
    total.value = 0
  }
}
initCarList()

const handleSizeChange=(pageSize)=>{
  queryForm.value.pageNum=1;
  queryForm.value.pageSize=pageSize;
  initCarList();
}

const handleCurrentChange=(pageNum)=>{
  queryForm.value.pageNum=pageNum;
  initCarList();
}

const formatDate=( row,column)=>{
  let date=new Date(row.create_time)
  return date.getFullYear()+"-"+(date.getMonth()+1)+"-"+date.getDate()+" "+date.getUTCHours()+":"+date.getMinutes()+":"+date.getSeconds()
}

</script>

<style lang="scss" scoped>
.el-tag--small {
  margin-left: 5px;
}
/* 使用统一的表格样式 */

.header {
  padding-bottom: 16px;
  box-sizing: border-box;
}

.el-pagination {
  float: right;
  padding: 20px;
  box-sizing: border-box;
}
</style>
