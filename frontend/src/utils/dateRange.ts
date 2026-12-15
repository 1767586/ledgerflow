/**
 * 时间预设 → 起止日期。账目列表与报表页共用（REQUIREMENTS §8.5 preset）。
 *
 * 约定：
 *   - today / 7d / 30d：闭区间，to = 今天；
 *   - month：当月 1 日至今天（未来账目后端禁止，故到当天即可）；
 *   - all：全部（列表页无日期限制 = 后端默认，故此预设仅列表页使用；
 *         报表接口默认本月，若需"全部时间"请从远端最早日期起算，暂不提供）；
 *   - custom：由调用方显式传 from / to。
 */

import dayjs from 'dayjs';
import type { TimePreset } from '../constants/ledger';

export interface DateRange {
  /** YYYY-MM-DD，缺省表示不限 */
  from?: string;
  to?: string;
}

export function presetToRange(preset: Exclude<TimePreset, 'custom'>): DateRange {
  const today = dayjs();
  const to = today.format('YYYY-MM-DD');
  switch (preset) {
    case 'today':
      return { from: to, to };
    case '7d':
      return { from: today.subtract(6, 'day').format('YYYY-MM-DD'), to };
    case '30d':
      return { from: today.subtract(29, 'day').format('YYYY-MM-DD'), to };
    case 'all':
      return {};
    case 'month':
    default:
      return { from: today.startOf('month').format('YYYY-MM-DD'), to };
  }
}
