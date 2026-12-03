import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

export const REMINDER_MESSAGE = "Don't forget to record today's expenses!";
export const REMINDER_STORAGE_KEY = 'dailyExpenseReminderPreferences';
export const REMINDER_ACTION_TYPE = 'expense-reminder-actions';
export const REMINDER_HORIZON_DAYS = 30;

export const RINGTONES = [
  { id: 'digital-alarm', name: 'Digital Alarm', file: 'reminder_digital_alarm.wav' },
  { id: 'marimba', name: 'Marimba', file: 'reminder_marimba.wav' },
  { id: 'universfield', name: 'Universfield', file: 'reminder_universfield.wav' },
  { id: 'positive', name: 'Positive', file: 'reminder_positive.wav' },
  { id: 'soft-back', name: 'Soft Back', file: 'reminder_soft_back.wav' },
  { id: 'soft-remove', name: 'Soft Remove', file: 'reminder_soft_remove.wav' },
  { id: 'female-4', name: 'Female 4', file: 'reminder_female_4.wav' },
  { id: 'female-ai-1', name: 'Bangla Voice 1', file: 'reminder_female_ai_1.wav' },
  { id: 'female-ai-2', name: 'Bangla Voice 2', file: 'reminder_female_ai_2.wav' },
  { id: 'female-ai-3', name: 'Bangla Voice 3', file: 'reminder_female_ai_3.wav' },
  { id: 'female-ai-alt', name: 'Female Voice English', file: 'reminder_female_ai_alt.wav' },
  { id: 'female-soft', name: 'Female Soft', file: 'reminder_female_soft.wav' },
  { id: 'male-1', name: 'Male 1', file: 'reminder_male_1.wav' },
  { id: 'male-2', name: 'Male 2', file: 'reminder_male_2.wav' },
  { id: 'male-professional', name: 'Male Pro', file: 'reminder_male_professional.wav' },
];

export const DEFAULT_REMINDER_PREFERENCES = {
  enabled: false,
  time: '22:00',
  smart: true,
  soundEnabled: true,
  ringtone: 'digital-alarm',
  snoozeMinutes: 10,
};

const DAILY_ID_BASE = 1200000000;
const TEST_NOTIFICATION_ID = 1201000000;
const SNOOZE_NOTIFICATION_ID = 1201000001;
const DAILY_KIND = 'daily-expense-reminder';
const TEST_KIND = 'expense-reminder-test';
const SNOOZE_KIND = 'expense-reminder-snooze';

let previewAudio;

export const isNativeNotificationPlatform = () => Capacitor.isNativePlatform();
export const currentTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local time';

export function loadReminderPreferences() {
  try {
    const saved = JSON.parse(localStorage.getItem(REMINDER_STORAGE_KEY) || '{}');
    const preferences = { ...DEFAULT_REMINDER_PREFERENCES, ...saved };
    return {
      ...preferences,
      ringtone: RINGTONES.some(item => item.id === preferences.ringtone) ? preferences.ringtone : RINGTONES[0].id,
    };
  } catch {
    return { ...DEFAULT_REMINDER_PREFERENCES };
  }
}

export function persistReminderPreferences(preferences) {
  localStorage.setItem(REMINDER_STORAGE_KEY, JSON.stringify(preferences));
}

const localDateKey = date => {
  const pad = value => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

const dayNotificationId = date => {
  const dayNumber = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  return DAILY_ID_BASE + dayNumber;
};

const ringtoneFor = preferences => RINGTONES.find(item => item.id === preferences.ringtone) || RINGTONES[0];
const channelIdFor = preferences => preferences.soundEnabled ? `expense-reminder-${ringtoneFor(preferences).id}-v1` : 'expense-reminder-silent-v1';
const soundFileFor = preferences => preferences.soundEnabled ? ringtoneFor(preferences).file : 'reminder_silent.wav';

const buildNotification = ({ id, at, preferences, kind = DAILY_KIND, date = localDateKey(at), body = REMINDER_MESSAGE }) => ({
  id,
  title: 'Expense Tracker',
  body,
  schedule: { at, allowWhileIdle: true },
  isExactNotification: false,
  actionTypeId: REMINDER_ACTION_TYPE,
  channelId: channelIdFor(preferences),
  sound: soundFileFor(preferences),
  smallIcon: 'ic_stat_wallet',
  iconColor: '#1677F3',
  autoCancel: true,
  foreground: true,
  extra: { kind, date },
});

export async function ensureReminderChannels() {
  if (Capacitor.getPlatform() !== 'android') return;
  await Promise.all([
    ...RINGTONES.map(ringtone => LocalNotifications.createChannel({
      id: `expense-reminder-${ringtone.id}-v1`,
      name: `${ringtone.name} expense reminders`,
      description: 'Daily reminders to record expenses',
      importance: 4,
      sound: ringtone.file,
      vibration: true,
      lights: true,
      lightColor: '#1677F3',
    })),
    LocalNotifications.createChannel({
      id: 'expense-reminder-silent-v1',
      name: 'Silent expense reminders',
      description: 'Daily reminders without a ringtone',
      importance: 3,
      sound: 'reminder_silent.wav',
      vibration: false,
      lights: true,
      lightColor: '#1677F3',
    }),
  ]);
}

export async function initializeReminderNotifications(onAction) {
  if (!isNativeNotificationPlatform()) return null;
  await ensureReminderChannels();
  await LocalNotifications.registerActionTypes({
    types: [{
      id: REMINDER_ACTION_TYPE,
      actions: [
        { id: 'add-expense', title: 'Add Expense', foreground: true },
        { id: 'snooze', title: 'Snooze' },
        { id: 'dismiss', title: 'Dismiss', destructive: true },
      ],
    }],
  });
  return LocalNotifications.addListener('localNotificationActionPerformed', event => onAction?.(event));
}

async function managedPendingNotifications({ includeSnooze = true } = {}) {
  if (!isNativeNotificationPlatform()) return [];
  const pending = await LocalNotifications.getPending();
  return pending.notifications.filter(notification => {
    const kind = notification.extra?.kind;
    return kind === DAILY_KIND || (includeSnooze && (kind === SNOOZE_KIND || notification.id === SNOOZE_NOTIFICATION_ID));
  });
}

export async function cancelManagedReminders(options) {
  const managed = await managedPendingNotifications(options);
  if (managed.length) await LocalNotifications.cancel({ notifications: managed.map(({ id }) => ({ id })) });
}

export async function requestNotificationPermission() {
  if (!isNativeNotificationPlatform()) {
    if (!('Notification' in window)) return 'unsupported';
    return Notification.requestPermission();
  }
  const result = await LocalNotifications.requestPermissions();
  return result.display;
}

export async function getReminderRuntimeStatus() {
  if (!isNativeNotificationPlatform()) {
    const permission = 'Notification' in window ? Notification.permission : 'unsupported';
    return { permission, next: null, native: false };
  }
  const permission = await LocalNotifications.checkPermissions();
  const enabled = await LocalNotifications.areEnabled();
  const pending = await managedPendingNotifications();
  const dates = pending
    .map(notification => notification.schedule?.at ? new Date(notification.schedule.at) : null)
    .filter(date => date && !Number.isNaN(date.getTime()) && date > new Date())
    .sort((a, b) => a - b);
  return { permission: enabled.value ? permission.display : 'denied', next: dates[0] || null, native: true };
}

export async function syncReminderSchedule(preferences, expenses, { requestPermission = false } = {}) {
  if (!isNativeNotificationPlatform()) return getReminderRuntimeStatus();
  const today = localDateKey(new Date());
  const hasExpenseToday = expenses.some(expense => expense.date === today);
  await cancelManagedReminders({ includeSnooze: !preferences.enabled || (preferences.smart && hasExpenseToday) });
  if (!preferences.enabled) return getReminderRuntimeStatus();

  const permission = requestPermission
    ? await requestNotificationPermission()
    : (await LocalNotifications.checkPermissions()).display;
  if (permission !== 'granted') return getReminderRuntimeStatus();

  await ensureReminderChannels();
  const [hours, minutes] = preferences.time.split(':').map(Number);
  const now = new Date();
  const notifications = [];

  for (let offset = 0; offset < REMINDER_HORIZON_DAYS; offset += 1) {
    let at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, hours, minutes, 0, 0);
    // A minute-only time picker can cross :00 while the user presses Save. Keep
    // the first reminder today when it is less than one minute late.
    if (offset === 0 && at <= now && now - at < 60000) {
      const graceTime = new Date(now.getTime() + 5000);
      if (localDateKey(graceTime) === localDateKey(now)) at = graceTime;
    }
    const date = localDateKey(at);
    if (at <= now) continue;
    const explicitlyIncludedToday = offset === 0 && preferences.includeToday === date;
    if (preferences.smart && !explicitlyIncludedToday && expenses.some(expense => expense.date === date)) continue;
    notifications.push(buildNotification({ id: dayNotificationId(at), at, preferences, date }));
  }

  if (notifications.length) await LocalNotifications.schedule({ notifications });
  return getReminderRuntimeStatus();
}

export async function scheduleSnooze(preferences) {
  if (!isNativeNotificationPlatform()) return;
  await LocalNotifications.cancel({ notifications: [{ id: SNOOZE_NOTIFICATION_ID }] });
  const at = new Date(Date.now() + preferences.snoozeMinutes * 60000);
  await LocalNotifications.schedule({
    notifications: [buildNotification({ id: SNOOZE_NOTIFICATION_ID, at, preferences, kind: SNOOZE_KIND })],
  });
}

export async function dismissDeliveredReminder(id) {
  if (!isNativeNotificationPlatform() || !id) return;
  await LocalNotifications.removeDeliveredNotificationsById({ ids: [id] });
}

export async function sendTestNotification(preferences) {
  if (!isNativeNotificationPlatform()) {
    const permission = await requestNotificationPermission();
    if (permission !== 'granted') throw new Error('Browser notification permission was not granted.');
    new Notification('Expense Tracker', { body: REMINDER_MESSAGE });
    return;
  }
  const permission = await requestNotificationPermission();
  if (permission !== 'granted') throw new Error('Notification permission was not granted.');
  await ensureReminderChannels();
  await LocalNotifications.cancel({ notifications: [{ id: TEST_NOTIFICATION_ID }] });
  const notification = buildNotification({ id: TEST_NOTIFICATION_ID, at: new Date(), preferences, kind: TEST_KIND });
  delete notification.schedule;
  await LocalNotifications.schedule({
    notifications: [notification],
  });
}

export function previewRingtone(ringtoneId, onEnded) {
  const ringtone = RINGTONES.find(item => item.id === ringtoneId) || RINGTONES[0];
  stopRingtonePreview();
  previewAudio = new Audio(`/sounds/${ringtone.file.replace(/\.wav$/, '.mp3')}`);
  previewAudio.volume = 0.75;
  previewAudio.onended = () => {
    previewAudio = undefined;
    onEnded?.();
  };
  return previewAudio.play();
}

export function stopRingtonePreview() {
  if (!previewAudio) return;
  previewAudio.pause();
  previewAudio.currentTime = 0;
  previewAudio = undefined;
}

export function formatNextReminder(value) {
  if (!value) return 'Not scheduled';
  return value.toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}
