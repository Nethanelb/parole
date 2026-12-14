import { useRegisterSW } from 'virtual:pwa-register/preact';
import { Home } from '../screens/Home';
import { Placeholder } from '../screens/Placeholder';
import { useRoute } from './router';

export function App() {
  const route = useRoute();
  const {
    needRefresh: [updateReady],
    updateServiceWorker,
  } = useRegisterSW();

  switch (route.name) {
    case 'home':
      return (
        <Home stars={0} updateReady={updateReady} onUpdate={() => updateServiceWorker(true)} />
      );
    case 'calm':
      return <Placeholder title="calm.title" />;
    case 'play':
    case 'parent':
      return <Placeholder title="app.title" />;
  }
}
