import { Stack } from "expo-router";

export default function AdminLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="event-form" />
      <Stack.Screen name="location-picker" />
      <Stack.Screen name="task-form" />
      <Stack.Screen name="reports" />
    </Stack>
  );
}
