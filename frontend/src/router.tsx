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
import { RedirectIfAuthenticated, RequireAuth } from './components/RequireAuth';

/**
 * 路由表：
 *   /login                       → P01（已登录则跳 /）
 *   /                            → P02 仪表盘
 *   /transactions                → P03 列表
 *   /transactions/new            → P04 新增
 *   /transactions/:id/edit       → P04 编辑
 *   /categories /accounts /tags /reports /settings
 *   /budgets /import-export      → 第二阶段占位
 *
 * 阶段 2：所有受保护路由使用 <RequireAuth> 包裹；登录页使用 <RedirectIfAuthenticated>。
 */
export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/login"
          element={
            <RedirectIfAuthenticated>
              <LoginPage />
            </RedirectIfAuthenticated>
          }
        />

        <Route
          element={
            <RequireAuth>
              <AppLayout />
            </RequireAuth>
          }
        >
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
