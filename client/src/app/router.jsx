import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';

import { RequireAuth } from '../features/auth/RequireAuth.jsx';
import { AppLayout } from '../components/layout/AppLayout.jsx';
import Login from '../pages/Login.jsx';
import Dashboard from '../pages/Dashboard.jsx';
import Articles from '../pages/Articles.jsx';
import Suppliers from '../pages/Suppliers.jsx';
import Customers from '../pages/Customers.jsx';
import CustomerDetail from '../pages/CustomerDetail.jsx';
import Orders from '../pages/Orders.jsx';
import Containers from '../pages/Containers.jsx';
import Warehouses from '../pages/Warehouses.jsx';
import WarehouseDetail from '../pages/WarehouseDetail.jsx';
import Stock from '../pages/Stock.jsx';
import Movements from '../pages/Movements.jsx';
import Journal from '../pages/Journal.jsx';
import Settings from '../pages/Settings.jsx';
import NotFound from '../pages/NotFound.jsx';

const router = createBrowserRouter([
  { path: '/login', element: <Login /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { path: '/', element: <Navigate to="/dashboard" replace /> },
          { path: '/dashboard', element: <Dashboard /> },
          { path: '/articles', element: <Articles /> },
          { path: '/suppliers', element: <Suppliers /> },
          { path: '/customers', element: <Customers /> },
          { path: '/customers/:id', element: <CustomerDetail /> },
          { path: '/orders', element: <Orders /> },
          { path: '/containers', element: <Containers /> },
          { path: '/warehouses', element: <Warehouses /> },
          { path: '/warehouses/:id', element: <WarehouseDetail /> },
          { path: '/stock', element: <Stock /> },
          { path: '/movements', element: <Movements /> },
          { path: '/journal', element: <Journal /> },
          { path: '/settings', element: <Settings /> },
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
]);

export function AppRouter() {
  return <RouterProvider router={router} />;
}
