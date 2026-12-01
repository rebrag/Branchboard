import { createRouter, createWebHistory, type RouteLocationNormalized } from 'vue-router'

import { appConfig } from '@/config'
import TodayView from '@/views/TodayView.vue'

declare module 'vue-router' {
  interface RouteMeta {
    title?: string
  }
}

const customerIdProps = (route: RouteLocationNormalized) => ({
  customerId: Number(route.params.id),
})

export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'today',
      component: TodayView,
      meta: { title: 'Today' },
    },
    {
      path: '/customers',
      name: 'customers',
      component: () => import('@/views/CustomersView.vue'),
      meta: { title: 'Customers' },
    },
    {
      path: '/customers/:id(\\d+)',
      name: 'customer',
      component: () => import('@/views/CustomerProfileView.vue'),
      props: customerIdProps,
      meta: { title: 'Customer profile' },
    },
    {
      path: '/customers/:id(\\d+)/open-account',
      name: 'open-account',
      component: () => import('@/views/OpenAccountView.vue'),
      props: customerIdProps,
      meta: { title: 'Open account' },
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: () => import('@/views/NotFoundView.vue'),
      meta: { title: 'Page not found' },
    },
  ],
  scrollBehavior(_to, _from, savedPosition) {
    return savedPosition ?? { top: 0 }
  },
})

router.afterEach((to) => {
  const title = to.meta.title
  document.title = title
    ? `${title} · ${appConfig.appName}`
    : `${appConfig.appName} · ${appConfig.bankName}`
})
