import { View } from "react-native";
import { byMonth, isPast } from "@/data/birthdays";
import { useCollection } from "@/data/hooks";
import { useToday } from "@/data/look";
import { removeEntities, reportWriteError } from "@/data/store";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { compareIso } from "@/utils/dates";
import { useDialog } from "@/components/AppDialog";
import { EmptyState } from "@/components/EmptyState";
import { IconButton } from "@/components/IconButton";
import { MonthList } from "@/components/MonthList";
import { ScreenHeader } from "@/components/ScreenHeader";
import { withSkeleton } from "@/components/withSkeleton";

// One-time events whose time has passed, the latest first. Opening one and giving it a new date brings it back.
function ArchiveScreen() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const dialog = useDialog();
  const today = useToday();
  const events = useCollection("events");
  const past = events.filter((event) => isPast(event, new Date())).sort((a, b) => compareIso(`${b.date} ${b.time ?? "24"}`, `${a.date} ${a.time ?? "24"}`));

  const clear = async () => {
    const ok = await dialog.confirm({ title: t("archive.clearTitle"), message: t("archive.clearMessage", { count: past.length }), confirmText: t("common.delete"), destructive: true });
    if (ok) removeEntities("events", past.map((event) => event.id)).catch(reportWriteError);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader title={t("nav.archive")} right={past.length ? <IconButton plain size={44} icon="delete-sweep-outline" label={t("archive.clearTitle")} onPress={clear} /> : undefined} />
      <MonthList
        months={byMonth(past.map((event) => ({ key: event.id, date: event.date, kind: "event", event })))}
        today={today}
        empty={<EmptyState icon="archive-outline" title={t("archive.empty")} hint={t("archive.emptyHint")} />}
      />
    </View>
  );
}

export default withSkeleton(ArchiveScreen, { title: "nav.archive", left: "menu", shape: "list" });
