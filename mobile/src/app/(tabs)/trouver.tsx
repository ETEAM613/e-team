import AgendaTab from "@/components/AgendaTab";
import Find from "@/components/Find";
import { useSession } from "@/lib/session";

export default function FindTab() {
  const teacher = useSession().home?.user.role === "enseignant";
  return teacher ? <AgendaTab /> : <Find />;
}
