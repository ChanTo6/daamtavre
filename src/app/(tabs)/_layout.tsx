import { Tabs } from 'expo-router';
import { Text, type ColorValue } from 'react-native';
import { colors, fontSize } from '../../theme/theme';

/**
 * Emoji glyphs stand in for an icon set: they render identically on iOS, Android and web
 * with no font loading, no asset pipeline and no extra dependency. Swap in @expo/vector-icons
 * here if the brand ever needs custom iconography.
 */
function TabIcon({ glyph, color }: { glyph: string; color: ColorValue }) {
  return <Text style={{ fontSize: fontSize.md, color }}>{glyph}</Text>;
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: '700' },
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        tabBarActiveTintColor: colors.accentStrong,
        tabBarInactiveTintColor: colors.textFaint,
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Discover',
          tabBarIcon: ({ color }) => <TabIcon glyph="🎧" color={color} />,
        }}
      />
      <Tabs.Screen
        name="community"
        options={{
          title: 'Community',
          tabBarIcon: ({ color }) => <TabIcon glyph="🔥" color={color} />,
        }}
      />
      <Tabs.Screen
        name="projects"
        options={{
          title: 'My projects',
          tabBarIcon: ({ color }) => <TabIcon glyph="🎵" color={color} />,
        }}
      />
      <Tabs.Screen
        name="uploads"
        options={{
          title: 'Uploads',
          tabBarIcon: ({ color }) => <TabIcon glyph="📁" color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color }) => <TabIcon glyph="👤" color={color} />,
        }}
      />
    </Tabs>
  );
}
