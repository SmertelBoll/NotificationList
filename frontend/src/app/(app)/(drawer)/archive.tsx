import { FlatList, View } from "react-native";
import { isPast } from "@/data/birthdays";
import { useCollection } from "@/data/hooks";
import { useGroupMap, useToday } from "@/data/look";
import { removeEntities, reportWriteError } from "@/data/store";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing } from "@/theme/tokens";
import { compareIso, formatMonthTitle } from "@/utils/dates";
import { useBottomSpace } from "@/utils/useBottomSpace";
import { AppText } from "@/components/AppText";
import { useDialog } from "@/components/AppDialog";
import { EmptyState } from "@/components/EmptyState";
import { IconButton } from "@/components/IconButton";
import { OccasionRow } from "@/components/OccasionRow";
import { ScreenHeader } from "@/components/ScreenHeader";
import { withSkeleton } from "@/components/withSkeleton";

// One-time events whose time has passed, the latest first. Opening one and giving it a new date brings it back.
function ArchiveScreen() {
  const { colors } = useTheme();
  const { t, lang } = useI18n();
  const dialog = useDialog();
  const bottomSpace = useBottomSpace();
  const today = useToday();
  const groups = useGroupMap();
  const events = useCollection("events");
  const past = events.filter((event) => isPast(event, new Date())).sort((a, b) => compareIso(`${b.date} ${b.time ?? "24"}`, `${a.date} ${a.time ?? "24"}`));

  const clear = async () => {
    const ok = await dialog.confirm({ title: t("archive.clearTitle"), message: t("archive.clearMessage", { count: past.length }), confirmText: t("common.delete"), destructive: true });
    if (ok) removeEntities("events", past.map((event) => event.id)).catch(reportWriteError);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader title={t("nav.archive")} right={past.length ? <IconButton plain size={44} icon="delete-sweep-outline" label={t("archive.clearTitle")} onPress={clear} /> : undefined} />
      <FlatList
        data={past}
        keyExtractor={(event) => event.id}
        contentContainerStyle={{ padding: spacing.md, gap: spacing.sm, paddingBottom: bottomSpace }}
        ListEmptyComponent={<EmptyState icon="archive-outline" title={t("archive.empty")} hint={t("archive.emptyHint")} />}
        renderItem={({ item: event, index }) => {
          const month = event.date.slice(0, 7);
          return (
            <View style={{ gap: spacing.sm }}>
              {past[index - 1]?.date.slice(0, 7) !== month && (
                <AppText variant="heading" style={{ marginTop: index ? spacing.sm : 0 }}>
                  {formatMonthTitle(Number(month.slice(0, 4)), Number(month.slice(5)) - 1, lang)}
                </AppText>
              )}
              <OccasionRow item={{ key: event.id, date: event.date, kind: "event", event }} today={today} groups={groups} />
            </View>
          );
        }}
      />
    </View>
  );
}

export default withSkeleton(ArchiveScreen, { title: "nav.archive", left: "menu", shape: "list" });
