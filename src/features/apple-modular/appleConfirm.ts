import { ElMessageBox } from 'element-plus'

export async function appleConfirm(message: string, title: string, action: string, cancel = '取消') {
  try {
    await ElMessageBox.confirm(message, title, {
      type: 'warning',
      confirmButtonText: action,
      cancelButtonText: cancel,
    })
    return true
  } catch (reason) {
    if (reason === 'cancel' || reason === 'close') return false
    throw reason
  }
}
