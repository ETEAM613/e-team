import { MessageCircle } from "lucide-react-native";
import Soon from "@/components/Soon";
import { C } from "@/lib/theme";

export default function Messages() {
  return <Soon title="Messages" path="/messages" icon={<MessageCircle color={C.brand600} size={44} />} />;
}
