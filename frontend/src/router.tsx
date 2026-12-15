import { lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './layouts/AppLayout';
import { LoginPage } from './pages/Login';
import { SetupPage } from './pages/Setup';
import { RedirectIfAuthenticated, RequireAuth } from './components/RequireAuth';

// Keep the login route light; Vite fetches a business page on first navigation.
const DashboardPage = lazy(() =>
  import('./pages/Dashboard').then((m) => ({ default: m.DashboardPage })),
);
const TransactionsListPage = lazy(() =>
  import('./pages/Transactions').then((m) => ({ default: m.TransactionsListPage })),
);
const TransactionEditorPage = lazy(() =>
  import('./pages/Transactions/editor').then((m) => ({ default: m.TransactionEditorPage })),
);
const CategoriesPage = lazy(() =>
  import('./pages/Categories').then((m) => ({ default: m.CategoriesPage })),
);
const AccountsPage = lazy(() =>
  import('./pages/Accounts').then((m) => ({ default: m.AccountsPage })),
);
const TagsPage = lazy(() => import('./pages/Tags').then((m) => ({ default: m.TagsPage })));
const ReportsPage = lazy(() => import('./pages/Reports').then((m) => ({ default: m.ReportsPage })));
const SettingsPage = lazy(() =>
  import('./pages/Settings').then((m) => ({ default: m.SettingsPage })),
);
const BudgetsPage = lazy(() => import('./pages/Budgets').then((m) => ({ default: m.BudgetsPage })));
const ImportExportPage = lazy(() =>
  import('./pages/ImportExport').then((m) => ({ default: m.ImportExportPage })),
);

interface AppRouterProps {
  initialized: boolean;
  onSetupComplete: () => void;
}

export function AppRouter({ initialized, onSetupComplete }: AppRouterProps) {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/setup"
          element={
            initialized ? (
              <Navigate to="/login" replace />
            ) : (
              <SetupPage onSetupComplete={onSetupComplete} />
            )
          }
        />

        <Route
          path="/login"
          element={
            initialized ? (
              <RedirectIfAuthenticated>
                <LoginPage />
              </RedirectIfAuthenticated>
            ) : (
              <Navigate to="/setup" replace />
            )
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
