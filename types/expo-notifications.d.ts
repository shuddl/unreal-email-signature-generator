declare module 'expo-notifications' {
  export function getPermissionsAsync(): Promise<{ status: string }>;
  export function scheduleNotificationAsync(options: {
    content: { title: string; body: string; data?: Record<string, unknown> };
    trigger: null;
  }): Promise<string>;
}
