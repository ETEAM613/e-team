import { CalendarDays, Search } from "lucide-react-native";
import Soon from "@/components/Soon";
import { useSession } from "@/lib/session";
import { C } from "@/lib/theme";

export default function Find() {
  const teacher = useSession().home?.user.role === "enseignant";
  return teacher ? <Soon title="Agenda" path="/espace-enseignant" icon={<CalendarDays color={C.brand600} size={44} />} /> : <Soon title="Trouver un enseignant" path="/enseignants" icon={<Search color={C.brand600} size={44} />} />;
}
