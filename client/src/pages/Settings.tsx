import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { BrandLogo } from "@/components/BrandLogo";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/_core/hooks/useAuth";
import { useTheme, type ThemePreference } from "@/contexts/ThemeContext";
import {
  APP_DESCRIPTION,
  APP_NAME,
  APP_VERSION,
  getSettingsAccountDisplay,
  LANGUAGE_OPTIONS,
  THEME_OPTIONS,
} from "@/lib/settingsMeta";
import {
  buildProfileSettingsUpdate,
  getProfileSettingsDraft,
} from "@/lib/profileSettingsState";
import { trpc } from "@/lib/trpc";
import { PageHeader } from "@/pages/shared";
import {
  BellRing,
  Check,
  ChevronRight,
  CloudDownload,
  Eye,
  Globe2,
  ImagePlus,
  Info,
  Keyboard,
  Mail,
  Monitor,
  Moon,
  Palette,
  Save,
  ShieldCheck,
  ShieldOff,
  Sparkles,
  Sun,
  Trash2,
  UserRound,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

const themeIcons = { light: Sun, dark: Moon, system: Monitor };

type AvatarUpload = {
  base64: string;
  mimeType: "image/png" | "image/jpeg" | "image/webp";
};

function PreferenceRow({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-5 rounded-2xl border border-border bg-background/40 p-4">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-foreground">{title}</p>
        <p className="mt-1 max-w-xl text-xs leading-5 text-muted-foreground">
          {description}
        </p>
      </div>
      <div className="shrink-0 pt-0.5">{children}</div>
    </div>
  );
}

export default function Settings() {
  const { user, refresh } = useAuth();
  const { theme, setTheme, resolvedTheme } = useTheme();
  const utils = trpc.useUtils();
  const account = getSettingsAccountDisplay(user);
  const initialDraft = getProfileSettingsDraft(user);
  const [displayName, setDisplayName] = useState(initialDraft.displayName);
  const [username, setUsername] = useState(initialDraft.username);
  const [studyRemindersEnabled, setStudyRemindersEnabled] = useState(initialDraft.studyRemindersEnabled);
  const [inAppAlertsEnabled, setInAppAlertsEnabled] = useState(initialDraft.inAppAlertsEnabled);
  const [emailNotificationsEnabled, setEmailNotificationsEnabled] = useState(initialDraft.emailNotificationsEnabled);
  const [themePreference, setThemePreference] = useState<ThemePreference>(initialDraft.themePreference);
  const [languagePreference, setLanguagePreference] = useState<"en" | "fr" | "es">(initialDraft.languagePreference);
  const [highContrastEnabled, setHighContrastEnabled] = useState(initialDraft.highContrastEnabled);
  const [safeLearningMode, setSafeLearningMode] = useState(initialDraft.safeLearningMode);
  const [avatarUpload, setAvatarUpload] = useState<AvatarUpload | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [deleteChatsOpen, setDeleteChatsOpen] = useState(false);
  const [deleteAccountOpen, setDeleteAccountOpen] = useState(false);
  const [deleteAccountConfirmation, setDeleteAccountConfirmation] = useState("");
  const [newEmail, setNewEmail] = useState(user?.email ?? "");
  const [emailOtp, setEmailOtp] = useState("");
  const [emailVerificationOpen, setEmailVerificationOpen] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const updateSettings = trpc.auth.updateSettings.useMutation({
    onSuccess: async updatedUser => {
      if (updatedUser) {
        utils.auth.me.setData(undefined, updatedUser);
        const savedDraft = getProfileSettingsDraft(updatedUser);
        setDisplayName(savedDraft.displayName);
        setUsername(savedDraft.username);
        setStudyRemindersEnabled(savedDraft.studyRemindersEnabled);
        setInAppAlertsEnabled(savedDraft.inAppAlertsEnabled);
        setEmailNotificationsEnabled(savedDraft.emailNotificationsEnabled);
        setThemePreference(savedDraft.themePreference);
        setLanguagePreference(savedDraft.languagePreference);
        setHighContrastEnabled(savedDraft.highContrastEnabled);
        setSafeLearningMode(savedDraft.safeLearningMode);
        await refresh();
      }
      setAvatarUpload(null);
      setAvatarPreview(null);
      setRemoveAvatar(false);
      toast.success("Settings saved");
    },
    onError: error => toast.error(error.message || "Could not save settings"),
  });

  const exportData = trpc.auth.exportData.useQuery(undefined, { enabled: false });
  const deleteAllChats = trpc.auth.deleteAllChats.useMutation({
    onSuccess: async result => {
      await utils.chat.list.invalidate();
      setDeleteChatsOpen(false);
      toast.success(
        result.deletedCount
          ? `${result.deletedCount} chat ${result.deletedCount === 1 ? "conversation was" : "conversations were"} deleted.`
          : "There were no saved chats to delete."
      );
    },
    onError: error => toast.error(error.message || "Could not delete chats"),
  });
  const deleteAccount = trpc.auth.deleteAccount.useMutation({
    onSuccess: () => {
      try {
        sessionStorage.removeItem("manus-cookie");
      } catch {}
      utils.auth.me.setData(undefined, null);
      window.location.assign("/");
    },
    onError: error => toast.error(error.message || "Could not delete account"),
  });
  const beginEmailChange = trpc.auth.beginEmailChange.useMutation({
    onSuccess: result => {
      if (result.status === "already_current") {
        toast.message("That is already your current email address.");
        return;
      }
      setEmailOtp("");
      setEmailVerificationOpen(true);
      toast.success(
        result.status === "verification_pending"
          ? "A recent code is still active. Check your inbox before requesting another."
          : "A six-digit verification code was sent to your new email address."
      );
    },
    onError: error => toast.error(error.message || "Could not start email change"),
  });
  const verifyEmailChange = trpc.auth.verifyEmailChange.useMutation({
    onSuccess: async updatedUser => {
      if (updatedUser) utils.auth.me.setData(undefined, updatedUser);
      await refresh();
      setEmailVerificationOpen(false);
      setEmailOtp("");
      toast.success("Your email address has been verified and updated.");
    },
    onError: error => toast.error(error.message || "Could not verify email"),
  });

  useEffect(() => {
    if (updateSettings.isPending) return;
    const hydrated = getProfileSettingsDraft(user);
    setDisplayName(hydrated.displayName);
    setUsername(hydrated.username);
    setStudyRemindersEnabled(hydrated.studyRemindersEnabled);
    setInAppAlertsEnabled(hydrated.inAppAlertsEnabled);
    setEmailNotificationsEnabled(hydrated.emailNotificationsEnabled);
    setThemePreference(hydrated.themePreference);
    setLanguagePreference(hydrated.languagePreference);
    setHighContrastEnabled(hydrated.highContrastEnabled);
    setSafeLearningMode(hydrated.safeLearningMode);
    setNewEmail(user?.email ?? "");
    setTheme(hydrated.themePreference);
  }, [
    setTheme,
    updateSettings.isPending,
    user?.email,
    user?.emailNotificationsEnabled,
    user?.highContrastEnabled,
    user?.inAppAlertsEnabled,
    user?.languagePreference,
    user?.name,
    user?.safeLearningMode,
    user?.studyRemindersEnabled,
    user?.themePreference,
    user?.username,
  ]);

  useEffect(() => {
    document.documentElement.classList.toggle("high-contrast", highContrastEnabled);
  }, [highContrastEnabled]);

  const avatarSrc = removeAvatar ? undefined : avatarPreview || user?.avatarUrl || undefined;
  const handleAvatarChange = (file?: File) => {
    if (!file) return;
    if (!(["image/png", "image/jpeg", "image/webp"] as string[]).includes(file.type)) {
      toast.error("Choose a PNG, JPG, or WebP image");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Avatar image must be 2 MB or smaller");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const base64 = result.split(",")[1];
      if (!base64) return toast.error("That image could not be read");
      setAvatarUpload({ base64, mimeType: file.type as AvatarUpload["mimeType"] });
      setAvatarPreview(result);
      setRemoveAvatar(false);
    };
    reader.readAsDataURL(file);
  };

  const chooseTheme = (nextTheme: ThemePreference) => {
    setThemePreference(nextTheme);
    setTheme(nextTheme);
  };
  const saveSettings = () => {
    if (!displayName.trim()) return toast.error("Display name cannot be empty");
    updateSettings.mutate(
      buildProfileSettingsUpdate({
        displayName,
        username,
        avatar: avatarUpload,
        removeAvatar,
        studyRemindersEnabled,
        inAppAlertsEnabled,
        emailNotificationsEnabled,
        themePreference,
        languagePreference,
        highContrastEnabled,
        safeLearningMode,
      })
    );
  };
  const downloadExport = async () => {
    const result = await exportData.refetch();
    if (!result.data) return toast.error("Your data export could not be prepared.");
    const file = new Blob([JSON.stringify(result.data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(file);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `ai-study-buddy-data-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Your data export is downloading.");
  };

  return (
    <div className="min-h-screen">
      <PageHeader
        eyebrow="Settings control center"
        title="Shape your learning space."
        description="Choose how AI Study Buddy looks, communicates, protects your study time, and handles your account data."
      />

      <div className="mx-auto max-w-6xl px-6 py-8 sm:px-10">
        <div className="mb-6 flex flex-col gap-4 rounded-2xl border border-[#d1e4df] bg-[#eaf6f2] p-5 dark:border-[#2d5960] dark:bg-[#183b46] md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white p-1 shadow-sm dark:bg-[#254e58]">
              <BrandLogo className="h-full w-full" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">Your preferences are ready to save</p>
              <p className="mt-0.5 text-xs text-muted-foreground">Appearance, learning defaults, and notification choices are saved to your account.</p>
            </div>
          </div>
          <Button onClick={saveSettings} disabled={updateSettings.isPending} className="h-10 rounded-xl bg-[#183b46] px-5 text-white hover:bg-[#234e59] dark:bg-[#d6ece8] dark:text-[#12323a] dark:hover:bg-white">
            <Save className="mr-2 h-4 w-4" />
            {updateSettings.isPending ? "Saving…" : "Save preferences"}
          </Button>
        </div>

        <Tabs defaultValue="general" className="gap-6">
          <TabsList className="h-auto w-full flex-wrap justify-start gap-1 rounded-2xl border border-border bg-card p-2">
            <TabsTrigger value="general" className="h-9 flex-none rounded-xl px-3"><Palette />General</TabsTrigger>
            <TabsTrigger value="notifications" className="h-9 flex-none rounded-xl px-3"><BellRing />Notifications</TabsTrigger>
            <TabsTrigger value="data" className="h-9 flex-none rounded-xl px-3"><CloudDownload />Data controls</TabsTrigger>
            <TabsTrigger value="safety" className="h-9 flex-none rounded-xl px-3"><ShieldCheck />Safety</TabsTrigger>
            <TabsTrigger value="account" className="h-9 flex-none rounded-xl px-3"><UserRound />Account</TabsTrigger>
          </TabsList>

          <TabsContent value="general" className="space-y-5">
            <section className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
              <Card className="rounded-2xl border-border bg-card shadow-[0_12px_35px_rgba(42,54,71,0.05)]">
                <CardHeader><CardTitle className="flex items-center gap-2 text-lg"><Palette className="h-5 w-5 text-[#2d8476]" />Appearance</CardTitle><p className="text-sm leading-6 text-muted-foreground">Choose a visual mode that supports focused study. Your selection follows you when you sign in.</p></CardHeader>
                <CardContent className="space-y-3">
                  {THEME_OPTIONS.map(option => {
                    const Icon = themeIcons[option.value];
                    const selected = themePreference === option.value;
                    return <button key={option.value} type="button" onClick={() => chooseTheme(option.value)} aria-pressed={selected} className={`flex w-full items-center gap-4 rounded-2xl border p-4 text-left transition ${selected ? "border-[#8cc8bc] bg-[#eaf6f2] shadow-sm dark:border-[#4a9a8d] dark:bg-[#183b46]" : "border-border bg-background hover:border-[#b9d8d2] hover:bg-accent"}`}>
                      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${selected ? "bg-[#c8e7de] text-[#28776d]" : "bg-muted text-muted-foreground"}`}><Icon className="h-5 w-5" /></span>
                      <span className="min-w-0 flex-1"><span className="flex items-center gap-2 text-sm font-semibold text-foreground">{option.label}{selected && <Badge className="rounded-full border-0 bg-[#d8eee8] px-2 py-0.5 text-[10px] font-semibold text-[#28776d]">Active</Badge>}</span><span className="mt-1 block text-xs leading-5 text-muted-foreground">{option.description}</span></span>
                      <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${selected ? "border-[#2d8476] bg-[#2d8476] text-white" : "border-border text-transparent"}`}><Check className="h-3 w-3" /></span>
                    </button>;
                  })}
                  <p className="pt-1 text-xs text-muted-foreground">Currently rendering in {resolvedTheme} mode.</p>
                </CardContent>
              </Card>
              <div className="space-y-5">
                <Card className="rounded-2xl border-border bg-card shadow-[0_12px_35px_rgba(42,54,71,0.05)]"><CardHeader><CardTitle className="flex items-center gap-2 text-base"><Eye className="h-5 w-5 text-[#2d8476]" />Contrast</CardTitle></CardHeader><CardContent><PreferenceRow title="High contrast" description="Strengthen text, borders, and controls for clearer visual separation."><Switch checked={highContrastEnabled} onCheckedChange={setHighContrastEnabled} aria-label="High contrast mode" /></PreferenceRow></CardContent></Card>
                <Card className="rounded-2xl border-border bg-card shadow-[0_12px_35px_rgba(42,54,71,0.05)]"><CardHeader><CardTitle className="flex items-center gap-2 text-base"><Globe2 className="h-5 w-5 text-[#2d8476]" />Assistant language</CardTitle><p className="text-xs leading-5 text-muted-foreground">This sets the default language for AI assistant replies.</p></CardHeader><CardContent><Select value={languagePreference} onValueChange={value => setLanguagePreference(value as "en" | "fr" | "es")}><SelectTrigger className="h-11 w-full rounded-xl bg-background"><SelectValue placeholder="Choose a language" /></SelectTrigger><SelectContent>{LANGUAGE_OPTIONS.map(option => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent></Select><p className="mt-3 text-xs text-muted-foreground">{LANGUAGE_OPTIONS.find(option => option.value === languagePreference)?.description}</p></CardContent></Card>
              </div>
            </section>
          </TabsContent>

          <TabsContent value="notifications" className="space-y-5">
            <Card className="rounded-2xl border-border bg-card shadow-[0_12px_35px_rgba(42,54,71,0.05)]"><CardHeader><CardTitle className="flex items-center gap-2 text-lg"><BellRing className="h-5 w-5 text-[#2d8476]" />Notification preferences</CardTitle><p className="text-sm leading-6 text-muted-foreground">Control when AI Study Buddy should get your attention. Settings are used as each delivery option is available.</p></CardHeader><CardContent className="space-y-3"><PreferenceRow title="Study reminders" description="Allow reminder notifications for scheduled study-plan tasks."><Switch checked={studyRemindersEnabled} onCheckedChange={setStudyRemindersEnabled} aria-label="Study reminders" /></PreferenceRow><PreferenceRow title="In-app alerts" description="Show helpful reminders and workspace notices while you are using AI Study Buddy."><Switch checked={inAppAlertsEnabled} onCheckedChange={setInAppAlertsEnabled} aria-label="In-app alerts" /></PreferenceRow><PreferenceRow title="Email notifications" description="Allow task and account updates to be delivered to your verified email address."><Switch checked={emailNotificationsEnabled} onCheckedChange={setEmailNotificationsEnabled} aria-label="Email notifications" /></PreferenceRow></CardContent></Card>
            <p className="text-center text-xs text-muted-foreground">Save preferences to keep these choices on your account.</p>
          </TabsContent>

          <TabsContent value="data" className="grid gap-5 lg:grid-cols-2">
            <Card className="rounded-2xl border-border bg-card shadow-[0_12px_35px_rgba(42,54,71,0.05)]"><CardHeader><CardTitle className="flex items-center gap-2 text-lg"><CloudDownload className="h-5 w-5 text-[#2d8476]" />Export your data</CardTitle><p className="text-sm leading-6 text-muted-foreground">Download an account copy of your profile, learning records, material text, study plans, quizzes, attempts, and saved assistant conversations.</p></CardHeader><CardContent className="space-y-4"><div className="rounded-2xl bg-muted/60 p-4 text-xs leading-5 text-muted-foreground"><strong className="font-semibold text-foreground">JSON export:</strong> A portable, machine-readable file. Your download starts only when you ask for it.</div><Button type="button" onClick={downloadExport} disabled={exportData.isFetching} variant="outline" className="h-11 w-full rounded-xl border-[#8cc8bc] bg-card text-[#246b61] hover:bg-[#eaf6f2]"><CloudDownload className="mr-2 h-4 w-4" />{exportData.isFetching ? "Preparing export…" : "Download my data"}</Button></CardContent></Card>
            <Card className="rounded-2xl border-[#f0c6c0] bg-card shadow-[0_12px_35px_rgba(42,54,71,0.05)]"><CardHeader><CardTitle className="flex items-center gap-2 text-lg"><Trash2 className="h-5 w-5 text-destructive" />Delete all chats</CardTitle><p className="text-sm leading-6 text-muted-foreground">Permanently remove every AI assistant conversation and its messages. Your materials and study plans will stay safe.</p></CardHeader><CardContent className="space-y-4"><p className="rounded-2xl bg-[#fff5f3] p-4 text-xs leading-5 text-[#925045] dark:bg-[#4b2525] dark:text-[#f3b8ae]">This cannot be undone. We will always ask you to confirm before deleting your chat history.</p><Button type="button" variant="outline" onClick={() => setDeleteChatsOpen(true)} className="h-11 w-full rounded-xl border-destructive/40 text-destructive hover:bg-destructive/10"><Trash2 className="mr-2 h-4 w-4" />Delete all chats</Button></CardContent></Card>
          </TabsContent>

          <TabsContent value="safety" className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
            <Card className="rounded-2xl border-border bg-card shadow-[0_12px_35px_rgba(42,54,71,0.05)]"><CardHeader><CardTitle className="flex items-center gap-2 text-lg"><ShieldCheck className="h-5 w-5 text-[#2d8476]" />Safe learning mode</CardTitle><p className="text-sm leading-6 text-muted-foreground">Keep the assistant’s guidance age-appropriate, gentle, and centered on safe academic learning.</p></CardHeader><CardContent><PreferenceRow title="Use extra learning safeguards" description="When on, the assistant redirects unsafe or unrelated requests to safer, study-focused alternatives."><Switch checked={safeLearningMode} onCheckedChange={setSafeLearningMode} aria-label="Safe learning mode" /></PreferenceRow></CardContent></Card>
            <Card className="rounded-2xl border-0 bg-[#183b46] text-white shadow-[0_18px_45px_rgba(24,59,70,0.18)]"><CardContent className="p-7"><Sparkles className="h-6 w-6 text-[#9fd2c7]" /><p className="mt-6 text-xs font-bold uppercase tracking-[0.18em] text-[#9fd2c7]">Learning-first design</p><h2 className="mt-2 text-2xl font-semibold tracking-tight">A calmer place to ask questions.</h2><p className="mt-3 text-sm leading-6 text-[#c3d8d6]">AI Study Buddy is designed to explain concepts with care, simple language, and a focus on constructive learning.</p></CardContent></Card>
          </TabsContent>

          <TabsContent value="account" className="space-y-5">
            <section className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
              <Card className="rounded-2xl border-border bg-card shadow-[0_12px_35px_rgba(42,54,71,0.05)]"><CardHeader><CardTitle className="flex items-center gap-2 text-lg"><UserRound className="h-5 w-5 text-[#2d8476]" />Profile details</CardTitle><p className="text-sm text-muted-foreground">Update the identity that appears in your private learning workspace.</p></CardHeader><CardContent className="space-y-5"><div className="flex items-center gap-4 rounded-2xl bg-muted/60 p-4"><Avatar className="h-14 w-14 border border-[#cde2de] bg-[#e0f0ed]">{avatarSrc && <AvatarImage src={avatarSrc} alt={account.name} />}<AvatarFallback className="bg-[#e0f0ed] font-semibold text-[#246b61]">{account.initials}</AvatarFallback></Avatar><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-foreground">{account.name}</p><p className="mt-1 truncate text-xs text-muted-foreground">{account.email}</p></div><div className="flex shrink-0 flex-col gap-2 sm:flex-row"><Button type="button" variant="outline" size="sm" className="rounded-lg bg-card" onClick={() => avatarInputRef.current?.click()}><ImagePlus className="mr-2 h-4 w-4" />Change</Button>{(user?.avatarUrl || avatarPreview) && !removeAvatar && <Button type="button" variant="ghost" size="sm" className="rounded-lg text-muted-foreground hover:text-destructive" onClick={() => { setAvatarPreview(null); setAvatarUpload(null); setRemoveAvatar(true); }}><Trash2 className="mr-2 h-4 w-4" />Remove</Button>}</div><input ref={avatarInputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={event => { handleAvatarChange(event.target.files?.[0]); event.currentTarget.value = ""; }} /></div><div className="grid gap-4 sm:grid-cols-2"><div className="space-y-2"><Label htmlFor="display-name">Display name</Label><Input id="display-name" value={displayName} onChange={event => setDisplayName(event.target.value)} placeholder="Your name" maxLength={120} className="h-11 rounded-xl bg-background" /></div><div className="space-y-2"><Label htmlFor="username">Username</Label><Input id="username" value={username} onChange={event => setUsername(event.target.value)} placeholder="study_buddy" maxLength={32} className="h-11 rounded-xl bg-background" /><p className="text-[11px] leading-4 text-muted-foreground">3–32 lowercase letters, numbers, or underscores.</p></div></div></CardContent></Card>
              <Card className="rounded-2xl border-border bg-card shadow-[0_12px_35px_rgba(42,54,71,0.05)]"><CardHeader><CardTitle className="flex items-center gap-2 text-lg"><Mail className="h-5 w-5 text-[#2d8476]" />Email address</CardTitle><p className="text-sm text-muted-foreground">Changing your email always requires a verification code sent to the new address.</p></CardHeader><CardContent className="space-y-4"><div className="space-y-2"><Label htmlFor="email">Sign-in email</Label><Input id="email" type="email" value={newEmail} onChange={event => setNewEmail(event.target.value)} maxLength={320} className="h-11 rounded-xl bg-background" /></div><Button type="button" variant="outline" className="h-11 w-full rounded-xl border-[#8cc8bc] text-[#246b61] hover:bg-[#eaf6f2]" disabled={beginEmailChange.isPending || newEmail.trim() === (user?.email ?? "")} onClick={() => beginEmailChange.mutate({ email: newEmail })}><Mail className="mr-2 h-4 w-4" />{beginEmailChange.isPending ? "Sending code…" : "Verify new email"}</Button><p className="text-xs leading-5 text-muted-foreground">Your current email remains active until you enter the six-digit code.</p></CardContent></Card>
            </section>
            <section className="grid gap-5 lg:grid-cols-2"><Card className="rounded-2xl border-border bg-card shadow-[0_12px_35px_rgba(42,54,71,0.05)]"><CardHeader><CardTitle className="flex items-center gap-2 text-base"><Info className="h-5 w-5 text-[#9b7247]" />About {APP_NAME}</CardTitle></CardHeader><CardContent className="space-y-3 text-sm"><div className="flex items-center justify-between border-b border-border pb-3"><span className="text-muted-foreground">Version</span><Badge className="rounded-full border-0 bg-[#f5eadc] text-[#9b7247]">v{APP_VERSION}</Badge></div><p className="text-xs leading-5 text-muted-foreground">{APP_DESCRIPTION}</p></CardContent></Card><Card className="rounded-2xl border-[#f0c6c0] bg-card shadow-[0_12px_35px_rgba(42,54,71,0.05)]"><CardHeader><CardTitle className="flex items-center gap-2 text-base text-destructive"><ShieldOff className="h-5 w-5" />Delete account</CardTitle><p className="text-xs leading-5 text-muted-foreground">Permanently delete your account and all data linked to it, including study materials, plans, quizzes, and chats.</p></CardHeader><CardContent><Button type="button" variant="outline" className="h-10 w-full rounded-xl border-destructive/40 text-destructive hover:bg-destructive/10" onClick={() => setDeleteAccountOpen(true)}><Trash2 className="mr-2 h-4 w-4" />Delete my account</Button></CardContent></Card></section>
          </TabsContent>
        </Tabs>
      </div>

      <AlertDialog open={deleteChatsOpen} onOpenChange={setDeleteChatsOpen}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Delete all saved chats?</AlertDialogTitle><AlertDialogDescription>This permanently removes every conversation and message in your AI assistant history. Your materials, quizzes, and study plans are not affected.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={deleteAllChats.isPending}>Keep my chats</AlertDialogCancel><AlertDialogAction disabled={deleteAllChats.isPending} onClick={() => deleteAllChats.mutate()} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">{deleteAllChats.isPending ? "Deleting…" : "Delete all chats"}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>

      <AlertDialog open={emailVerificationOpen} onOpenChange={setEmailVerificationOpen}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Verify your new email</AlertDialogTitle><AlertDialogDescription>Enter the six-digit code sent to <strong className="font-semibold text-foreground">{newEmail}</strong>. Your current email stays active until the code is correct.</AlertDialogDescription></AlertDialogHeader><div className="space-y-2"><Label htmlFor="email-change-code">Verification code</Label><Input id="email-change-code" inputMode="numeric" autoComplete="one-time-code" value={emailOtp} onChange={event => setEmailOtp(event.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="000000" className="h-11 rounded-xl text-center text-lg tracking-[0.35em]" /></div><AlertDialogFooter><AlertDialogCancel disabled={verifyEmailChange.isPending}>Cancel</AlertDialogCancel><AlertDialogAction disabled={emailOtp.length !== 6 || verifyEmailChange.isPending} onClick={() => verifyEmailChange.mutate({ otp: emailOtp })}>{verifyEmailChange.isPending ? "Verifying…" : "Confirm email"}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>

      <AlertDialog open={deleteAccountOpen} onOpenChange={open => { setDeleteAccountOpen(open); if (!open) setDeleteAccountConfirmation(""); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Delete your AI Study Buddy account?</AlertDialogTitle><AlertDialogDescription>This is permanent. It removes your account and all linked workspace data. Type <strong className="font-semibold text-foreground">DELETE</strong> to unlock the final action.</AlertDialogDescription></AlertDialogHeader><div className="space-y-2"><Label htmlFor="account-delete-confirmation">Confirmation</Label><Input id="account-delete-confirmation" value={deleteAccountConfirmation} onChange={event => setDeleteAccountConfirmation(event.target.value)} placeholder="Type DELETE" className="h-11 rounded-xl" /></div><AlertDialogFooter><AlertDialogCancel disabled={deleteAccount.isPending}>Cancel</AlertDialogCancel><AlertDialogAction disabled={deleteAccountConfirmation !== "DELETE" || deleteAccount.isPending} onClick={() => deleteAccount.mutate({ confirmation: "DELETE" })} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">{deleteAccount.isPending ? "Deleting…" : "Delete account"}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    </div>
  );
}
