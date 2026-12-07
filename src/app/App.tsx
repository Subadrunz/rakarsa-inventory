import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './AuthContext';
import { AppShell } from './AppShell';
import { RequireAuth, RequirePermission } from './RouteGuards';
import { LoginPage } from '../features/auth/LoginPage';
import { NotFoundPage } from '../features/auth/StatusPages';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { ItemsPage } from '../features/items/ItemsPage';
import { ItemDetailPage } from '../features/items/ItemDetailPage';
import { CategoriesPage } from '../features/categories/CategoriesPage';
import { CategoryDetailPage } from '../features/categories/CategoryDetailPage';
import { SuppliersPage } from '../features/suppliers/SuppliersPage';
import { SupplierDetailPage } from '../features/suppliers/SupplierDetailPage';
import { MovementsPage } from '../features/movements/MovementsPage';
import { AccessPage } from '../features/access/AccessPage';

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />

          <Route element={<RequireAuth />}>
            <Route element={<AppShell />}>
              <Route path="/" element={<DashboardPage />} />

              <Route
                path="/barang"
                element={
                  <RequirePermission permission="items.read">
                    <ItemsPage />
                  </RequirePermission>
                }
              />
              <Route
                path="/barang/:id"
                element={
                  <RequirePermission permission="items.read">
                    <ItemDetailPage />
                  </RequirePermission>
                }
              />

              <Route
                path="/kategori"
                element={
                  <RequirePermission permission="categories.read">
                    <CategoriesPage />
                  </RequirePermission>
                }
              />
              <Route
                path="/kategori/:id"
                element={
                  <RequirePermission permission="categories.read">
                    <CategoryDetailPage />
                  </RequirePermission>
                }
              />

              <Route
                path="/pemasok"
                element={
                  <RequirePermission permission="suppliers.read">
                    <SuppliersPage />
                  </RequirePermission>
                }
              />
              <Route
                path="/pemasok/:id"
                element={
                  <RequirePermission permission="suppliers.read">
                    <SupplierDetailPage />
                  </RequirePermission>
                }
              />

              <Route
                path="/mutasi"
                element={
                  <RequirePermission permission="movements.read">
                    <MovementsPage />
                  </RequirePermission>
                }
              />

              <Route
                path="/akses"
                element={
                  <RequirePermission permission="access.manage">
                    <AccessPage />
                  </RequirePermission>
                }
              />

              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
