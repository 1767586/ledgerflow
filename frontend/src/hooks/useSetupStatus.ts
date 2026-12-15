import { useCallback, useEffect, useState } from 'react';
import { authApi } from '../api/auth';

export type SetupStatus = 'checking' | 'required' | 'done';

/**
 * 启动时确认账本是否已经完成首次设置。
 * 查询失败时按已初始化处理，继续显示正常登录页，由登录请求给出具体报错。
 */
export function useSetupStatus(): {
  status: SetupStatus;
  markInitialized: () => void;
} {
  const [status, setStatus] = useState<SetupStatus>('checking');

  useEffect(() => {
    let cancelled = false;
    authApi
      .setupStatus()
      .then((result) => {
        if (!cancelled) setStatus(result.initialized ? 'done' : 'required');
      })
      .catch(() => {
        if (!cancelled) setStatus('done');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const markInitialized = useCallback(() => setStatus('done'), []);

  return { status, markInitialized };
}
