import { Zap } from "lucide-react-native";
import Soon from "@/components/Soon";
import { C } from "@/lib/theme";

export default function Sos() {
  return <Soon title="Un cours maintenant" path="/sos" icon={<Zap color={C.sos} size={44} />} />;
}
