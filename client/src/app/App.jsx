import { Providers } from './providers.jsx';
import { AuthProvider } from '../features/auth/AuthContext.jsx';
import { AppRouter } from './router.jsx';
import { Toaster } from '../components/ui/Toaster.jsx';

export default function App() {
  return (
    <Providers>
      <AuthProvider>
        <AppRouter />
        <Toaster />
      </AuthProvider>
    </Providers>
  );
}
