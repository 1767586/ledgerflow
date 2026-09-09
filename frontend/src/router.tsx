import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './layouts/AppLayout';
import { LoginPage } from './pages/Login';
import { DashboardPage } from './pages/Dashboard';
import { TransactionsListPage, TransactionEditorPage } from './pages/Transactions';
import { CategoriesPage } from './pages/Categories';
import { AccountsPage } from './pages/Accounts';
import { TagsPage } from './pages/Tags';
import { ReportsPage } from './pages/Reports';
import { SettingsPage } from './pages/Settings';
import { BudgetsPage } from './pages/Budgets';
import { ImportExportPage } from './pages/ImportExport';

/**
 * 路由表（与 design/DESIGN_NOTES.md §五路由结构一致）：
 *   /login                       → P01
 *   /                            → P02 仪表盘
 *   /transactions                → P03 列表
 *   /transactions/new            → P04 新增
 *   /transactions/:id/edit       → P04 编辑
 *   /categories                  → P05
 *   /accounts                    → P06
 *   /tags                        → P07
 *   /reports                     → P08
 *   /settings                    → P09
 *   /budgets                     → P10（第二阶段占位）
 *   /import-export               → P11（第二阶段占位）
 *
 * 阶段 1 不挂任何守卫（auth guard 在阶段 2 实现）。
 */
export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        <Route element={<AppLayout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/transactions" element={<TransactionsListPage />} />
          <Route path="/transactions/new" element={<TransactionEditorPage mode="new" />} />
          <Route path="/transactions/:id/edit" element={<TransactionEditorPage mode="edit" />} />
          <Route path="/categories" element={<CategoriesPage />} />
          <Route path="/accounts" element={<AccountsPage />} />
          <Route path="/tags" element={<TagsPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/budgets" element={<BudgetsPage />} />
          <Route path="/import-export" element={<ImportExportPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
