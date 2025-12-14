<template>
  <div class="app-container">

      <el-row  class="header">

        <el-button type="success" :icon="DocumentAdd" @click="handleDialogValue()" >新增</el-button>
      </el-row>

    <el-table
        :data="tableData"
        style="width: 100%; margin-bottom: 20px"
        row-key="id"
        border
        stripe
        default-expand-all
        :tree-props="{ children: 'children', hasChildren: 'hasChildren' }"
    >
      <el-table-column prop="name" label="菜单名称"  width="180" />
      <el-table-column prop="icon" label="图标"  width="70" align="center">
        <template v-slot="scope">
          <span>{{scope.row.icon}}</span>
        </template>
      </el-table-column>
      <el-table-column prop="order_num" label="排序"  width="70" align="center"/>
      <el-table-column prop="perms" label="权限标识"  width="200" />
      <el-table-column prop="path" label="组件路径"  width="180" />
      <el-table-column prop="menu_type" label="菜单类型"  width="120" align="center">
        <template v-slot="scope">
          <el-tag size="small" v-if="scope.row.menu_type === 'M'" type="danger" effect="dark">目录</el-tag>
					<el-tag size="small" v-else-if="scope.row.menu_type === 'C'" type="success" effect="dark">菜单</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="create_time" label="创建时间"  align="center"/>
      <el-table-column prop="action" label="操作" width="300" fixed="right" align="center">
        <template v-slot="scope" >
          <el-button  type="primary" :icon="Edit" @click="handleDialogValue(scope.row.id)" />
          <el-popconfirm   title="您确定要删除这条记录吗？" @confirm="handleDelete(scope.row.id)">
            <template #reference>
              <el-button  type="danger" :icon="Delete"/>
            </template>
          </el-popconfirm>
        </template>
      </el-table-column>
    </el-table>

  </div>

  <Dialog v-model="dialogVisible" :tableData="tableData" :dialogVisible="dialogVisible" :id="id" :dialogTitle="dialogTitle" @initMenuList="initMenuList"></Dialog>
</template>

<script setup>
import { Search ,Delete,DocumentAdd ,Edit, Tools, RefreshRight} from '@element-plus/icons-vue'
import { ref } from 'vue'
import requestUtil,{getServerUrl} from "@/utils/request";
import { ElMessage, ElMessageBox } from 'element-plus'
import Dialog from './components/dialog.vue'

const tableData = ref([])

const id=ref(-1)

const dialogVisible=ref(false)

const dialogTitle=ref('')

const handleDialogValue=(menuId)=>{
  if(menuId){
    id.value=menuId;
    dialogTitle.value="菜单修改"
  }else{
    id.value=-1;
    dialogTitle.value="菜单添加"
  }
  dialogVisible.value=true
}

const initMenuList=async()=>{
  try {
    const res=await requestUtil.get("menu/treeList");
    const data = res.data
    if (data.code == 200) {
      // 统一响应格式：data.data.treeList 或 data.treeList
      tableData.value = data.data?.treeList || data.treeList || []
    } else {
      ElMessage.error(data.msg || '获取菜单列表失败')
      tableData.value = []
    }
  } catch (error) {
    console.error('获取菜单列表失败:', error)
    ElMessage.error('获取菜单列表失败，请稍后重试')
    tableData.value = []
  }
}


initMenuList();


const handleDelete=async (id)=>{
  const res=await requestUtil.del("menu/action?id=" + id)
  if(res.data.code==200){
    ElMessage({
      type: 'success',
      message: '执行成功!'
    })
    initMenuList();
  }else{
    ElMessage({
      type: 'error',
      message: res.data.msg,
    })
  }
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
