import { useRef, useState } from "react";
import { View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { router } from "expo-router";
import { ApiError, api, isNetworkError } from "@/api/client";
import type { User } from "@/api/types";
import { useAuth } from "@/auth/AuthProvider";
import { offerToUpdateSavedLogin } from "@/auth/passwordManager";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing } from "@/theme/tokens";
import { KEYBOARD_GAP } from "@/utils/keyboard";
import { useBottomSpace } from "@/utils/useBottomSpace";
import { COLUMN_WIDTH, usePagePadding } from "@/utils/useWide";
import { AppText } from "@/components/AppText";
import { BottomActionButton } from "@/components/BottomActionButton";
import { Form } from "@/components/Form";
import { ScreenHeader } from "@/components/ScreenHeader";
import { TextField, type TextInputHandle } from "@/components/TextField";
import { useToast } from "@/components/Toast";
import { withSkeleton } from "@/components/withSkeleton";

const MIN_LENGTH = 8;

// Settings -> Security -> "Change password". Online only: the server checks the current password and signs every
// other device out.
function PasswordScreen() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const { user, acceptUser } = useAuth();
  const toast = useToast();
  const bottomSpace = useBottomSpace();
  const padding = usePagePadding();

  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState<{ field: "current" | "next"; code: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const nextRef = useRef<TextInputHandle>(null);
  const repeatRef = useRef<TextInputHandle>(null);

  const errors = {
    current: !current ? "auth.passwordRequired" : serverError?.field === "current" ? serverError.code : null,
    next: next.length < MIN_LENGTH ? "auth.passwordTooShort" : serverError?.field === "next" ? serverError.code : null,
    repeat: !repeat ? "auth.confirmRequired" : repeat !== next ? "auth.passwordsDontMatch" : null,
  };
  const shown = (key: keyof typeof errors) => ((submitted || serverError) && errors[key] ? t(errors[key]!) : undefined);

  const save = async () => {
    setSubmitted(true);
    if (errors.current || errors.next || errors.repeat) return;
    setSaving(true);
    try {
      const { user: saved, endedSessions } = await api.post<{ user: User; endedSessions: number }>("/me/password", {
        currentPassword: current,
        newPassword: next,
      });
      acceptUser(saved);
      toast.show(t(endedSessions ? "password.changedOthersOut" : "password.changed"));
      if (router.canGoBack()) router.back();
      else router.replace("/profile");
      offerToUpdateSavedLogin({ email: saved.email, password: next });
    } catch (error) {
      setSaving(false);
      if (error instanceof ApiError && error.code === "auth.wrongPassword") setServerError({ field: "current", code: error.code });
      else if (error instanceof ApiError && error.code.startsWith("auth.password")) setServerError({ field: "next", code: error.code });
      else toast.show(t(isNetworkError(error) ? "password.offline" : error instanceof ApiError ? error.code : "common.serverError"), { kind: "error" });
    }
  };

  const action = { title: t("common.save"), onPress: save, loading: saving };

  return (
    <View style={{ flex: 1, width: "100%", maxWidth: COLUMN_WIDTH, alignSelf: "center", backgroundColor: colors.background }}>
      <ScreenHeader title={t("password.title")} left="back" action={action} />
      <KeyboardAwareScrollView
        bottomOffset={KEYBOARD_GAP}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding, gap: spacing.md, paddingBottom: bottomSpace }}
      >
        <AppText secondary>{t("password.hint")}</AppText>
        <Form gap={spacing.md} username={user?.email ?? ""}>
          <TextField
            id="current-password"
            label={t("password.current")}
            value={current}
            onChangeText={(text) => {
              setCurrent(text);
              if (serverError?.field === "current") setServerError(null);
            }}
            error={shown("current")}
            secure
            autoFocus
            autoCapitalize="none"
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="next"
            onSubmitEditing={() => nextRef.current?.focus()}
          />
          <TextField
            id="new-password"
            ref={nextRef}
            label={t("password.new")}
            value={next}
            onChangeText={(text) => {
              setNext(text);
              if (serverError?.field === "next") setServerError(null);
            }}
            error={shown("next")}
            hint={t("auth.passwordHint")}
            secure
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="next"
            onSubmitEditing={() => repeatRef.current?.focus()}
          />
          <TextField
            id="confirm-password"
            ref={repeatRef}
            label={t("password.repeat")}
            value={repeat}
            onChangeText={setRepeat}
            error={shown("repeat")}
            secure
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="go"
            onSubmitEditing={save}
          />
        </Form>
      </KeyboardAwareScrollView>
      <BottomActionButton {...action} />
    </View>
  );
}

export default withSkeleton(PasswordScreen, { title: "password.title", shape: "cards" });
