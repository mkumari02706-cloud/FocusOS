import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DarkTheme, NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { BarChart3, BookOpen, Code2, Shield, Timer } from 'lucide-react-native';
import { FocusProvider } from '@/context/FocusContext';
import { DashboardScreen } from '@/screens/DashboardScreen';
import { UsageTrackerScreen } from '@/screens/UsageTrackerScreen';
import { GateTrackerScreen } from '@/screens/GateTrackerScreen';
import { DsaAndMocksScreen } from '@/screens/DsaAndMocksScreen';
import { SettingsScreen } from '@/screens/SettingsScreen';
import { colors } from '@/theme/colors';

const Tab = createBottomTabNavigator();

const FocusTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.bg,
    card: colors.surface,
    text: colors.textPrimary,
    border: colors.border,
    primary: colors.primary,
  },
};

export default function App() {
  return (
    <SafeAreaProvider>
      <FocusProvider>
        <NavigationContainer theme={FocusTheme}>
          <StatusBar style="light" />
          <Tab.Navigator
            screenOptions={{
              headerShown: false,
              tabBarStyle: {
                backgroundColor: colors.surface,
                borderTopColor: colors.border,
                height: 62,
                paddingBottom: 8,
                paddingTop: 6,
              },
              tabBarActiveTintColor: colors.primary,
              tabBarInactiveTintColor: colors.textMuted,
              tabBarLabelStyle: {
                fontSize: 11,
                fontWeight: '600',
              },
            }}>
            <Tab.Screen
              name="Focus"
              component={DashboardScreen}
              options={{
                tabBarIcon: ({ color, size }) => <Timer color={color} size={size} />,
              }}
            />
            <Tab.Screen
              name="Usage"
              component={UsageTrackerScreen}
              options={{
                tabBarIcon: ({ color, size }) => <BarChart3 color={color} size={size} />,
              }}
            />
            <Tab.Screen
              name="GATE"
              component={GateTrackerScreen}
              options={{
                tabBarIcon: ({ color, size }) => <BookOpen color={color} size={size} />,
              }}
            />
            <Tab.Screen
              name="DSA"
              component={DsaAndMocksScreen}
              options={{
                tabBarIcon: ({ color, size }) => <Code2 color={color} size={size} />,
              }}
            />
            <Tab.Screen
              name="Blocker"
              component={SettingsScreen}
              options={{
                tabBarIcon: ({ color, size }) => <Shield color={color} size={size} />,
              }}
            />
          </Tab.Navigator>
        </NavigationContainer>
      </FocusProvider>
    </SafeAreaProvider>
  );
}
