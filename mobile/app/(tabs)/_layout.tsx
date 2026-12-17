import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@/constants/theme';

type Icon = keyof typeof Ionicons.glyphMap;
const tab = (name: string, title: string, active: Icon, inactive: Icon) => (
  <Tabs.Screen key={name} name={name} options={{ title, tabBarIcon: ({ color, focused, size }) => <Ionicons name={focused ? active : inactive} size={size} color={color} /> }} />
);

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.inkMute,
        tabBarLabelStyle: { fontFamily: 'Inter_500Medium', fontSize: 11 },
        tabBarStyle: { backgroundColor: '#fff', borderTopColor: colors.line, height: 58 + insets.bottom, paddingBottom: insets.bottom + 4, paddingTop: 6 },
      }}
    >
      {tab('index', 'Home', 'home', 'home-outline')}
      {tab('transactions', 'Transactions', 'swap-horizontal', 'swap-horizontal-outline')}
      {tab('budgets', 'Budgets', 'pie-chart', 'pie-chart-outline')}
      {tab('nemo', 'Nemo AI', 'chatbubble-ellipses', 'chatbubble-ellipses-outline')}
      {tab('profile', 'Profile', 'person', 'person-outline')}
    </Tabs>
  );
}
