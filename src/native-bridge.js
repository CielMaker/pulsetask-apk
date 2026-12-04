import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

function toAndroidIntId(str) {
  let hash = 0;
  const s = String(str);
  for (let i = 0; i < s.length; i++) {
    hash = (hash << 5) - hash + s.charCodeAt(i);
    hash |= 0;
  }
  const positive = Math.abs(hash) % 2147483000;
  return positive === 0 ? 1001 : positive;
}

window.PulseNative = {
  isNative: Capacitor.isNativePlatform(),

  async init() {
    if (!this.isNative) return;
    try {
      await LocalNotifications.createChannel({
        id: 'pulsetask_alarms',
        name: 'PulseTask Alarms & Reminders',
        description: 'High-priority scheduled task alarms',
        importance: 5,
        visibility: 1,
        vibration: true,
        lights: true
      });

      await LocalNotifications.registerActionTypes({
        types: [
          {
            id: 'TASK_ALARM_ACTIONS',
            actions: [
              { id: 'done', title: 'Mark Done' },
              { id: 'snooze', title: 'Snooze 5m' }
            ]
          }
        ]
      });

      LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
        const taskId = event.notification?.extra?.taskId;
        if (!taskId || !window.handleNativeAction) return;
        window.handleNativeAction(event.actionId || 'tap', taskId);
      });
    } catch (e) {
      console.error('Native init error:', e);
    }
  },

  async requestPermissions() {
    if (!this.isNative) {
      if ('Notification' in window) {
        const res = await Notification.requestPermission();
        return res === 'granted';
      }
      return true;
    }
    try {
      const status = await LocalNotifications.requestPermissions();
      return status.display === 'granted';
    } catch (e) {
      return false;
    }
  },

  async scheduleTask(task) {
    if (!this.isNative || task.completed) return;
    const notifId = toAndroidIntId(task.id);
    const triggerDate = new Date(`${task.date}T${task.time}:00`);
    if (isNaN(triggerDate.getTime()) || triggerDate.getTime() <= Date.now()) return;

    try {
      await LocalNotifications.cancel({ notifications: [{ id: notifId }] });
      const scheduleObj = {
        at: triggerDate,
        allowWhileIdle: true
      };
      if (task.repeat === 'daily') {
        scheduleObj.repeats = true;
        scheduleObj.every = 'day';
      }

      await LocalNotifications.schedule({
        notifications: [
          {
            id: notifId,
            title: `⏰ ${task.title}`,
            body: task.description ? task.description : `Scheduled for ${task.time} • Tap to open PulseTask`,
            channelId: 'pulsetask_alarms',
            actionTypeId: 'TASK_ALARM_ACTIONS',
            schedule: scheduleObj,
            extra: { taskId: task.id }
          }
        ]
      });
    } catch (e) {
      console.error('Schedule error:', e);
    }
  },

  async cancelTask(taskId) {
    if (!this.isNative) return;
    try {
      await LocalNotifications.cancel({ notifications: [{ id: toAndroidIntId(taskId) }] });
    } catch (e) {}
  },

  async triggerInstantNotification(title, body, taskId = 'test') {
    if (!this.isNative) return false;
    try {
      await LocalNotifications.schedule({
        notifications: [
          {
            id: Math.floor(Math.random() * 900000) + 100000,
            title,
            body,
            channelId: 'pulsetask_alarms',
            actionTypeId: 'TASK_ALARM_ACTIONS',
            schedule: { at: new Date(Date.now() + 1000), allowWhileIdle: true },
            extra: { taskId }
          }
        ]
      });
      return true;
    } catch (e) {
      return false;
    }
  }
};
