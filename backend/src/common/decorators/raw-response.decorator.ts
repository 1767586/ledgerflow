import { SetMetadata } from '@nestjs/common';

/** ResponseInterceptor 读取该元数据，命中则跳过统一信封（用于文件下载等原始响应） */
export const RAW_RESPONSE_KEY = 'ledgerflow:raw_response';

/** 标记某 controller 方法直接返回原始响应体，不包 {code,message,data} 信封 */
export const RawResponse = () => SetMetadata(RAW_RESPONSE_KEY, true);
