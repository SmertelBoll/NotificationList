import { useI18n } from "@/i18n/I18nProvider";
import { IconButton } from "../IconButton";

// The bin in a form's header.
export function DeleteButton({ onPress }: { onPress: () => void }) {
  const { t } = useI18n();
  return <IconButton plain icon="trash-can-outline" size={44} label={t("common.delete")} onPress={onPress} />;
}
