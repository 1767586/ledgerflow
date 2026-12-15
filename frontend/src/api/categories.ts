/**
 * 分类接口（管理页完整集）。
 *
 *   GET    /api/v1/categories                    → 启用分类平铺（账目编辑器下拉，可按 type/keyword 过滤）
 *   GET    /api/v1/categories?includeDisabled=true → 含停用全量（管理页用）
 *   GET    /api/v1/categories/tree?type=          → 分类树（含停用项，管理页展示用）
 *   POST   /api/v1/categories                    → 创建（支持 parentId；父子 type 必须一致）
 *   PATCH  /api/v1/categories/:id                → 编辑（type/parent 变更含兼容性校验）
 *   DELETE /api/v1/categories/:id                → 删除（引用/system/有子级→停用；否则硬删）
 */

import { apiClient } from './client';
import type { Category, CategoryTreeNode, CategoryType, DeleteResult } from './types';

export interface QueryCategoriesParams {
  type?: CategoryType;
  keyword?: string;
}

export interface QueryCategoryTreeParams {
  type?: CategoryType;
}

export interface CreateCategoryPayload {
  name: string;
  type: CategoryType;
  parentId?: number | null;
  sortOrder?: number;
}

export interface UpdateCategoryPayload {
  name?: string;
  type?: CategoryType;
  /** 传 null 可提升为根级 */
  parentId?: number | null;
  sortOrder?: number;
  enabled?: boolean;
}

export const categoryApi = {
  /** 启用分类平铺（账目编辑器下拉；不含停用项） */
  async list(params?: QueryCategoriesParams): Promise<Category[]> {
    const { data } = await apiClient.get<Category[]>('/categories', { params });
    return data;
  },

  /** 全量平铺（含停用项，管理页用） */
  async listAll(params?: QueryCategoriesParams): Promise<Category[]> {
    const { data } = await apiClient.get<Category[]>('/categories', {
      params: { ...params, includeDisabled: true },
    });
    return data;
  },

  /** 分类树（含停用项） */
  async tree(params?: QueryCategoryTreeParams): Promise<CategoryTreeNode[]> {
    const { data } = await apiClient.get<CategoryTreeNode[]>('/categories/tree', { params });
    return data;
  },

  async create(payload: CreateCategoryPayload): Promise<Category> {
    const { data } = await apiClient.post<Category>('/categories', payload);
    return data;
  },

  async update(id: number, payload: UpdateCategoryPayload): Promise<Category> {
    const { data } = await apiClient.patch<Category>(`/categories/${id}`, payload);
    return data;
  },

  async remove(id: number): Promise<DeleteResult> {
    const { data } = await apiClient.delete<DeleteResult>(`/categories/${id}`);
    return data;
  },
};
