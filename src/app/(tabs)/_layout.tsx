import { Tabs, router } from 'expo-router';
import { Pressable, StyleSheet, Text, View, type ColorValue } from 'react-native';
import { useNotifications } from '../../notifications/notifications-context';
import { fontSize, radius, spacing, type Palette } from '../../theme/theme';
import { useTheme, useThemedStyles } from '../../theme/theme-context';

/**
 * Emoji glyphs stand in for an icon set: they render identically on iOS, Android and web
 * with no font loading, no asset pipeline and no extra dependency. Swap in @expo/vector-icons
 * here if the brand ever needs custom iconography.
 */
function TabIcon({ glyph, color }: { glyph: string; color: ColorValue }) {
  return <Text style={{ fontSize: fontSize.md, color }}>{glyph}</Text>;
}

/** The web app's nav has a persistent search box; a phone header gets a button instead. */
function HeaderActions() {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const { unread } = useNotifications();

  return (
    <View style={styles.headerActions}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Search"
        onPress={() => router.push('/search')}
        hitSlop={8}
      >
        <Text style={[styles.headerGlyph, { color: colors.text }]}>🔍</Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          unread > 0 ? `Collaboration requests, ${unread} unread` : 'Collaboration requests'
        }
        onPress={() => router.push('/collaboration')}
        hitSlop={8}
      >
        <Text style={[styles.headerGlyph, { color: colors.text }]}>🔔</Text>
        {unread > 0 ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{unread > 99 ? '99+' : unread}</Text>
          </View>
        ) : null}
      </Pressable>
    </View>
  );
}

export default function TabsLayout() {
  const { colors } = useTheme();

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: '700' },
        headerRight: () => <HeaderActions />,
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
          title: 'Projects',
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

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    headerActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.lg,
      paddingRight: spacing.lg,
    },
    headerGlyph: {
      fontSize: fontSize.md,
    },
    badge: {
      position: 'absolute',
      top: -6,
      right: -10,
      minWidth: 18,
      paddingHorizontal: 4,
      height: 18,
      borderRadius: radius.pill,
      backgroundColor: colors.danger,
      alignItems: 'center',
      justifyContent: 'center',
    },
    badgeText: {
      color: colors.onAccent,
      fontSize: 10,
      fontWeight: '800',
    },
  });
