import {
  Container,
  FileText,
  LayoutDashboard,
  Package,
  ScrollText,
  Settings,
  ShoppingCart,
  UserRound,
  Users,
  Warehouse,
} from 'lucide-react';

// Single source of truth for navigation: consumed by the sidebar and the dashboard launcher.
export const NAV_GROUPS = [
  {
    key: 'pilotage',
    labelKey: 'nav_groups.pilotage',
    items: [{ to: '/dashboard', pageKey: 'dashboard', labelKey: 'nav.dashboard', icon: LayoutDashboard }],
  },
  {
    key: 'supply',
    labelKey: 'nav_groups.supply',
    items: [
      { to: '/suppliers', pageKey: 'suppliers', labelKey: 'nav.suppliers', icon: Users },
      { to: '/customers', pageKey: 'customers', labelKey: 'nav.customers', icon: UserRound },
      { to: '/orders', pageKey: 'orders', labelKey: 'nav.orders', icon: ShoppingCart },
      { to: '/containers', pageKey: 'containers', labelKey: 'nav.containers', icon: Container },
    ],
  },
  {
    key: 'stock',
    labelKey: 'nav_groups.stock',
    items: [
      { to: '/warehouses', pageKey: 'warehouses', labelKey: 'nav.warehouses', icon: Warehouse },
      { to: '/stock', pageKey: 'stock', labelKey: 'nav.stock', icon: Package },
      { to: '/articles', pageKey: 'articles', labelKey: 'nav.articles', icon: Package },
      { to: '/movements', pageKey: 'movements', labelKey: 'nav.movements', icon: FileText },
    ],
  },
  {
    key: 'system',
    labelKey: 'nav_groups.system',
    items: [
      { to: '/journal', pageKey: 'journal', labelKey: 'nav.journal', icon: ScrollText },
      { to: '/settings', pageKey: 'settings', labelKey: 'nav.settings', icon: Settings },
    ],
  },
];
