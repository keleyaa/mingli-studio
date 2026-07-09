import { ref } from 'vue';

const VALID_ROUTES = ['home', 'workshop', 'compare', 'favorites'];

function parseRoute() {
  const hash = window.location.hash.replace('#/', '').replace('#', '');
  return VALID_ROUTES.includes(hash) ? hash : 'home';
}

const route = ref(parseRoute());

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

window.addEventListener('popstate', () => { route.value = parseRoute(); });
window.addEventListener('hashchange', () => { route.value = parseRoute(); });
