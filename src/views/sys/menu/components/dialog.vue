<template>
  <el-dialog
    :model-value="dialogVisible"
    :title="dialogTitle"
    width="30%"
    @close="handleClose"
  >

    <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-width="100px"
    >

      <el-form-item label="上级菜单" prop="parent_id">
        <el-select v-model="form.parent_id" placeholder="请选择上级菜单" clearable style="width: 100%">
          <el-option label="顶级菜单" :value="0"></el-option>
          <template v-for="item in tableData" :key="item.id">
            <el-option :label="item.name" :value="item.id"></el-option>
            <template v-if="item.children && Array.isArray(item.children) && item.children.length > 0">
              <template v-for="child in item.children" :key="child.id">
                <el-option :label="'    -- ' + child.name" :value="child.id"></el-option>
              </template>
            </template>
          </template>
        </el-select>
      </el-form-item>

      <el-form-item label="菜单类型" prop="menu_type" label-width="100px">
        <el-radio-group v-model="form.menu_type" @change="handleMenuTypeChange">
          <el-radio :label="'M'">目录</el-radio>
          <el-radio :label="'C'">菜单</el-radio>
        </el-radio-group>
        <div style="font-size: 12px; color: #909399; margin-top: 5px;">
          目录：用于分组，不生成路由；菜单：会生成实际路由页面
        </div>
      </el-form-item>

      <el-form-item label="菜单图标" prop="icon">
        <el-input v-model="form.icon" />
      </el-form-item>

      <el-form-item label="菜单名称" prop="name">
        <el-input v-model="form.name" />
      </el-form-item>

      <el-form-item label="权限标识" prop="perms">
        <el-input v-model="form.perms" />
      </el-form-item>

      <el-form-item label="路由路径" prop="path">
        <el-input v-model="form.path" placeholder="如：/parking/vehicle" />
        <div style="font-size: 12px; color: #909399; margin-top: 5px;">
          目录类型可为空，菜单类型建议填写
        </div>
      </el-form-item>

      <el-form-item label="组件路径" prop="component">
        <el-input v-model="form.component" placeholder="如：parking/Vehicle" />
        <div style="font-size: 12px; color: #909399; margin-top: 5px;">
          目录类型可为空，菜单类型必须填写（相对于views目录）
        </div>
      </el-form-item>

      <el-form-item label="显示顺序" prop="order_num" >
					<el-input-number v-model="form.order_num" :min="1" label="显示顺序"></el-input-number>
				</el-form-item>

      <el-form-item label="备注" prop="remark">
        <el-input v-model="form.remark" type="textarea" :rows="3" placeholder="请输入备注信息（可选）"/>
      </el-form-item>



    </el-form>
    <template #footer>
      <span class="dialog-footer">
        <el-button type="primary" @click="handleConfirm">确认</el-button>
        <el-button  @click="handleClose">取消</el-button>
      </span>
    </template>
  </el-dialog>
</template>

<script setup>

import {defineEmits, defineProps, ref, watch} from "vue";
import requestUtil,{getServerUrl} from "@/utils/request";
import { ElMessage } from 'element-plus'

  const tableData=ref([])


  const props=defineProps(
      {
        id:{
          type:Number,
          default:-1,
          required:true
        },
        dialogTitle:{
          type:String,
          default:'',
          required:true
        },
        dialogVisible:{
          type:Boolean,
          default:false,
          required:true
        },
        tableData:{
          type:Array,
          default:[],
          required:true
        }
      }
  )


const form=ref({
  id:-1,
  parent_id:0,
  menu_type:"M",
  icon:'',
  name:'',
  perms:'',
  path:'',
  component:'',
  order_num:1,
  remark:''
})


const rules=ref({
  name: [
    { required: true, message: "菜单名称不能为空", trigger: "blur" },
    { min: 1, max: 50, message: "菜单名称长度在1到50个字符", trigger: "blur" }
  ],
  menu_type: [
    { required: true, message: "请选择菜单类型", trigger: "change" }
  ],
  order_num: [
    { required: true, message: "显示顺序不能为空", trigger: "blur" },
    { type: 'number', min: 1, message: "显示顺序必须大于0", trigger: "blur" }
  ]
})

const formRef=ref(null)

const handleMenuTypeChange = (value) => {
  // 菜单类型改变时的处理
  if (value === 'M') {
    // 目录类型时，组件路径可以为空
    // 不做强制要求
  } else {
    // 菜单类型时，建议填写组件路径
  }
}

const initFormData=async(id)=>{
  try {
    const res=await requestUtil.get("menu/action?id="+id);
    console.log('菜单数据响应:', res.data);
    
    if (res.data && res.data.code === 200) {
      // 后端返回格式: { code: 200, msg: "获取成功", data: { menu: {...} } }
      // 根据 BaseAPIView.success_response 的实现，数据在 data.data.menu 中
      const menuData = res.data.data?.menu;
      
      if (!menuData) {
        console.error('菜单数据不存在，响应结构:', res.data);
        ElMessage.error('获取菜单信息失败：数据格式错误');
        return;
      }
      
      console.log('解析后的菜单数据:', menuData);
      
      // 安全地设置表单数据
      form.value = {
        id: menuData.id || -1,
        parent_id: (menuData.parent_id === null || menuData.parent_id === '' || menuData.parent_id === undefined) ? 0 : Number(menuData.parent_id),
        menu_type: menuData.menu_type || 'M',
        icon: menuData.icon || '',
        name: menuData.name || '',
        perms: menuData.perms || '',
        path: menuData.path || '',
        component: menuData.component || '',
        order_num: menuData.order_num || 1,
        remark: menuData.remark || ''
      };
      
      console.log('表单数据已设置:', form.value);
    } else {
      ElMessage.error(res.data?.msg || '获取菜单信息失败');
    }
  } catch (error) {
    console.error('获取菜单信息失败:', error);
    ElMessage.error('获取菜单信息失败，请稍后重试');
  }
}



  watch(
      ()=>props.dialogVisible,
      (newVal)=>{
        if(newVal){
          let id=props.id;
          tableData.value=props.tableData;
          if(id!=-1){
            initFormData(id)
          }else{
            // 重置表单为默认值
            form.value={
              id:-1,
              parent_id:0,
              menu_type:"M",
              icon:'',
              name:'',
              perms:'',
              path:'',
              component:'',
              order_num:1,
              remark:''
            }
            // 重置表单验证
            if (formRef.value) {
              formRef.value.clearValidate();
            }
          }
        }
      },
      { immediate: false }
  )


  const emits=defineEmits(['update:modelValue','initMenuList'])

  const handleClose=()=>{
    if (formRef.value) {
      formRef.value.resetFields()
    }
    emits('update:modelValue',false)
  }

  const handleConfirm=()=>{
    formRef.value.validate(async(valid)=>{
      if(valid){
        try {
          // 确保 parent_id 是数字类型
          const saveData = {
            ...form.value,
            parent_id: form.value.parent_id === '' || form.value.parent_id === null ? 0 : Number(form.value.parent_id)
          }
          
          let result=await requestUtil.post("menu/save", saveData);
          let data=result.data;
          if(data.code==200){
            ElMessage.success("执行成功！")
            formRef.value.resetFields();
            emits("initMenuList")
            handleClose();
          }else{
            ElMessage.error(data.msg || data.info || "保存失败");
          }
        } catch (error) {
          console.error("保存菜单失败:", error);
          ElMessage.error(error.response?.data?.msg || error.response?.data?.info || "保存失败，请重试");
        }
      }else{
        ElMessage.warning("请填写完整的表单信息")
      }
    })
  }

</script>

<style scoped>

</style>