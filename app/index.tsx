import { useEffect, useState } from 'react';
import { Redirect } from 'expo-router';
import { useAuthStore } from '../lib/stores/auth';
import { useSignatureStore } from '../lib/stores/signatures';

export default function Index() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const { signatures, loadSignatures, isLoading } = useSignatureStore();
  const [hasChecked, setHasChecked] = useState(false);

  useEffect(() => {
    if (isAuthenticated && !hasChecked) {
      loadSignatures().then(() => setHasChecked(true));
    }
  }, [isAuthenticated, hasChecked, loadSignatures]);

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }

  if (!hasChecked || isLoading) {
    return null; // Still loading
  }

  // First-time user → setup flow
  if (signatures.length === 0) {
    return <Redirect href="/setup" />;
  }

  return <Redirect href="/(tabs)/signatures" />;
}
