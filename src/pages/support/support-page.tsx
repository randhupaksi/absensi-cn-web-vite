import { AnimatedBackground } from "@/features/auth/components/animated-background";
import { TicketConversation } from "@/features/support/components/ticket-ui";
import { SupportNotificationPermissionModal } from "@/features/support/components/support-notification-permission-modal";
import {
  mergeOlderTicketMessages,
  mergeTicketDetail,
  supportQueryKeys,
} from "@/features/support/lib/ticket-cache";
import { useSupportTicketLive } from "@/features/support/hooks/use-support-ticket-live";
import { AppImage } from "@/components/media/app-image";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { BackButton } from "@/components/ui/back-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  publicSupportTicketSchema,
  type PublicSupportTicketForm,
} from "@/lib/validations/support-schema";
import {
  accessPublicSupportTicket,
  accessPublicSupportTicketByCode,
  createPublicSupportTicket,
  replyPublicSupportTicket,
  resumePasswordReset,
  startPasswordReset,
} from "@/services/support.service";
import type { PublicTicketCredentials, SupportTicket } from "@/types/support";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  Clipboard,
  Eye,
  EyeOff,
  GraduationCap,
  Info,
  KeyRound,
  LifeBuoy,
  LoaderCircle,
  MessageSquareText,
  Search,
  ShieldAlert,
  UserRound,
} from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import { useForm } from "react-hook-form";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  notifySupportUpdate,
  requestPublicSupportNotificationPermission,
} from "@/lib/support-notifications";

const SESSION_KEY = "absensi-cn-support-ticket";

export default function SupportPage() {
  const [searchParams] = useSearchParams();
  const resumeTokenRef = useRef(
    new URLSearchParams(window.location.hash.slice(1)).get("resume")?.trim() ??
      "",
  );
  const [resumingPasswordReset, setResumingPasswordReset] = useState(
    Boolean(resumeTokenRef.current),
  );
  const requestedPortal =
    searchParams.get("portal") === "staff" ? "staff" : "student";
  const [mode, setMode] = useState<"create" | "track">(
    searchParams.get("mode") === "track" ? "track" : "create",
  );
  const [credentials, setCredentials] =
    useState<PublicTicketCredentials | null>(() => readSavedCredentials());
  const [accessInput, setAccessInput] = useState("");
  const [showAccessCode, setShowAccessCode] = useState(false);
  const [reply, setReply] = useState("");
  const [identityError, setIdentityError] = useState("");
  const [studentUnitChoiceRequired, setStudentUnitChoiceRequired] = useState(false);
  const [notificationPromptOpen, setNotificationPromptOpen] = useState(false);
  const lastPublicMessageID = useRef<string | undefined>(undefined);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const form = useForm<PublicSupportTicketForm>({
    resolver: zodResolver(publicSupportTicketSchema),
    defaultValues: {
      portal: requestedPortal,
      identifier: "",
      school_unit_code: "",
      requester_name: "",
      message: "",
    },
  });
  // Keep the active tab in local state so the switch paints immediately. The
  // form value is synchronized without validation; validation still runs once
  // on submit, so changing tabs never waits on the resolver.
  const [portal, setPortal] =
    useState<PublicSupportTicketForm["portal"]>(requestedPortal);
  const switchPortal = (value: PublicSupportTicketForm["portal"]) => {
    setPortal(value);
    form.setValue("portal", value, {
      shouldDirty: false,
      shouldTouch: false,
      shouldValidate: false,
    });
    form.clearErrors(["identifier", "requester_name"]);
    form.setValue("school_unit_code", "");
    setStudentUnitChoiceRequired(false);
    setIdentityError("");
  };

  const ticketQuery = useQuery({
    queryKey: supportQueryKeys.publicTicket(credentials?.referenceCode),
    queryFn: () =>
      accessPublicSupportTicket(
        credentials!.referenceCode,
        credentials!.accessCode,
      ),
    enabled: Boolean(credentials),
    refetchInterval: 15_000,
    retry: false,
    structuralSharing: (current, next) =>
      mergeTicketDetail(
        current as SupportTicket | undefined,
        next as SupportTicket,
      ),
  });

  const liveStatus = useSupportTicketLive({
    liveToken: ticketQuery.data?.live_token,
    enabled: Boolean(credentials),
    scopeKey: credentials?.referenceCode ?? "",
    onTicketUpdated: () => {
      void queryClient.invalidateQueries({
        queryKey: supportQueryKeys.publicTicket(credentials?.referenceCode),
      });
    },
    onRenew: () => {
      void queryClient.invalidateQueries({
        queryKey: supportQueryKeys.publicTicket(credentials?.referenceCode),
      });
    },
  });

  useEffect(() => {
    if (credentials) {
      setMode("track");
      setAccessInput(credentials.accessCode);
    }
  }, [credentials]);

  useEffect(() => {
    const latest = ticketQuery.data?.messages?.at(-1);
    if (!latest) return;
    if (!lastPublicMessageID.current) {
      lastPublicMessageID.current = latest.id;
      return;
    }
    if (lastPublicMessageID.current === latest.id) return;
    lastPublicMessageID.current = latest.id;
    if (latest.sender_role === "ADMIN" || latest.sender_role === "SYSTEM") {
      notifySupportUpdate("Pembaruan tiket bantuan", latest.body);
    }
  }, [ticketQuery.data?.messages]);

  const createMutation = useMutation({
    mutationFn: createPublicSupportTicket,
    onSuccess: (result) => {
      setIdentityError("");
      setStudentUnitChoiceRequired(false);
      const next = {
        referenceCode: result.ticket.reference_code,
        accessCode: result.access_code,
      };
      saveCredentials(next);
      setCredentials(next);
      setNotificationPromptOpen(true);
      toast.success("Tiket berhasil dibuat", {
        description: "Simpan kode akses sebelum meninggalkan halaman.",
      });
    },
    onError: (error) => {
      const apiError = error as Error & { code?: string };
      if (apiError.code === "STUDENT_UNIT_CHOICE_REQUIRED") {
        setStudentUnitChoiceRequired(true);
        setIdentityError("");
        return;
      }
      if (apiError.code === "ACCOUNT_DETAILS_NOT_MATCHED") {
        setIdentityError(
          portal === "student"
            ? "Nama lengkap dan NIS belum cocok dengan data sekolah. Periksa kembali keduanya."
            : "Nama lengkap dan username guru belum cocok dengan data akun. Periksa kembali keduanya.",
        );
        return;
      }
      setIdentityError("");
      toast.error("Tiket belum berhasil dibuat", {
        description: error.message,
      });
    },
  });

  const accessMutation = useMutation({
    mutationFn: () => accessPublicSupportTicketByCode(accessInput.trim()),
    onSuccess: (ticket) => {
      const next = {
        referenceCode: ticket.reference_code,
        accessCode: accessInput.trim(),
      };
      saveCredentials(next);
      setCredentials(next);
      queryClient.setQueryData(
        supportQueryKeys.publicTicket(next.referenceCode),
        ticket,
      );
    },
    onError: (error) =>
      toast.error("Tiket tidak ditemukan", { description: error.message }),
  });

  const replyMutation = useMutation({
    mutationFn: () =>
      replyPublicSupportTicket(
        credentials!.referenceCode,
        credentials!.accessCode,
        reply,
      ),
    onSuccess: (ticket) => {
      queryClient.setQueryData(
        supportQueryKeys.publicTicket(credentials?.referenceCode),
        (current: typeof ticket | undefined) =>
          mergeTicketDetail(current, ticket),
      );
      setReply("");
      toast.success("Balasan terkirim");
    },
    onError: (error) =>
      toast.error("Balasan belum terkirim", { description: error.message }),
  });

  const resetMutation = useMutation({
    mutationFn: () =>
      startPasswordReset(credentials!.referenceCode, credentials!.accessCode),
    onSuccess: (session) => {
      navigate(
        `/support/reset-password?portal=${session.portal}#token=${encodeURIComponent(session.token)}&expires_at=${encodeURIComponent(session.expires_at)}`,
        { replace: false },
      );
    },
    onError: (error) =>
      toast.error("Sesi reset belum dapat dibuat", {
        description: error.message,
      }),
  });

  const resumeResetMutation = useMutation({
    mutationFn: resumePasswordReset,
    onSuccess: (session) => {
      navigate(
        `/support/reset-password?portal=${session.portal}#token=${encodeURIComponent(session.token)}&expires_at=${encodeURIComponent(session.expires_at)}`,
        { replace: true },
      );
    },
    onError: (error) => {
      setResumingPasswordReset(false);
      setMode("track");
      toast.error("Tautan pemulihan tidak dapat digunakan", {
        description:
          error.message || "Masukkan kode akses tiket untuk melanjutkan.",
      });
    },
  });

  useEffect(() => {
    const token = resumeTokenRef.current;
    if (!token) return;
    resumeTokenRef.current = "";
    const url = new URL(window.location.href);
    url.hash = "";
    window.history.replaceState(window.history.state, "", url);
    resumeResetMutation.mutate(token);
  }, [resumeResetMutation]);

  const loadOlderMutation = useMutation({
    mutationFn: () =>
      accessPublicSupportTicket(
        credentials!.referenceCode,
        credentials!.accessCode,
        ticketQuery.data?.messages?.length ?? 0,
      ),
    onSuccess: (olderTicket) => {
      queryClient.setQueryData(
        supportQueryKeys.publicTicket(credentials?.referenceCode),
        (current: typeof olderTicket | undefined) =>
          mergeOlderTicketMessages(current, olderTicket),
      );
    },
    onError: (error) =>
      toast.error("Pesan sebelumnya belum dimuat", {
        description: error.message,
      }),
  });

  const clearCredentials = () => {
    if (typeof window !== "undefined") {
      window.sessionStorage.removeItem(SESSION_KEY);
    }
    setCredentials(null);
    setAccessInput("");
    createMutation.reset();
    queryClient.removeQueries({ queryKey: supportQueryKeys.publicTickets() });
    setMode("track");
  };

  const loginHref = portal === "staff" ? "/login/staff" : "/login/student";
  const justCreated = createMutation.data;
  const ticketView = Boolean(credentials);
  const returnToSupportHome = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    clearCredentials();
    setMode("create");
    navigate("/support", { replace: true });
  };

  if (resumingPasswordReset) {
    return <PasswordResetResumeLoading />;
  }

  return (
    <main className="relative min-h-[100svh] overflow-hidden bg-[linear-gradient(180deg,#f3fbf7_0%,#e3f3ec_52%,#edf7f3_100%)] px-3 py-4 text-slate-800 dark:bg-none dark:bg-slate-950 dark:text-slate-100 sm:px-6 sm:py-5">
      <AnimatedBackground />
      <ThemeToggle placement="fixed" />
      <div className="relative mx-auto w-full max-w-6xl">
        <header
          className={`mb-5 flex items-center gap-4 ${ticketView ? "pt-0" : "justify-between pr-20"}`}
        >
          <BackButton
            href={ticketView ? "/support" : loginHref}
            label="Kembali"
            fixed={false}
            onClick={ticketView ? returnToSupportHome : undefined}
          />
          {!ticketView ? (
            <div className="hidden items-center gap-3 sm:flex">
              <AppImage
                src="/images/optimized/logo-sma-smk-yatkj-ui.png"
                alt="Logo Citra Negara"
                width={36}
                height={36}
                className="size-9 object-contain"
              />
              <div>
                <p className="text-sm font-bold">Citra Negara</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Pusat Bantuan Akun
                </p>
              </div>
            </div>
          ) : null}
        </header>

        <section className="grid gap-6">
          {!ticketView ? (
            <>
              <aside className="rounded-[30px] border border-emerald-200/40 bg-emerald-950 p-5 text-white shadow-[0_26px_70px_rgba(6,78,59,0.22)] dark:border-emerald-800/55 sm:p-6 lg:flex lg:items-center lg:justify-between lg:gap-10">
                <div className="lg:max-w-[52%]">
                  <span className="flex size-10 items-center justify-center rounded-2xl bg-emerald-400/15 text-emerald-300">
                    <LifeBuoy className="size-5" />
                  </span>
                  <p className="mt-4 text-xs font-bold uppercase tracking-[0.18em] text-emerald-300">
                    Pusat dukungan akun
                  </p>
                  <h1 className="mt-2 font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
                    Pulihkan akses akun dengan aman
                  </h1>
                  <p className="mt-2 text-sm leading-6 text-emerald-50/75">
                    Kirim kendala, simpan kode akses, lalu pantau konfirmasi
                    admin langsung dari halaman ini.
                  </p>
                </div>
                <div className="hidden mt-4 space-y-2 sm:block lg:mt-0 lg:w-[44%]">
                  {[
                    [ShieldAlert, "Admin akan mencocokkan identitas akun"],
                    [MessageSquareText, "Balasan tampil di percakapan tiket"],
                    [KeyRound, "Password dibuat sendiri setelah disetujui"],
                  ].map(([Icon, label]) => (
                    <div
                      key={label as string}
                      className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm text-emerald-50"
                    >
                      <Icon className="size-4 shrink-0 text-emerald-300" />{" "}
                      {label as string}
                    </div>
                  ))}
                </div>
              </aside>

              <div className="space-y-5">
                <div className="grid grid-cols-2 gap-2 rounded-[22px] border border-slate-200 bg-white/85 p-2 shadow-sm dark:border-slate-700 dark:bg-slate-900/85">
                  <ModeButton
                    active={mode === "create"}
                    onClick={() => setMode("create")}
                    icon={MessageSquareText}
                    label="Buat tiket"
                  />
                  <ModeButton
                    active={mode === "track"}
                    onClick={() => setMode("track")}
                    icon={Search}
                    label="Lacak tiket"
                  />
                </div>

                <form
                  onSubmit={form.handleSubmit((values) => {
                    if (
                      portal === "student" &&
                      studentUnitChoiceRequired &&
                      !values.school_unit_code
                    ) {
                      setIdentityError("Pilih unit sekolah sebelum mengirim tiket.");
                      return;
                    }
                    createMutation.mutate(values);
                  })}
                  aria-hidden={mode !== "create" || Boolean(justCreated)}
                  className={`${mode === "create" && !justCreated ? "" : "hidden"} rounded-[30px] border border-slate-200/80 bg-white/95 p-5 shadow-[0_22px_60px_rgba(15,23,42,0.09)] dark:border-slate-700 dark:bg-slate-900/90 sm:p-7`}
                >
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-600 dark:text-emerald-300">
                      Form pemulihan akun
                    </p>
                    <h2 className="mt-2 font-heading text-2xl font-semibold">
                      Ceritakan kendala loginmu
                    </h2>
                    <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
                      Respons tidak memastikan apakah akun terdaftar. Admin
                      tetap melakukan pemeriksaan sebelum menyetujui reset.
                    </p>
                  </div>

                  <div className="mt-6 grid grid-cols-2 gap-2 rounded-2xl border border-slate-200/80 bg-slate-100 p-1.5 dark:border-slate-700/80 dark:bg-slate-950/70">
                    {(["student", "staff"] as const).map((value) => (
                      <Button
                        key={value}
                        type="button"
                        variant="ghost"
                        aria-pressed={portal === value}
                        onClick={() => switchPortal(value)}
                        className={`support-tab group relative inline-flex min-h-12 flex-col items-center justify-center gap-1.5 rounded-xl border px-4 py-3 text-sm font-semibold leading-none transition-none outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-100 dark:focus-visible:ring-offset-slate-950 sm:flex-row ${portal === value ? "border-emerald-500 bg-emerald-600 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] hover:!translate-y-0 hover:!bg-emerald-600 hover:!text-white hover:!shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] dark:border-emerald-400/80 dark:bg-emerald-950/80 dark:text-emerald-100 dark:shadow-[inset_0_1px_0_rgba(110,231,183,0.12)] dark:hover:!translate-y-0 dark:hover:!bg-emerald-950/80 dark:hover:!text-emerald-100 dark:hover:!shadow-[inset_0_1px_0_rgba(110,231,183,0.12)]" : "border-transparent text-slate-500 hover:border-emerald-200/70 hover:bg-white/75 hover:text-emerald-800 hover:shadow-[inset_0_0_0_1px_rgba(148,163,184,0.28)] dark:border-transparent dark:text-slate-400 dark:hover:border-emerald-700/70 dark:hover:bg-slate-800/80 dark:hover:text-emerald-200 dark:hover:shadow-[inset_0_0_0_1px_rgba(110,231,183,0.16)]"}`}
                      >
                        {value === "student" ? (
                          <UserRound
                            className="size-4 shrink-0"
                            aria-hidden="true"
                          />
                        ) : (
                          <GraduationCap
                            className="size-4 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        {value === "student" ? "Akun Siswa" : "Akun Guru"}
                      </Button>
                    ))}
                  </div>

                  <div className="mt-6 grid gap-5 sm:grid-cols-2">
                    <FormField
                      label="Nama lengkap"
                      error={form.formState.errors.requester_name?.message}
                    >
                      <Input
                        placeholder="Nama sesuai data sekolah"
                        autoComplete="name"
                        className="h-14 rounded-[1.2rem] px-4 dark:!bg-[#172532]"
                        {...form.register("requester_name")}
                        onChange={(event) => {
                          setIdentityError("");
                          setStudentUnitChoiceRequired(false);
                          form.setValue("school_unit_code", "");
                          form.setValue(
                            "requester_name",
                            event.currentTarget.value,
                            {
                              shouldValidate: Boolean(
                                form.formState.errors.requester_name,
                              ),
                            },
                          );
                        }}
                      />
                    </FormField>
                    <FormField
                      label={portal === "student" ? "NIS" : "Username guru"}
                      error={form.formState.errors.identifier?.message}
                    >
                      <Input
                        placeholder={
                          portal === "student"
                            ? "Masukkan NIS (8–10 digit)"
                            : "Masukkan username guru"
                        }
                        inputMode={portal === "student" ? "numeric" : "text"}
                        pattern={portal === "student" ? "[0-9]*" : undefined}
                        maxLength={portal === "student" ? 10 : 50}
                        className="h-14 rounded-[1.2rem] px-4 dark:!bg-[#172532]"
                        {...form.register("identifier")}
                        onChange={(event) => {
                          setIdentityError("");
                          setStudentUnitChoiceRequired(false);
                          form.setValue("school_unit_code", "");
                          if (portal === "student") {
                            const value = event.currentTarget.value
                              .replace(/\D/g, "")
                              .slice(0, 10);
                            event.currentTarget.value = value;
                            form.setValue("identifier", value, {
                              shouldValidate: Boolean(
                                form.formState.errors.identifier,
                              ),
                            });
                            return;
                          }
                          form.setValue(
                            "identifier",
                            event.currentTarget.value,
                            {
                              shouldValidate: Boolean(
                                form.formState.errors.identifier,
                              ),
                            },
                          );
                        }}
                      />
                    </FormField>
                  </div>

                  {portal === "student" && studentUnitChoiceRequired ? (
                    <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 dark:border-amber-700/60 dark:bg-amber-950/35">
                      <FormField label="Unit sekolah">
                        <select
                          value={form.watch("school_unit_code") ?? ""}
                          onChange={(event) => {
                            setIdentityError("");
                            form.setValue("school_unit_code", event.currentTarget.value, {
                              shouldValidate: true,
                            });
                          }}
                          className="h-14 w-full rounded-[1.2rem] border border-slate-200 bg-white px-4 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-[#172532] dark:text-slate-100"
                        >
                          <option value="">Pilih unit sekolah</option>
                          <option value="SMK">SMK Citra Negara</option>
                          <option value="SMA">SMA Citra Negara</option>
                          <option value="SMP">SMP Citra Negara</option>
                        </select>
                      </FormField>
                      <p className="mt-2 text-xs leading-5 text-amber-800 dark:text-amber-200">
                        Identitasmu cocok di lebih dari satu unit. Pilih unit akun siswa yang ingin dipulihkan.
                      </p>
                    </div>
                  ) : null}

                  {identityError ? (
                    <p
                      role="alert"
                      className="mt-3 rounded-lg border border-rose-300/80 bg-rose-50 px-3 py-2.5 text-sm leading-5 text-rose-800 dark:border-rose-800 dark:bg-rose-950/35 dark:text-rose-200"
                    >
                      {identityError}
                    </p>
                  ) : null}

                  <div className="mt-5">
                    <FormField
                      label="Keterangan kendala"
                      error={form.formState.errors.message?.message}
                    >
                      <Textarea
                        rows={5}
                        maxLength={1500}
                        placeholder="Jelaskan kendala yang kamu alami secara singkat..."
                        className="min-h-32 rounded-xl bg-slate-50 px-4 py-3 dark:!bg-[#172532]"
                        {...form.register("message")}
                      />
                    </FormField>
                  </div>

                  <Button
                    type="submit"
                    variant="success"
                    disabled={createMutation.isPending}
                    className="mt-6 h-12 w-full rounded-xl text-sm font-semibold"
                  >
                    {createMutation.isPending ? (
                      <LoaderCircle className="animate-spin" />
                    ) : (
                      <MessageSquareText />
                    )}
                    Kirim tiket ke admin
                  </Button>
                </form>

                <div
                  aria-hidden={mode !== "track" || Boolean(ticketQuery.data)}
                  className={`${mode === "track" && !ticketQuery.data ? "" : "hidden"} rounded-[30px] border border-slate-200/80 bg-white/95 p-5 shadow-[0_22px_60px_rgba(15,23,42,0.09)] dark:border-slate-700 dark:bg-slate-900/90 sm:p-7`}
                >
                  <h2 className="font-heading text-2xl font-semibold">
                    Lacak tiket bantuan
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
                    Masukkan kode akses yang kamu simpan saat tiket dibuat. Kode
                    ini adalah kunci untuk membuka tiketmu.
                  </p>
                  <form
                    className="mt-6 space-y-5"
                    onSubmit={(event) => {
                      event.preventDefault();
                      if (!accessMutation.isPending && accessInput.trim()) {
                        accessMutation.mutate();
                      }
                    }}
                  >
                    <FormField label="Kode akses tiket">
                      <div className="relative">
                        <Input
                          type={showAccessCode ? "text" : "password"}
                          value={accessInput}
                          onChange={(event) =>
                            setAccessInput(event.target.value.toUpperCase())
                          }
                          placeholder="XXXX-XXXX-XXXX"
                          className="h-14 rounded-[1.2rem] pr-12 dark:!bg-slate-900"
                        />
                        <div className="absolute right-3 top-1/2 -translate-y-1/2">
                          <button
                            type="button"
                            onClick={() => setShowAccessCode((value) => !value)}
                            className="flex size-8 items-center justify-center rounded-full text-slate-400 hover:bg-emerald-50 hover:text-emerald-700 dark:hover:bg-emerald-950"
                          >
                            <span className="sr-only">
                              Tampilkan kode akses
                            </span>
                            {showAccessCode ? (
                              <EyeOff className="size-4" />
                            ) : (
                              <Eye className="size-4" />
                            )}
                          </button>
                        </div>
                      </div>
                    </FormField>
                    <Button
                      type="submit"
                      variant="success"
                      className="h-12 w-full rounded-2xl"
                      disabled={accessMutation.isPending || !accessInput.trim()}
                    >
                      {accessMutation.isPending ? (
                        <LoaderCircle className="animate-spin" />
                      ) : (
                        <Search />
                      )}{" "}
                      Buka tiket
                    </Button>
                  </form>
                </div>

                {ticketQuery.isLoading ? (
                  <div className="flex min-h-64 items-center justify-center rounded-[30px] border border-slate-200 bg-white/90 dark:border-slate-700 dark:bg-slate-900">
                    <LoaderCircle className="size-7 animate-spin text-emerald-500" />
                  </div>
                ) : null}
                {ticketQuery.error ? (
                  <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
                    {ticketQuery.error.message}
                  </div>
                ) : null}
                {ticketQuery.data ? (
                  <>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={clearCredentials}
                        className="rounded-full border border-slate-200 bg-white/80 px-4 py-2 text-xs font-semibold text-slate-600 transition hover:border-emerald-300 hover:text-emerald-700 active:scale-[0.98] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-emerald-700 dark:hover:text-emerald-300"
                      >
                        Lacak tiket lain
                      </button>
                    </div>
                    <TicketConversation
                      ticket={ticketQuery.data}
                      reply={reply}
                      onReplyChange={setReply}
                      onReply={() => replyMutation.mutate()}
                      isReplying={replyMutation.isPending}
                      onStartReset={() => resetMutation.mutate()}
                      isStartingReset={resetMutation.isPending}
                      onLoadOlder={() => loadOlderMutation.mutate()}
                      isLoadingOlder={loadOlderMutation.isPending}
                      liveStatus={liveStatus}
                    />
                  </>
                ) : null}
              </div>
            </>
          ) : null}

          {ticketView ? (
            <div className="space-y-5">
              {justCreated && !ticketQuery.data ? (
                <CredentialCard
                  accessCode={justCreated.access_code}
                  onContinue={() => createMutation.reset()}
                />
              ) : null}
              {ticketQuery.isLoading ? (
                <div className="flex min-h-64 items-center justify-center rounded-[30px] border border-slate-200 bg-white/90 dark:border-slate-700 dark:bg-slate-900">
                  <LoaderCircle className="size-7 animate-spin text-emerald-500" />
                </div>
              ) : null}
              {ticketQuery.error ? (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
                  {ticketQuery.error.message}
                </div>
              ) : null}
              {ticketQuery.data && credentials ? (
                <AccessCodeCard accessCode={credentials.accessCode} />
              ) : null}
              {ticketQuery.data ? (
                <TicketConversation
                  ticket={ticketQuery.data}
                  reply={reply}
                  onReplyChange={setReply}
                  onReply={() => replyMutation.mutate()}
                  isReplying={replyMutation.isPending}
                  onStartReset={() => resetMutation.mutate()}
                  isStartingReset={resetMutation.isPending}
                  onLoadOlder={() => loadOlderMutation.mutate()}
                  isLoadingOlder={loadOlderMutation.isPending}
                  liveStatus={liveStatus}
                />
              ) : null}
            </div>
          ) : null}
        </section>
      </div>
      <SupportNotificationPermissionModal
        open={notificationPromptOpen}
        onOpenChange={setNotificationPromptOpen}
        onEnable={() =>
          credentials
            ? requestPublicSupportNotificationPermission(
                credentials.referenceCode,
                credentials.accessCode,
              )
            : Promise.resolve<NotificationPermission>("denied")
        }
      />
    </main>
  );
}

function PasswordResetResumeLoading() {
  return (
    <main className="relative flex min-h-[100svh] items-center justify-center overflow-hidden bg-[linear-gradient(180deg,#f3fbf7_0%,#e3f3ec_52%,#edf7f3_100%)] p-5 text-slate-800 dark:bg-none dark:bg-slate-950 dark:text-slate-100">
      <AnimatedBackground />
      <ThemeToggle placement="fixed" />
      <section className="relative w-full max-w-md rounded-[30px] border border-slate-200/80 bg-white/95 p-7 text-center shadow-[0_22px_60px_rgba(15,23,42,0.09)] dark:border-slate-700 dark:bg-slate-900/90">
        <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
          <LoaderCircle className="size-6 animate-spin" />
        </span>
        <h1 className="mt-5 font-heading text-xl font-semibold tracking-tight">
          Menyiapkan reset password
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
          Tautan notifikasi sedang diverifikasi dengan aman.
        </p>
      </section>
    </main>
  );
}

function ModeButton({
  active,
  onClick,
  icon: Icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: typeof Search;
  label: string;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      aria-pressed={active}
      onClick={onClick}
      className={`support-tab h-11 w-full rounded-xl px-4 text-sm font-semibold transition-none ${active ? "bg-emerald-600 text-white shadow-[0_3px_10px_rgba(5,150,105,0.12)] hover:!translate-y-0 hover:!bg-emerald-600 hover:!text-white hover:!shadow-[0_3px_10px_rgba(5,150,105,0.12)] dark:bg-emerald-950/80 dark:text-emerald-100 dark:shadow-[0_2px_8px_rgba(16,185,129,0.08)] dark:hover:!translate-y-0 dark:hover:!bg-emerald-950/80 dark:hover:!text-emerald-100 dark:hover:!shadow-[0_2px_8px_rgba(16,185,129,0.08)]" : "border border-transparent text-slate-600 hover:border-emerald-300/70 hover:bg-emerald-50 hover:text-emerald-800 hover:shadow-[inset_0_0_0_1px_rgba(16,185,129,0.12)] dark:border-transparent dark:text-slate-300 dark:hover:border-emerald-700/70 dark:hover:bg-emerald-950/45 dark:hover:text-emerald-200 dark:hover:shadow-[inset_0_0_0_1px_rgba(52,211,153,0.14)]"}`}
    >
      <Icon className="size-4" />
      {label}
    </Button>
  );
}

function FormField({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label className="text-sm font-semibold">{label}</Label>
      {children}
      {error ? <p className="text-sm text-rose-600">{error}</p> : null}
    </div>
  );
}

function CredentialCard({
  accessCode,
  onContinue,
}: {
  accessCode: string;
  onContinue: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(accessCode);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };
  return (
    <section className="rounded-[30px] border border-emerald-300 bg-white/95 p-5 shadow-[0_22px_60px_rgba(15,23,42,0.09)] dark:border-emerald-800 dark:bg-slate-900/95 sm:p-7">
      <div className="flex gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
          <Check className="size-5" />
        </span>
        <div>
          <h2 className="font-heading text-2xl font-semibold">
            Tiket berhasil dibuat
          </h2>
          <p className="mt-1 text-sm leading-6 text-slate-500 dark:text-slate-400">
            Simpan satu kode ini. Kode akses adalah kunci untuk membuka kembali
            tiketmu.
          </p>
        </div>
      </div>
      <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-950/60">
        <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-slate-400">
          Kode akses tiket
        </p>
        <div className="mt-2 flex items-center justify-between gap-4">
          <code className="min-w-0 break-all text-lg font-semibold tracking-[0.08em] text-slate-900 dark:text-white">
            {accessCode}
          </code>
          <Button
            type="button"
            variant="success"
            className="h-10 shrink-0 rounded-xl px-4 shadow-none hover:shadow-none focus-visible:shadow-none"
            onClick={copy}
          >
            {copied ? <Check /> : <Clipboard />}
            {copied ? "Tersalin" : "Salin kode"}
          </Button>
        </div>
      </div>
      <p className="mt-3 rounded-2xl border border-sky-200/80 bg-sky-50/80 p-4 text-xs leading-5 text-sky-800 dark:border-sky-800/70 dark:bg-sky-950/30 dark:text-sky-200">
        Jelaskan masalahmu dengan jelas saat membalas tiket. Sertakan halaman
        atau fitur yang bermasalah, langkah yang sudah dilakukan, dan pesan
        error jika ada agar admin dapat membantu lebih cepat.
      </p>
      <p className="mt-4 rounded-2xl bg-amber-50 p-4 text-xs leading-5 text-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
        Akses sementara tersimpan selama tab browser ini belum ditutup. Jika
        kode akses hilang, buat tiket pemulihan baru. Jangan unduh atau simpan
        kode pada perangkat umum.
      </p>
      <Button
        type="button"
        variant="success"
        className="mt-5 h-11 w-full rounded-2xl"
        onClick={onContinue}
      >
        Pantau balasan admin
      </Button>
    </section>
  );
}

function AccessCodeCard({ accessCode }: { accessCode: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(accessCode);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  return (
    <section className="rounded-[24px] border border-slate-200/80 bg-white/95 p-4 shadow-[0_14px_36px_rgba(15,23,42,0.07)] dark:border-slate-700 dark:bg-slate-900/90 dark:shadow-none sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-slate-400">
            Kode akses tiket
          </p>
          <code className="mt-1 block break-all text-lg font-semibold tracking-[0.08em] text-slate-900 dark:text-white">
            {accessCode}
          </code>
        </div>
        <Button
          type="button"
          variant="success"
          className="h-10 shrink-0 rounded-xl px-4 shadow-none hover:shadow-none focus-visible:shadow-none"
          onClick={copy}
        >
          {copied ? <Check /> : <Clipboard />}
          {copied ? "Tersalin" : "Salin kode"}
        </Button>
      </div>
      <div className="mt-3 flex gap-2.5 rounded-xl border border-sky-200/80 bg-sky-50/80 p-3 text-xs leading-5 text-sky-800 dark:border-sky-800/70 dark:bg-sky-950/30 dark:text-sky-200">
        <Info className="mt-0.5 size-4 shrink-0" />
        <p>
          Jika halaman percakapan tertutup, gunakan kode akses ini untuk
          membukanya kembali. Simpan di tempat yang aman.
        </p>
      </div>
      <p className="mt-3 px-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
        Jelaskan masalahmu dengan jelas. Sertakan halaman atau fitur yang
        bermasalah, langkah yang sudah dilakukan, dan pesan error jika ada agar
        admin dapat membantu lebih cepat.
      </p>
    </section>
  );
}

function readSavedCredentials(): PublicTicketCredentials | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as PublicTicketCredentials;
    return value.referenceCode && value.accessCode ? value : null;
  } catch {
    return null;
  }
}

function saveCredentials(value: PublicTicketCredentials) {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(value));
}
