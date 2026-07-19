import { ref } from 'vue';

const VALID_ROUTES = ['home', 'workshop', 'compare', 'favorites'];

// Returns the matching route, or null when the current hash isn't one of
// ours — e.g. the "#main-content" accessibility skip-link anchor. Returning
// null (instead of defaulting to 'home') lets callers leave the current
// route untouched instead of silently navigating away.
function parseRoute() {
  const hash = window.location.hash.replace('#/', '').replace('#', '');
  return VALID_ROUTES.includes(hash) ? hash : null;
}

const route = ref(parseRoute() || 'home');

export function useRouter() {
  function navigate(target) {
    if (route.value !== target) {
      window.history.pushState(null, '', `#${target}`);
    }
    route.value = target;
    document.title = {
      home: '明理起名工作台',
      workshop: '命名工作台',
      compare: '原名对比',
      favorites: '收藏名字'
    }[target] || '明理起名工作台';
  }

  return { route, navigate };
}

function syncRouteFromHash() {
  const next = parseRoute();
  if (next) route.value = next;
}

window.addEventListener('popstate', syncRouteFromHash);
window.addEventListener('hashchange', syncRouteFromHash);
