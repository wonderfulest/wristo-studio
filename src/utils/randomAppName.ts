import { customAlphabet } from 'nanoid'

const suffix = customAlphabet('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', 6)

export function randomAppName() {
  return `App${suffix()}`
}
