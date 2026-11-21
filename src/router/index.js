import { createRouter, createWebHistory } from 'vue-router';
import CalendarView from '../views/CalendarView.vue';
import FriendsView from '../views/FriendsView.vue';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'calendar', component: CalendarView },
    { path: '/friends', name: 'friends', component: FriendsView },
    { path: '/:pathMatch(.*)*', redirect: '/' }
  ]
});

export default router;
