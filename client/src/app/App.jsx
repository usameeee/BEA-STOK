import { Providers } from './providers.jsx';
import { AuthProvider } from '../features/auth/AuthContext.jsx';
import { AppRouter } from './router.jsx';

export default function App() {
  return (
    <Providers>
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </Providers>
  );
}
