/**
 * 标签接口（管理页完整集）。
 *
 *   GET    /api/v1/tags                     → 启用标签平铺（账目编辑器多选下拉）
 *   GET    /api/v1/tags?includeDisabled=true → 含停用全量（管理页）
 *   POST   /api/v1/tags                     → 创建（同名自动恢复为启用态）
 *   PATCH  /api/v1/tags/:id                 → 重命名 / 启停
 *   DELETE /api/v1/tags/:id                 → 删除（引用→停用 mode=disabled / 无引用→硬删 mode=hard）
 */

import { apiClient } from './client';
import type { DeleteResult, Tag } from './types';

export interface CreateTagPayload {
  name: string;
}

export interface UpdateTagPayload {
  name?: string;
  enabled?: boolean;
}

export const tagApi = {
  /** 启用标签列表（账目编辑器多选；不含停用项） */
  async list(): Promise<Tag[]> {
    const { data } = await apiClient.get<Tag[]>('/tags');
    return data;
  },

  /** 全量列表（含停用项，管理页用） */
  async listAll(): Promise<Tag[]> {
    const { data } = await apiClient.get<Tag[]>('/tags', {
      params: { includeDisabled: true },
    });
    return data;
  },

  async create(payload: CreateTagPayload): Promise<Tag> {
    const { data } = await apiClient.post<Tag>('/tags', payload);
    return data;
  },

  async update(id: number, payload: UpdateTagPayload): Promise<Tag> {
    const { data } = await apiClient.patch<Tag>(`/tags/${id}`, payload);
    return data;
  },

  async remove(id: number): Promise<DeleteResult> {
    const { data } = await apiClient.delete<DeleteResult>(`/tags/${id}`);
    return data;
  },
};
