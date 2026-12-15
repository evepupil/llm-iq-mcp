import { defineConfig } from 'vitest/config'

// 本机内存紧，限制并发 worker 数。
export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    maxWorkers: 2,
  },
})
