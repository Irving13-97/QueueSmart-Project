import { apiRequest, getCurrentUser } from './api';

export async function getNotifications() {
  const user = getCurrentUser();
  const query = user ? `?userId=${user.id}` : '';
  return apiRequest(`/api/notifications${query}`);
}

export async function markNotificationViewed(id) {
  return apiRequest(`/api/notifications/${id}/viewed`, { method: 'PATCH' });
}

// Browsers only show the permission prompt when this runs during a user action, like a click.
export async function requestBrowserNotificationPermission() {
  if ('Notification' in window && Notification.permission === 'default') {
    await Notification.requestPermission();
  }
}

export async function showNewBrowserNotifications() {
  const user = getCurrentUser();

  if (!user || !('Notification' in window) || Notification.permission !== 'granted') {
    return;
  }

  const notifications = await getNotifications();
  const unseen = notifications.filter((note) => note.status === 'sent').reverse();

  for (const note of unseen) {
    new Notification('QueueSmart', { body: note.message, tag: `queuesmart-${note.id}` });
    await markNotificationViewed(note.id);
  }
}

export async function addNotification(message) {
  const user = getCurrentUser();
  return apiRequest('/api/notifications', {
    method: 'POST',
    body: JSON.stringify({ userId: user?.id, message }),
  });
}
