import { DayProvider } from '../../src/components/MatchDay';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../../src/constants/theme';

export default function TabLayout() {
  const insets = useSafeAreaInsets();

  return (
    <DayProvider>
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.accent,
        tabBarInactiveTintColor: '#71767a',
        tabBarStyle: {
          backgroundColor: '#000000',
          borderTopColor: '#2f3336',
          borderTopWidth: 1,
          paddingTop: 2,
          paddingBottom: Math.max(insets.bottom, 2),
          height: 60 + insets.bottom,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          lineHeight: 16,
          flexShrink: 0,
          fontWeight: '500',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: '主页',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="basketball-outline" size={size} color={typeof color === 'string' ? color : undefined} />
          ),
        }}
      />
      <Tabs.Screen
        name="teams"
        options={{
          title: '球队',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="people-outline" size={size} color={typeof color === 'string' ? color : undefined} />
          ),
        }}
      />
      <Tabs.Screen
        name="players"
        options={{
          title: '数据榜',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="stats-chart-outline" size={size} color={typeof color === 'string' ? color : undefined} />
          ),
        }}
      />
      <Tabs.Screen
        name="about"
        options={{
          title: '我的',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person-outline" size={size} color={typeof color === 'string' ? color : undefined} />
          ),
        }}
      />
    </Tabs>
    </DayProvider>
  );
}
