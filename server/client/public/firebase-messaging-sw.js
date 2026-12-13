self.addEventListener("push", event => {
  const payload = event.data?.json();
  const data = payload?.data || payload?.notification;
  if (!data) return;
  event.waitUntil(self.registration.showNotification(data.title, {
    body: data.body, tag: data.voucherKey || data.taskKey || data.alertId, data: { voucherKey: data.voucherKey, taskId: data.taskId, alertId: data.alertId },
    actions: data.alertId ? [
      { action: "fed", title: "Repas donné" },
      { action: "later", title: "Dans 15 min" },
    ] : [],
  }));
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  if (event.notification.data?.voucherKey) {
    event.waitUntil(self.clients.openWindow("/vouchers"));
    return;
  }
  if (event.notification.data?.taskId) {
    event.waitUntil(self.clients.openWindow("/reminders"));
    return;
  }
  const id = event.notification.data?.alertId;
  const action = ["fed", "later"].includes(event.action) && id ? "#meal/" + id + "/" + event.action : "";
  event.waitUntil(self.clients.openWindow("/taco" + action));
});
