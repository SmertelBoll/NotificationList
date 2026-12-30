import { useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { ApiError } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { BackupFileError, createBackup, deleteAllData, exportToExcel, readBackup, readImport, restoreBackup, runImport } from "@/data/userData";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing } from "@/theme/tokens";
import { formatLongDate, toLocalDate } from "@/utils/dates";
import { pickFile } from "@/utils/files";
import { nextFrame } from "@/utils/nextFrame";
import { useDeliverFile } from "@/utils/useDeliverFile";
import { AppText } from "../AppText";
import { useDialog } from "../AppDialog";
import { whileBlocking } from "../BlockingOverlay";
import { SyncIndicator } from "../SyncIndicator";
import { useToast } from "../Toast";
import { SettingsCard, SettingsLink } from "./SettingsCard";

const DELETE_COUNTDOWN_S = 10;

type Job = "backup" | "import" | "restore" | "excel" | "delete";

// Profile -> Data. Backup, import and Excel work offline; restoring and deleting need the internet.
export function DataSection() {
  const { colors } = useTheme();
  const { t, lang } = useI18n();
  const dialog = useDialog();
  const toast = useToast();
  const { user, acceptUser } = useAuth();
  const [job, setJob] = useState<Job | null>(null);
  const deliver = useDeliverFile();

  if (!user) return null;

  // `step` names what's being done, so an unexpected error says where it happened (it can't be seen otherwise on
  // the phone).
  const run = async (name: Job, work: (step: (label: string) => void) => Promise<void>) => {
    setJob(name);
    let stage = "start";
    try {
      // The spinner first: making a file or recalculating holds up the app for a moment.
      await nextFrame();
      await work((label) => {
        stage = label;
      });
    } catch (error) {
      console.warn(`${name} failed at ${stage}:`, error, error instanceof ApiError ? JSON.stringify(error.details ?? null) : "");
      if (error instanceof ApiError || error instanceof BackupFileError) {
        const code = error instanceof ApiError ? error.code : error.message;
        // Which record the server refused, so a damaged backup can be traced.
        const details = error instanceof ApiError && Array.isArray(error.details) ? (error.details[0] as { path?: string } | undefined) : undefined;
        toast.show(details?.path ? `${t(code)} (${details.path})` : t(code), { kind: "error" });
      } else {
        toast.show(`${t("common.serverError")} (${stage}: ${error instanceof Error ? error.message : String(error)})`, { kind: "error" });
      }
    } finally {
      setJob(null);
    }
  };

  const backup = () =>
    run("backup", async (step) => {
      step("make");
      const file = createBackup(user);
      step("save");
      await deliver(file);
    });

  const importFile = () =>
    run("import", async (step) => {
      step("pick");
      const file = await pickFile(["*/*"]);
      if (!file) return;
      step("read");
      const found = readImport(readBackup(file.bytes));
      if (!found.groups.length && !found.people.length && !found.events.length) return toast.show(t("data.importNothing"));
      const ok = await dialog.confirm({
        title: t("data.import"),
        message: t("data.importFound", { people: found.people.length, events: found.events.length, groups: found.groups.length }),
        confirmText: t("common.add"),
      });
      if (!ok) return;
      step("save");
      await runImport(found);
      toast.show(t("data.imported"));
    });

  const restore = () =>
    run("restore", async (step) => {
      step("pick");
      const file = await pickFile(["*/*"]);
      if (!file) return;
      step("read");
      const backupFile = readBackup(file.bytes);
      const created = backupFile.createdAt ? formatLongDate(toLocalDate(new Date(backupFile.createdAt)), lang) : "—";
      const ok = await dialog.confirm({
        title: t("data.restoreTitle"),
        message: t("data.restoreMessage", { date: created, people: backupFile.collections.people?.length ?? 0, events: backupFile.collections.events?.length ?? 0 }),
        confirmText: t("data.restore"),
        destructive: true,
      });
      if (!ok) return;
      acceptUser(await whileBlocking(t("data.restoring"), () => restoreBackup(backupFile)));
      toast.show(t("data.restored"));
    });

  const excel = () =>
    run("excel", async (step) => {
      step("make");
      const file = exportToExcel(t);
      step("save");
      await deliver(file);
    });

  // Same two steps as deleting an account: a warning, then a countdown that can still be stopped.
  const removeAll = async () => {
    const sure = await dialog.confirm({
      title: t("data.deleteTitle"),
      message: t("data.deleteMessage"),
      confirmText: t("data.delete"),
      destructive: true,
    });
    if (!sure) return;
    const final = await dialog.confirm({
      title: t("data.deleteFinalTitle"),
      message: t("data.deleteFinalMessage"),
      cancelText: t("profile.keep"),
      destructive: true,
      countdown: { seconds: DELETE_COUNTDOWN_S, autoConfirm: true },
    });
    if (!final) return;
    await run("delete", async () => {
      acceptUser(await whileBlocking(t("data.deleting"), deleteAllData));
      toast.show(t("data.deleted"));
    });
  };

  const busy = job !== null;
  const link = (name: Job, props: Omit<Parameters<typeof SettingsLink>[0], "disabled">) => (
    <View>
      <SettingsLink {...props} disabled={busy} />
      {job === name && <ActivityIndicator color={colors.accent} style={{ position: "absolute", right: spacing.xl + spacing.md, top: 18 }} />}
    </View>
  );

  return (
    <SettingsCard title={t("settings.data")} flush>
      <SyncIndicator />
      {link("backup", { icon: "tray-arrow-down", label: t("data.backup"), hint: t("data.backupHint"), onPress: backup })}
      {link("import", { icon: "tray-arrow-up", label: t("data.import"), hint: t("data.importHint"), onPress: importFile })}
      {link("restore", { icon: "backup-restore", label: t("data.restore"), hint: t("data.restoreHint"), onPress: restore })}
      {link("excel", { icon: "microsoft-excel", label: t("data.excel"), hint: t("data.excelHint"), onPress: excel })}
      {link("delete", { icon: "delete-sweep-outline", label: t("data.delete"), hint: t("data.deleteHint"), onPress: removeAll, danger: true })}
      <AppText variant="caption" secondary style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.sm }}>
        {t("data.onlineNote")}
      </AppText>
    </SettingsCard>
  );
}
