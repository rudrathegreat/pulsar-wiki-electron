const NOTIFICATION_DURATION_MS = 3000;
const notificationTimers = new WeakMap();

function showNotificationMessage(target, message) {
  clearTimeout(notificationTimers.get(target));
  target.textContent = message;
  target.hidden = false;
  notificationTimers.set(target, setTimeout(() => {
    target.hidden = true;
    notificationTimers.delete(target);
  }, NOTIFICATION_DURATION_MS));
}
