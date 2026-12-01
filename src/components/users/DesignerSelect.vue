<template>
  <el-select
    :model-value="modelValue"
    :placeholder="placeholder"
    clearable
    filterable
    remote
    :remote-method="searchDesigners"
    :loading="loading"
    style="width: 100%"
    @update:model-value="updateValue"
  >
    <el-option
      v-for="user in options"
      :key="user.id"
      :label="formatUserLabel(user)"
      :value="user.id"
    />
  </el-select>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import instance from '@/config/axios'
import {
  getAdminRoles,
  searchAdminUsers,
  type AdminUserOption,
} from '@/api/wristo/adminUsers'

const props = withDefaults(defineProps<{
  modelValue?: number
  placeholder: string
  merchantTransfer?: boolean
  roleCode?: string
}>(), { roleCode: 'ROLE_DESIGNER' })

const emit = defineEmits<{
  (event: 'update:modelValue', value?: number): void
}>()

const options = ref<AdminUserOption[]>([])
const loading = ref(false)
let designerRoleId: number | undefined
let roleResolved = false
let requestSequence = 0

const resolveDesignerRoleId = async () => {
  if (roleResolved) return designerRoleId

  const response = await getAdminRoles()
  designerRoleId = response.data?.find((role) => role.roleCode === props.roleCode)?.id
  roleResolved = true
  return designerRoleId
}

const isDesigner = (user: AdminUserOption) => {
  // The search endpoint already filters by roleId and may omit role details.
  if (!Array.isArray(user.roles) || user.roles.length === 0) return true
  return user.roles.some((role) => (
    role.roleCode === props.roleCode ||
    (designerRoleId !== undefined && role.id === designerRoleId)
  ))
}

const searchDesigners = async (query: string) => {
  const keyword = query.trim()
  const sequence = ++requestSequence
  if (!keyword) {
    options.value = []
    return
  }

  loading.value = true
  try {
    if (props.merchantTransfer) {
      const response = await instance.get('/dsn/merchant-transfers/targets', { params: { keyword } })
      if (sequence === requestSequence) options.value = response.data || []
      return
    }
    const roleId = await resolveDesignerRoleId()
    if (sequence !== requestSequence) return
    if (roleId === undefined) {
      options.value = []
      return
    }
    const response = await searchAdminUsers(keyword, 20, roleId)
    if (sequence !== requestSequence) return
    options.value = (response.data || [])
      .filter((user) => Number.isFinite(user.id))
      .filter(isDesigner)
  } finally {
    if (sequence === requestSequence) loading.value = false
  }
}

const formatUserLabel = (user: AdminUserOption) => {
  const email = user.email ? ` - ${user.email}` : ''
  return `${user.username}${email} - (${user.id})`
}

const updateValue = (value?: number) => {
  emit('update:modelValue', value)
}
</script>
