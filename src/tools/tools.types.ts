import type { Component } from 'vue';

export interface Tool {
  name: string
  title?: string // 검색 결과에 보일 제목. 없으면 name
  path: string
  description: string
  keywords: string[]
  component: () => Promise<Component>
  icon: Component
  redirectFrom?: string[]
  isNew: boolean
  createdAt?: Date
}

export interface ToolCategory {
  name: string
  components: Tool[]
}

export type ToolWithCategory = Tool & { category: string };
