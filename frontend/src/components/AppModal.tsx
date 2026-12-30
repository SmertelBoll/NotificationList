import { Modal, type ModalProps } from "react-native";
import { useSystemBack } from "@/utils/useSystemBack";

// Every window of the app: closes with the system's Back, in the app and in the phone's browser.
export function AppModal({ visible = true, onRequestClose, ...props }: Omit<ModalProps, "onRequestClose"> & { onRequestClose: () => void }) {
  useSystemBack(visible, onRequestClose);
  return <Modal visible={visible} onRequestClose={onRequestClose} statusBarTranslucent {...props} />;
}
