import { Ionicons } from '@expo/vector-icons';
import { Tabs, router } from 'expo-router';
import { Pressable, StyleSheet, Text, View, type ColorValue } from 'react-native';
import { useT } from '../../i18n/i18n-context';
import { useNotifications } from '../../notifications/notifications-context';
import { fontSize, radius, spacing, type Palette } from '../../theme/theme';
import { useTheme, useThemedStyles } from '../../theme/theme-context';

/**
 * Monochrome vector icons rather than emoji: emoji are drawn differently by every OS and
 * version, so they read as inconsistent and off-brand in a tab bar, and can't be tinted to
 * match the active/inactive colours. Ionicons ships with Expo and does both.
 */
function TabIcon({
  name,
  color,
  size,
}: {
  name: keyof typeof Ionicons.glyphMap;
  color: ColorValue;
  size: number;
}) {
  return <Ionicons name={name} size={size} color={color as string} />;
}

/** The web app's nav has a persistent search box; a phone header gets a button instead. */
function HeaderActions() {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const { unread } = useNotifications();
  const t = useT();

  return (
    <View style={styles.headerActions}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('screens.search')}
        onPress={() => router.push('/search')}
        hitSlop={8}
      >
        <Ionicons name="search" size={fontSize.lg} color={colors.text} />
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          unread > 0 ? t('tabs.requestsUnread', { count: unread }) : t('screens.requests')
        }
        onPress={() => router.push('/collaboration')}
        hitSlop={8}
      >
        <Ionicons name="notifications-outline" size={fontSize.lg} color={colors.text} />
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
  const t = useT();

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
          title: t('tabs.discover'),
          tabBarIcon: (props) => <TabIcon name="compass-outline" {...props} />,
        }}
      />
      <Tabs.Screen
        name="community"
        options={{
          title: t('tabs.community'),
          tabBarIcon: (props) => <TabIcon name="flame-outline" {...props} />,
        }}
      />
      <Tabs.Screen
        name="projects"
        options={{
          title: t('tabs.projects'),
          tabBarIcon: (props) => <TabIcon name="musical-notes-outline" {...props} />,
        }}
      />
      <Tabs.Screen
        name="uploads"
        options={{
          title: t('tabs.uploads'),
          tabBarIcon: (props) => <TabIcon name="cloud-upload-outline" {...props} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t('tabs.profile'),
          tabBarIcon: (props) => <TabIcon name="person-outline" {...props} />,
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
