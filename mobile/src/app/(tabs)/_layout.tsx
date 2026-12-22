import { Tabs } from "expo-router";
import { CalendarDays, House, MessageCircle, Search, User, Zap } from "lucide-react-native";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { T } from "@/components/ui";
import { useSession } from "@/lib/session";
import { C, F } from "@/lib/theme";

export default function TabsLayout() {
  const inset = useSafeAreaInsets();
  const { home } = useSession();
  const teacher = home?.user.role === "enseignant";
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.brand600,
        tabBarInactiveTintColor: C.muted,
        tabBarLabelStyle: { fontFamily: F.semi, fontSize: 11 },
        tabBarStyle: { backgroundColor: C.white, borderTopColor: C.line, height: 64 + inset.bottom, paddingTop: 7 },
        tabBarHideOnKeyboard: true,
        tabBarBadgeStyle: { backgroundColor: C.brand600, color: C.white, fontFamily: F.bold, fontSize: 12 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Accueil", tabBarIcon: ({ color }) => <House color={color} size={23} /> }} />
      <Tabs.Screen name="trouver" options={{ title: teacher ? "Agenda" : "Trouver", tabBarIcon: ({ color }) => (teacher ? <CalendarDays color={color} size={23} /> : <Search color={color} size={23} />) }} />
      <Tabs.Screen
        name="sos"
        options={{
          title: "SOS",
          tabBarBadge: home?.sos || undefined,
          tabBarLabel: () => <T maxFontSizeMultiplier={1.2} color={C.sosDark} style={{ fontFamily: F.bold, fontSize: 11, lineHeight: 15 }}>SOS</T>,
          tabBarIcon: () => (
            <View style={{ width: 52, height: 52, borderRadius: 26, marginTop: -26, backgroundColor: C.sos, borderWidth: 4, borderColor: C.white, alignItems: "center", justifyContent: "center" }}>
              <Zap color={C.white} fill={C.white} size={22} />
            </View>
          ),
        }}
      />
      <Tabs.Screen name="messages" options={{ title: "Messages", tabBarBadge: home?.unread || undefined, tabBarIcon: ({ color }) => <MessageCircle color={color} size={23} /> }} />
      <Tabs.Screen name="moi" options={{ title: "Moi", tabBarIcon: ({ color }) => <User color={color} size={23} /> }} />
    </Tabs>
  );
}
