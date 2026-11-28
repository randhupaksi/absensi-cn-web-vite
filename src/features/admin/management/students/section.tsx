"use client";

import dynamic from "@/lib/dynamic";
import { formatPersonName } from "@/lib/format-person-name";
import { EmptyState } from "@/features/admin/dashboard/widgets/empty-state";
import {
  ActionButtons,
  AddButton,
  DataTable,
  DataTableBody,
  DataTableCard,
  DataTableCell,
  DataTableHeadRow,
  DataTableRow,
  MobileDataCard,
  MobileDataField,
  MobileDataFooter,
  MobileDataHeader,
  MobileDataList,
  SearchFilterBar,
  SectionTabSwitch,
  StatCard,
  StatusBadge,
  getInitials,
  usePagination,
} from "@/features/admin/management/shared/section-ui";
import {
  AttendanceRuleCreateModal,
  AttendanceRuleEditModal,
} from "@/features/admin/management/students/attendance-modals";
import {
  StudentMembershipCreateModal,
  StudentMembershipEditModal,
  MembershipStatusBadge,
  formatDateTime,
} from "@/features/admin/management/students/membership-modals";
import {
  StudentProfileCreateModal,
  StudentProfileEditModal,
  formatGender,
} from "@/features/admin/management/students/profile-modals";
import { DeleteConfirmationModal } from "@/components/modals/delete-confirmation-modal";
import { ExportImportActions } from "@/components/ui/export-import-actions";
import { RadixSelectField } from "@/components/ui/radix-select";
import { exportStudentRosterExcel } from "@/lib/reports/student-roster-excel";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import {
  createAdminAttendanceRule,
  createAdminStudent,
  createAdminStudentClassMembership,
  deleteAdminAttendanceRule,
  deleteAdminStudent,
  deleteAdminStudentClassMembership,
  updateAdminAttendanceRule,
  updateAdminStudent,
  updateAdminStudentClassMembership,
} from "@/services/admin.service";
import type {
  AdminAttendanceRule,
  AdminAttendanceRulePayload,
  AdminClass,
  AdminSchoolYear,
  AdminStudent,
  AdminStudentClassMembership,
  AdminStudentClassMembershipPayload,
  AdminStudentPayload,
} from "@/types/admin";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheck,
  BookOpen,
  CalendarClock,
  FilePenLine,
  GraduationCap,
  LayoutPanelTop,
  ShieldCheck,
  TimerReset,
  UsersRound,
} from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";
import { toast } from "sonner";

const ImportExcelModal = dynamic(
  () =>
    import("@/components/modals/import-excel-modal").then(
      (module) => module.ImportExcelModal,
    ),
  { ssr: false },
);

type StudentSectionProps = {
  students: AdminStudent[];
  memberships: AdminStudentClassMembership[];
  attendanceRules: AdminAttendanceRule[];
  classes: AdminClass[];
  schoolYears: AdminSchoolYear[];
  isLoading?: boolean;
  errorMessage?: string;
};

type StudentTab = "profiles" | "memberships" | "rules";

type StudentDeleteTarget =
  | { type: "profile"; item: AdminStudent }
  | { type: "membership"; item: AdminStudentClassMembership }
  | { type: "rule"; item: AdminAttendanceRule };

export function StudentSection({
  students,
  memberships,
  attendanceRules,
  classes,
  schoolYears,
  isLoading = false,
  errorMessage,
}: StudentSectionProps) {
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [unitFilter, setUnitFilter] = useState("all");
  const [gradeFilter, setGradeFilter] = useState("all");
  const [majorFilter, setMajorFilter] = useState("all");
  const [classFilter, setClassFilter] = useState("all");
  const [activeTab, setActiveTab] = useState<StudentTab>("profiles");
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [isExportingStudents, setIsExportingStudents] = useState(false);
  const [membershipModalOpen, setMembershipModalOpen] = useState(false);
  const [ruleModalOpen, setRuleModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<AdminStudent | null>(
    null,
  );
  const [editingMembership, setEditingMembership] =
    useState<AdminStudentClassMembership | null>(null);
  const [editingRule, setEditingRule] = useState<AdminAttendanceRule | null>(
    null,
  );
  const [deleteTarget, setDeleteTarget] = useState<StudentDeleteTarget | null>(
    null,
  );

  const normalizedQuery = deferredQuery.trim().toLowerCase();

  const unitFilterOptions = useMemo(() => {
    const units = new Map<string, string>();
    classes.forEach((item) =>
      units.set(item.school_unit_id, item.school_unit_code),
    );
    students.forEach((item) =>
      units.set(item.school_unit_id, item.school_unit_code),
    );

    return [
      { value: "all", label: "Semua jenjang" },
      ...Array.from(units, ([value, label]) => ({ value, label })).sort(
        (left, right) => left.label.localeCompare(right.label, "id"),
      ),
    ];
  }, [classes, students]);

  const majorFilterOptions = useMemo(() => {
    const majors = new Map<string, string>();
    classes
      .filter(
        (item) =>
          (unitFilter === "all" || item.school_unit_id === unitFilter) &&
          (gradeFilter === "all" || item.grade === gradeFilter),
      )
      .forEach((item) =>
        majors.set(item.major_id, `${item.major_code} - ${item.major_name}`),
      );

    return [
      { value: "all", label: "Semua program / jurusan" },
      ...Array.from(majors, ([value, label]) => ({ value, label })).sort(
        (left, right) => left.label.localeCompare(right.label, "id"),
      ),
    ];
  }, [classes, gradeFilter, unitFilter]);

  const gradeFilterOptions = useMemo(() => {
    const grades = new Set(
      classes
        .filter(
          (item) => unitFilter === "all" || item.school_unit_id === unitFilter,
        )
        .map((item) => item.grade)
        .filter(Boolean),
    );

    return [
      { value: "all", label: "Semua tingkat" },
      ...Array.from(grades)
        .sort((left, right) =>
          left.localeCompare(right, "id", { numeric: true }),
        )
        .map((grade) => ({ value: grade, label: `Kelas ${grade}` })),
    ];
  }, [classes, unitFilter]);

  const classFilterOptions = useMemo(() => {
    if (majorFilter === "all") return [];

    const classMap = new Map<string, string>();
    classes
      .filter(
        (item) =>
          (unitFilter === "all" || item.school_unit_id === unitFilter) &&
          (gradeFilter === "all" || item.grade === gradeFilter) &&
          item.major_id === majorFilter,
      )
      .forEach((item) => classMap.set(item.id, item.display_name || item.name));

    return [
      { value: "all", label: "Semua kelas" },
      ...Array.from(classMap, ([value, label]) => ({ value, label })).sort(
        (left, right) => left.label.localeCompare(right.label, "id"),
      ),
    ];
  }, [classes, gradeFilter, majorFilter, unitFilter]);

  const hasAcademicFilter =
    unitFilter !== "all" ||
    gradeFilter !== "all" ||
    majorFilter !== "all" ||
    classFilter !== "all";
  const matchingClassIDs = useMemo(
    () =>
      new Set(
        classes
          .filter(
            (item) =>
              (unitFilter === "all" || item.school_unit_id === unitFilter) &&
              (gradeFilter === "all" || item.grade === gradeFilter) &&
              (majorFilter === "all" || item.major_id === majorFilter) &&
              (classFilter === "all" || item.id === classFilter),
          )
          .map((item) => item.id),
      ),
    [classes, classFilter, gradeFilter, majorFilter, unitFilter],
  );

  const createStudentMutation = useMutation({
    mutationFn: createAdminStudent,
    onSuccess: () => {
      toast.success("Profil siswa berhasil ditambahkan.");
      void queryClient.invalidateQueries({ queryKey: ["admin-students"] });
      void queryClient.invalidateQueries({
        queryKey: ["admin-student-class-memberships"],
      });
      setProfileModalOpen(false);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const createMembershipMutation = useMutation({
    mutationFn: createAdminStudentClassMembership,
    onSuccess: () => {
      toast.success("Penempatan kelas siswa berhasil dibuat.");
      void queryClient.invalidateQueries({
        queryKey: ["admin-student-class-memberships"],
      });
      setMembershipModalOpen(false);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const createRuleMutation = useMutation({
    mutationFn: createAdminAttendanceRule,
    onSuccess: (rule) => {
      toast.success(
        rule.is_active
          ? "Aturan absensi berhasil ditambahkan."
          : "Aturan absensi disimpan sebagai Nonaktif karena tahun ajaran ini sudah memiliki rule aktif.",
      );
      void queryClient.invalidateQueries({
        queryKey: ["admin-attendance-rules"],
      });
      setRuleModalOpen(false);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const updateStudentMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: AdminStudentPayload;
    }) => updateAdminStudent(id, payload),
    onSuccess: () => {
      toast.success("Profil siswa berhasil diperbarui.");
      void queryClient.invalidateQueries({ queryKey: ["admin-students"] });
      void queryClient.invalidateQueries({
        queryKey: ["admin-student-class-memberships"],
      });
      setEditingStudent(null);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const deleteStudentMutation = useMutation({
    mutationFn: deleteAdminStudent,
    onSuccess: () => {
      toast.success("Data siswa berhasil dihapus.");
      setDeleteTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["admin-students"] });
      void queryClient.invalidateQueries({
        queryKey: ["admin-student-class-memberships"],
      });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const updateMembershipMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: AdminStudentClassMembershipPayload;
    }) => updateAdminStudentClassMembership(id, payload),
    onSuccess: () => {
      toast.success("Penempatan kelas siswa berhasil diperbarui.");
      void queryClient.invalidateQueries({
        queryKey: ["admin-student-class-memberships"],
      });
      setEditingMembership(null);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const deleteMembershipMutation = useMutation({
    mutationFn: deleteAdminStudentClassMembership,
    onSuccess: () => {
      toast.success("Penempatan kelas siswa berhasil dihapus.");
      setDeleteTarget(null);
      void queryClient.invalidateQueries({
        queryKey: ["admin-student-class-memberships"],
      });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const updateRuleMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: AdminAttendanceRulePayload;
    }) => updateAdminAttendanceRule(id, payload),
    onSuccess: () => {
      toast.success("Aturan absensi berhasil diperbarui.");
      void queryClient.invalidateQueries({
        queryKey: ["admin-attendance-rules"],
      });
      setEditingRule(null);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const deleteRuleMutation = useMutation({
    mutationFn: deleteAdminAttendanceRule,
    onSuccess: () => {
      toast.success("Aturan absensi berhasil dihapus.");
      setDeleteTarget(null);
      void queryClient.invalidateQueries({
        queryKey: ["admin-attendance-rules"],
      });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const filteredStudents = useMemo(
    () =>
      students.filter((student) => {
        const requiresMembershipFilter =
          gradeFilter !== "all" ||
          majorFilter !== "all" ||
          classFilter !== "all";
        const matchesAcademic =
          !hasAcademicFilter ||
          ((unitFilter === "all" || student.school_unit_id === unitFilter) &&
            (!requiresMembershipFilter ||
              memberships.some(
                (membership) =>
                  membership.student_id === student.id &&
                  membership.is_active &&
                  matchingClassIDs.has(membership.class_id),
              )));
        const matchesQuery =
          normalizedQuery.length === 0 ||
          student.name.toLowerCase().includes(normalizedQuery) ||
          student.nis.toLowerCase().includes(normalizedQuery) ||
          (student.nisn ?? "").toLowerCase().includes(normalizedQuery);
        return matchesAcademic && matchesQuery;
      }),
    [
      classFilter,
      gradeFilter,
      hasAcademicFilter,
      majorFilter,
      matchingClassIDs,
      memberships,
      normalizedQuery,
      students,
      unitFilter,
    ],
  );

  const filteredMemberships = useMemo(
    () =>
      memberships.filter((membership) => {
        const matchesAcademic =
          !hasAcademicFilter || matchingClassIDs.has(membership.class_id);
        const matchesQuery =
          normalizedQuery.length === 0 ||
          membership.student_name.toLowerCase().includes(normalizedQuery) ||
          membership.nis.toLowerCase().includes(normalizedQuery) ||
          membership.class_name.toLowerCase().includes(normalizedQuery) ||
          membership.school_year_name.toLowerCase().includes(normalizedQuery) ||
          membership.status.toLowerCase().includes(normalizedQuery);
        return matchesAcademic && matchesQuery;
      }),
    [hasAcademicFilter, matchingClassIDs, memberships, normalizedQuery],
  );

  const filteredRules = useMemo(
    () =>
      attendanceRules.filter((rule) => {
        const matchesQuery =
          normalizedQuery.length === 0 ||
          rule.school_year.toLowerCase().includes(normalizedQuery) ||
          rule.check_in_start.toLowerCase().includes(normalizedQuery) ||
          rule.on_time_until.toLowerCase().includes(normalizedQuery) ||
          rule.late_until.toLowerCase().includes(normalizedQuery);
        return matchesQuery;
      }),
    [attendanceRules, normalizedQuery],
  );

  const { pageItems: pageStudents, pagination: studentsPagination } =
    usePagination(filteredStudents);
  const { pageItems: pageMemberships, pagination: membershipsPagination } =
    usePagination(filteredMemberships);
  const { pageItems: pageRules, pagination: rulesPagination } =
    usePagination(filteredRules);

  const studentMetrics = useMemo(() => {
    let activeStudentCount = 0;
    let studentsWithNisn = 0;
    const membershipClassIds = new Set<string>();
    const membershipSchoolYearIds = new Set<string>();
    const placedStudentIds = new Set<string>();
    const ruleSchoolYearIds = new Set<string>();
    const ruleWindows = new Set<string>();
    let activeMembershipCount = 0;
    let activeRuleCount = 0;

    for (const student of students) {
      if (student.is_active) activeStudentCount += 1;
      if (student.nisn?.trim()) studentsWithNisn += 1;
    }
    for (const membership of memberships) {
      if (membership.is_active) {
        activeMembershipCount += 1;
        placedStudentIds.add(membership.student_id);
      }
      membershipClassIds.add(membership.class_id);
      membershipSchoolYearIds.add(membership.school_year_id);
    }
    for (const rule of attendanceRules) {
      if (rule.is_active) activeRuleCount += 1;
      ruleSchoolYearIds.add(rule.school_year_id);
      ruleWindows.add(
        `${rule.check_in_start}|${rule.on_time_until}|${rule.late_until}`,
      );
    }

    return {
      activeStudentCount,
      studentsWithNisn,
      activeMembershipCount,
      membershipClassCount: membershipClassIds.size,
      membershipSchoolYearCount: membershipSchoolYearIds.size,
      placedStudentCount: placedStudentIds.size,
      activeRuleCount,
      ruleSchoolYearCount: ruleSchoolYearIds.size,
      ruleWindowCount: ruleWindows.size,
    };
  }, [attendanceRules, memberships, students]);

  const kpiCards = useMemo(() => {
    if (activeTab === "memberships") {
      return [
        {
          label: "Total Penempatan",
          value: memberships.length,
          icon: GraduationCap,
          accentClass: "from-emerald-500 via-teal-500 to-cyan-500",
        },
        {
          label: "Penempatan Aktif",
          value: studentMetrics.activeMembershipCount,
          icon: BadgeCheck,
          accentClass: "from-teal-500 via-emerald-500 to-green-500",
        },
        {
          label: "Kelas Terisi",
          value: studentMetrics.membershipClassCount,
          icon: BookOpen,
          accentClass: "from-sky-500 via-cyan-500 to-emerald-500",
        },
        {
          label: "Tahun Ajaran",
          value: studentMetrics.membershipSchoolYearCount,
          icon: CalendarClock,
          accentClass: "from-amber-400 via-orange-400 to-emerald-500",
        },
      ];
    }

    if (activeTab === "rules") {
      return [
        {
          label: "Total Rule",
          value: attendanceRules.length,
          icon: TimerReset,
          accentClass: "from-emerald-500 via-teal-500 to-cyan-500",
        },
        {
          label: "Rule Aktif",
          value: studentMetrics.activeRuleCount,
          icon: ShieldCheck,
          accentClass: "from-teal-500 via-emerald-500 to-green-500",
        },
        {
          label: "Tahun Ajaran",
          value: studentMetrics.ruleSchoolYearCount,
          icon: CalendarClock,
          accentClass: "from-sky-500 via-cyan-500 to-emerald-500",
        },
        {
          label: "Window Unik",
          value: studentMetrics.ruleWindowCount,
          icon: BadgeCheck,
          accentClass: "from-amber-400 via-orange-400 to-emerald-500",
        },
      ];
    }

    return [
      {
        label: "Total Siswa",
        value: students.length,
        icon: UsersRound,
        accentClass: "from-emerald-500 via-teal-500 to-cyan-500",
      },
      {
        label: "Siswa Aktif",
        value: studentMetrics.activeStudentCount,
        icon: BadgeCheck,
        accentClass: "from-teal-500 via-emerald-500 to-green-500",
      },
      {
        label: "Punya NISN",
        value: studentMetrics.studentsWithNisn,
        icon: FilePenLine,
        accentClass: "from-sky-500 via-cyan-500 to-emerald-500",
      },
      {
        label: "Sudah Ditempatkan",
        value: studentMetrics.placedStudentCount,
        icon: GraduationCap,
        accentClass: "from-amber-400 via-orange-400 to-emerald-500",
      },
    ];
  }, [
    activeTab,
    attendanceRules.length,
    memberships.length,
    studentMetrics,
    students.length,
  ]);

  const addActionConfig = {
    profiles: {
      label: "Siswa",
      onClick: () => setProfileModalOpen(true),
    },
    memberships: {
      label: "Penempatan Kelas",
      onClick: () => setMembershipModalOpen(true),
    },
    rules: {
      label: "Aturan Absensi",
      onClick: () => setRuleModalOpen(true),
    },
  } satisfies Record<StudentTab, { label: string; onClick: () => void }>;

  const activeAction = addActionConfig[activeTab];

  const handleExportStudents = async () => {
    setIsExportingStudents(true);
    try {
      const exportedMajorCount = await exportStudentRosterExcel({
        students,
        memberships,
        classes,
        allowedClassIds: hasAcademicFilter ? matchingClassIDs : undefined,
      });
      toast.success(
        `Data siswa berhasil diekspor dalam ${exportedMajorCount} tab jurusan.`,
      );
    } catch {
      toast.error("Gagal membuat Excel data siswa. Silakan coba lagi.");
    } finally {
      setIsExportingStudents(false);
    }
  };

  return (
    <>
      <section className="relative overflow-hidden rounded-[30px] border border-white/75 bg-[linear-gradient(180deg,rgba(255,255,255,0.96)_0%,rgba(250,253,252,0.94)_52%,rgba(245,252,249,0.96)_100%)] p-4 dark:border-slate-700 dark:bg-slate-950 sm:p-5 lg:p-6">
        <Tabs
          value={activeTab}
          onValueChange={(value) => setActiveTab(value as StudentTab)}
        >
          <div className="relative flex flex-col gap-5 border-b border-slate-200/80 pb-8 dark:border-slate-700 sm:gap-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="space-y-4">
                <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200/70 bg-white/82 px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-emerald-800 shadow-[0_10px_24px_rgba(16,185,129,0.08)]">
                  <LayoutPanelTop className="size-3.5" />
                  Halaman Siswa
                </div>

                <div className="space-y-2">
                  <h2 className="text-[clamp(1.65rem,8vw,2rem)] font-semibold leading-tight tracking-[-0.04em] text-slate-950 dark:text-slate-100 sm:text-[2.35rem]">
                    Manajemen Siswa
                  </h2>
                  <p className="max-w-2xl text-[15px] leading-7 text-slate-600 sm:text-base">
                    Kelola profil siswa, penempatan kelas per tahun ajaran, dan
                    aturan absensi harian dari API admin dengan struktur yang
                    konsisten.
                  </p>
                </div>
              </div>

              <ExportImportActions
                exportAction={
                  activeTab === "profiles"
                    ? {
                        onClick: () => void handleExportStudents(),
                        label: "Export Siswa",
                        pending: isExportingStudents,
                        pendingLabel: "Membuat Excel...",
                        disabled:
                          classes.filter((item) => item.is_active).length === 0,
                      }
                    : undefined
                }
                importAction={
                  activeTab === "profiles" || activeTab === "memberships"
                    ? { onClick: () => setImportModalOpen(true) }
                    : undefined
                }
              />
            </div>

            <div className="grid grid-cols-2 items-start gap-3 xl:grid-cols-4">
              {kpiCards.map((card) => (
                <StatCard
                  key={card.label}
                  label={card.label}
                  value={card.value}
                  icon={card.icon}
                  accentClass={card.accentClass}
                />
              ))}
            </div>

            <SectionTabSwitch
              tabs={[
                { value: "profiles", label: "Profil Siswa", icon: UsersRound },
                {
                  value: "memberships",
                  label: "Penempatan Kelas",
                  icon: GraduationCap,
                },
                { value: "rules", label: "Aturan Absensi", icon: TimerReset },
              ]}
            />
          </div>

          {errorMessage ? (
            <div className="mt-5">
              <EmptyState
                icon={UsersRound}
                title="Data student belum bisa dimuat"
                description={errorMessage}
                compact
              />
            </div>
          ) : null}

          <div className="mt-3">
            <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-end">
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
                <SearchFilterBar
                  value={query}
                  onChange={setQuery}
                  placeholder="Cari siswa, kelas, atau NIS"
                />

                <div className="mobile-filter-grid sm:contents">
                <div className="w-full sm:w-[210px]">
                  <RadixSelectField
                    value={unitFilter}
                    onValueChange={(value) => {
                      setUnitFilter(value);
                      setGradeFilter("all");
                      setMajorFilter("all");
                      setClassFilter("all");
                    }}
                    placeholder="Pilih jenjang"
                    options={unitFilterOptions}
                    triggerClassName="h-14 rounded-[22px] pl-4"
                  />
                </div>

                <div className="w-full sm:w-[210px]">
                  <RadixSelectField
                    value={gradeFilter}
                    onValueChange={(value) => {
                      setGradeFilter(value);
                      setMajorFilter("all");
                      setClassFilter("all");
                    }}
                    placeholder="Pilih tingkat"
                    options={gradeFilterOptions}
                    triggerClassName="h-14 rounded-[22px] pl-4"
                  />
                </div>

                <div className="w-full sm:w-[250px]">
                  <RadixSelectField
                    value={majorFilter}
                    onValueChange={(value) => {
                      setMajorFilter(value);
                      setClassFilter("all");
                    }}
                    placeholder="Pilih program / jurusan"
                    options={majorFilterOptions}
                    triggerClassName="h-14 rounded-[22px] pl-4"
                  />
                </div>

                {majorFilter !== "all" ? (
                  <div className="w-full sm:w-[210px]">
                    <RadixSelectField
                      value={classFilter}
                      onValueChange={setClassFilter}
                      placeholder="Pilih kelas"
                      options={classFilterOptions}
                      triggerClassName="h-14 rounded-[22px] pl-4"
                    />
                  </div>
                ) : null}
                </div>

                <AddButton
                  label={activeAction.label}
                  onClick={activeAction.onClick}
                />
              </div>
            </div>
          </div>

          <TabsContent value="profiles" className="mt-4">
            <DataTableCard
              isLoading={isLoading}
              columnCount={8}
              isEmpty={filteredStudents.length === 0}
              emptyTitle="Belum ada siswa"
              emptyDescription="Tambahkan siswa baru agar data muncul pada daftar ini."
              icon={UsersRound}
              pagination={studentsPagination}
              mobileView={
                <MobileDataList>
                  {pageStudents.map((student) => {
                    const activeMembership = memberships.find(
                      (membership) =>
                        membership.student_id === student.id &&
                        membership.is_active,
                    );
                    return (
                      <MobileDataCard key={student.id}>
                        <MobileDataHeader
                          leading={
                            <span className="flex size-10 items-center justify-center rounded-[16px] bg-[linear-gradient(180deg,#effcf6_0%,#dcfce7_100%)] text-xs font-semibold text-emerald-700">
                              {getInitials(student.name)}
                            </span>
                          }
                          title={formatPersonName(student.name)}
                          badge={<StatusBadge isActive={student.is_active} />}
                        />
                        <div className="mt-4 space-y-3">
                          <MobileDataField label="NIS" value={student.nis} />
                          <MobileDataField label="Jenjang" value={student.school_unit_code} />
                          <MobileDataField
                            label="NISN"
                            value={student.nisn || "-"}
                          />
                          <MobileDataField
                            label="Kelas Aktif"
                            value={
                              activeMembership?.class_name ||
                              "Belum ditempatkan"
                            }
                          />
                          <MobileDataField
                            label="Gender"
                            value={formatGender(student.gender)}
                          />
                          <MobileDataField
                            label="Password Terakhir Diubah"
                            value={formatPasswordChangedAt(
                              student.password_changed_at,
                            )}
                          />
                          <MobileDataField
                            label="Status Password"
                            value={formatPasswordStatus(
                              student.must_change_password,
                            )}
                          />
                          <MobileDataField
                            label="Diubah Oleh"
                            value={formatPasswordActor(
                              student.password_changed_by,
                              student.password_change_source,
                            )}
                          />
                        </div>
                        <MobileDataFooter>
                          <ActionButtons
                            onEdit={() => setEditingStudent(student)}
                            onDelete={() =>
                              setDeleteTarget({
                                type: "profile",
                                item: student,
                              })
                            }
                            isDeletePending={deleteStudentMutation.isPending}
                          />
                        </MobileDataFooter>
                      </MobileDataCard>
                    );
                  })}
                </MobileDataList>
              }
            >
              <DataTable>
                <DataTableHeadRow
                  labels={[
                    "Siswa",
                    "NIS / NISN",
                    "Jenjang",
                    "Kelas Aktif",
                    "Gender",
                    "Password Diubah",
                    "Status",
                    "Aksi",
                  ]}
                />
                <DataTableBody>
                  {pageStudents.map((student) => (
                    <DataTableRow key={student.id}>
                      <DataTableCell>
                        <div className="flex items-center gap-3">
                          <span className="flex size-9 items-center justify-center rounded-full bg-[linear-gradient(180deg,#effcf6_0%,#dcfce7_100%)] text-xs font-semibold text-emerald-700">
                            {getInitials(student.name)}
                          </span>
                          <div>
                            <p className="font-medium text-slate-700">
                              {formatPersonName(student.name)}
                            </p>
                          </div>
                        </div>
                      </DataTableCell>
                      <DataTableCell>
                        <div className="space-y-1">
                          <p>{student.nis}</p>
                          <p className="text-xs text-slate-400">
                            NISN: {student.nisn || "-"}
                          </p>
                        </div>
                      </DataTableCell>
                      <DataTableCell>{student.school_unit_code}</DataTableCell>
                      <DataTableCell>
                        {memberships.find(
                          (membership) =>
                            membership.student_id === student.id &&
                            membership.is_active,
                        )?.class_name || "Belum ditempatkan"}
                      </DataTableCell>
                      <DataTableCell>
                        {formatGender(student.gender)}
                      </DataTableCell>
                      <DataTableCell>
                        <div className="space-y-1">
                          <p>
                            {formatPasswordChangedAt(
                              student.password_changed_at,
                            )}
                          </p>
                          <p className="text-xs text-slate-400 dark:text-slate-500">
                            {formatPasswordStatus(student.must_change_password)}
                          </p>
                          <p className="text-xs text-slate-400 dark:text-slate-500">
                            {formatPasswordActor(
                              student.password_changed_by,
                              student.password_change_source,
                            )}
                          </p>
                        </div>
                      </DataTableCell>
                      <DataTableCell>
                        <StatusBadge isActive={student.is_active} />
                      </DataTableCell>
                      <DataTableCell>
                        <ActionButtons
                          onEdit={() => setEditingStudent(student)}
                          onDelete={() =>
                            setDeleteTarget({ type: "profile", item: student })
                          }
                          isDeletePending={deleteStudentMutation.isPending}
                        />
                      </DataTableCell>
                    </DataTableRow>
                  ))}
                </DataTableBody>
              </DataTable>
            </DataTableCard>
          </TabsContent>

          <TabsContent value="memberships" className="mt-4">
            <DataTableCard
              isLoading={isLoading}
              columnCount={6}
              isEmpty={filteredMemberships.length === 0}
              emptyTitle="Belum ada penempatan kelas"
              emptyDescription="Riwayat kelas siswa per tahun ajaran akan tampil di sini."
              icon={GraduationCap}
              pagination={membershipsPagination}
              mobileView={
                <MobileDataList>
                  {pageMemberships.map((membership) => (
                    <MobileDataCard key={membership.id}>
                      <MobileDataHeader
                        leading={
                          <span className="flex size-10 items-center justify-center rounded-[16px] bg-emerald-50 text-xs font-semibold text-emerald-700">
                            {getInitials(membership.student_name)}
                          </span>
                        }
                        title={membership.student_name}
                        subtitle={membership.nis}
                        badge={
                          <MembershipStatusBadge status={membership.status} />
                        }
                      />
                      <div className="mt-4 space-y-3">
                        <MobileDataField
                          label="Kelas"
                          value={membership.class_name}
                        />
                        <MobileDataField
                          label="Tahun Ajaran"
                          value={membership.school_year_name}
                        />
                        <MobileDataField
                          label="Masuk"
                          value={formatDateTime(membership.joined_at)}
                        />
                        <MobileDataField
                          label="Keluar"
                          value={formatDateTime(membership.left_at)}
                        />
                      </div>
                      <MobileDataFooter>
                        <ActionButtons
                          onEdit={() => setEditingMembership(membership)}
                          onDelete={() =>
                            setDeleteTarget({
                              type: "membership",
                              item: membership,
                            })
                          }
                          isDeletePending={deleteMembershipMutation.isPending}
                        />
                      </MobileDataFooter>
                    </MobileDataCard>
                  ))}
                </MobileDataList>
              }
            >
              <DataTable>
                <DataTableHeadRow
                  labels={[
                    "Siswa",
                    "Kelas",
                    "Tahun Ajaran",
                    "Status",
                    "Waktu",
                    "Aksi",
                  ]}
                />
                <DataTableBody>
                  {pageMemberships.map((membership) => (
                    <DataTableRow key={membership.id}>
                      <DataTableCell>
                        <div className="space-y-1">
                          <p className="font-medium text-slate-700">
                            {membership.student_name}
                          </p>
                          <p className="text-xs text-slate-400">
                            {membership.nis}
                          </p>
                        </div>
                      </DataTableCell>
                      <DataTableCell>{membership.class_name}</DataTableCell>
                      <DataTableCell>
                        {membership.school_year_name}
                      </DataTableCell>
                      <DataTableCell>
                        <MembershipStatusBadge status={membership.status} />
                      </DataTableCell>
                      <DataTableCell>
                        <div className="space-y-1 text-xs text-slate-500">
                          <p>Masuk: {formatDateTime(membership.joined_at)}</p>
                          <p>Keluar: {formatDateTime(membership.left_at)}</p>
                        </div>
                      </DataTableCell>
                      <DataTableCell>
                        <ActionButtons
                          onEdit={() => setEditingMembership(membership)}
                          onDelete={() =>
                            setDeleteTarget({
                              type: "membership",
                              item: membership,
                            })
                          }
                          isDeletePending={deleteMembershipMutation.isPending}
                        />
                      </DataTableCell>
                    </DataTableRow>
                  ))}
                </DataTableBody>
              </DataTable>
            </DataTableCard>
          </TabsContent>

          <TabsContent value="rules" className="mt-4">
            <DataTableCard
              isLoading={isLoading}
              columnCount={6}
              isEmpty={filteredRules.length === 0}
              emptyTitle="Belum ada aturan absensi"
              emptyDescription="Aturan waktu hadir dan cutoff absensi akan muncul di tabel ini."
              icon={TimerReset}
              pagination={rulesPagination}
              mobileView={
                <MobileDataList>
                  {pageRules.map((rule) => (
                    <MobileDataCard key={rule.id}>
                      <MobileDataHeader
                        leading={
                          <span className="flex size-10 items-center justify-center rounded-[16px] bg-emerald-50 text-emerald-700">
                            <TimerReset className="size-4" />
                          </span>
                        }
                        title={rule.school_year}
                        subtitle="Periode absensi harian"
                        badge={<StatusBadge isActive={rule.is_active} />}
                      />
                      <div className="mt-4 grid grid-cols-3 gap-2">
                        <div className="rounded-[16px] border border-emerald-100 bg-white/80 px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                            Mulai
                          </p>
                          <p className="mt-1 text-sm font-semibold text-slate-900">
                            {rule.check_in_start}
                          </p>
                        </div>
                        <div className="rounded-[16px] border border-emerald-100 bg-white/80 px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                            Tepat
                          </p>
                          <p className="mt-1 text-sm font-semibold text-emerald-700">
                            {rule.on_time_until}
                          </p>
                        </div>
                        <div className="rounded-[16px] border border-emerald-100 bg-white/80 px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                            Cutoff
                          </p>
                          <p className="mt-1 text-sm font-semibold text-amber-700">
                            {rule.late_until}
                          </p>
                        </div>
                      </div>
                      <MobileDataFooter>
                        <ActionButtons
                          onEdit={() => setEditingRule(rule)}
                          onDelete={() =>
                            setDeleteTarget({ type: "rule", item: rule })
                          }
                          isDeletePending={deleteRuleMutation.isPending}
                        />
                      </MobileDataFooter>
                    </MobileDataCard>
                  ))}
                </MobileDataList>
              }
            >
              <DataTable>
                <DataTableHeadRow
                  labels={[
                    "Tahun Ajaran",
                    "Mulai Absen",
                    "Tepat Waktu",
                    "Batas Akhir Absen",
                    "Status",
                    "Aksi",
                  ]}
                />
                <DataTableBody>
                  {pageRules.map((rule) => (
                    <DataTableRow key={rule.id}>
                      <DataTableCell>{rule.school_year}</DataTableCell>
                      <DataTableCell>{rule.check_in_start}</DataTableCell>
                      <DataTableCell>{rule.on_time_until}</DataTableCell>
                      <DataTableCell>{rule.late_until}</DataTableCell>
                      <DataTableCell>
                        <StatusBadge isActive={rule.is_active} />
                      </DataTableCell>
                      <DataTableCell>
                        <ActionButtons
                          onEdit={() => setEditingRule(rule)}
                          onDelete={() =>
                            setDeleteTarget({ type: "rule", item: rule })
                          }
                          isDeletePending={deleteRuleMutation.isPending}
                        />
                      </DataTableCell>
                    </DataTableRow>
                  ))}
                </DataTableBody>
              </DataTable>
            </DataTableCard>
          </TabsContent>
        </Tabs>
      </section>

      {importModalOpen && (
        <ImportExcelModal
          open={importModalOpen}
          onOpenChange={setImportModalOpen}
          type="siswa"
          onSuccess={() => {
            void queryClient.invalidateQueries({
              queryKey: ["admin-students"],
            });
            void queryClient.invalidateQueries({
              queryKey: ["admin-student-class-memberships"],
            });
          }}
        />
      )}

      {profileModalOpen && (
        <StudentProfileCreateModal
          open={profileModalOpen}
          onOpenChange={setProfileModalOpen}
          isPending={createStudentMutation.isPending}
          classes={classes}
          onSubmit={(payload) => createStudentMutation.mutate(payload)}
        />
      )}
      {editingStudent && (
        <StudentProfileEditModal
          key={editingStudent.id}
          student={editingStudent}
          open
          onOpenChange={(open) => {
            if (!open) setEditingStudent(null);
          }}
          isPending={updateStudentMutation.isPending}
          classes={classes}
          currentClassId={
            memberships.find(
              (membership) =>
                membership.student_id === editingStudent.id &&
                membership.is_active,
            )?.class_id
          }
          onSubmit={(payload) =>
            updateStudentMutation.mutate({ id: editingStudent.id, payload })
          }
        />
      )}
      {membershipModalOpen && (
        <StudentMembershipCreateModal
          open={membershipModalOpen}
          onOpenChange={setMembershipModalOpen}
          students={students}
          memberships={memberships}
          classes={classes}
          schoolYears={schoolYears}
          isPending={createMembershipMutation.isPending}
          onSubmit={(payload) => createMembershipMutation.mutate(payload)}
        />
      )}
      {editingMembership && (
        <StudentMembershipEditModal
          key={editingMembership.id}
          membership={editingMembership}
          open
          onOpenChange={(open) => {
            if (!open) setEditingMembership(null);
          }}
          students={students}
          memberships={memberships}
          classes={classes}
          schoolYears={schoolYears}
          isPending={updateMembershipMutation.isPending}
          onSubmit={(payload) =>
            updateMembershipMutation.mutate({
              id: editingMembership.id,
              payload,
            })
          }
        />
      )}
      {ruleModalOpen && (
        <AttendanceRuleCreateModal
          open={ruleModalOpen}
          onOpenChange={setRuleModalOpen}
          schoolYears={schoolYears}
          isPending={createRuleMutation.isPending}
          onSubmit={(payload) => createRuleMutation.mutate(payload)}
        />
      )}
      {editingRule && (
        <AttendanceRuleEditModal
          key={editingRule.id}
          rule={editingRule}
          open
          onOpenChange={(open) => {
            if (!open) setEditingRule(null);
          }}
          schoolYears={schoolYears}
          isPending={updateRuleMutation.isPending}
          onSubmit={(payload) =>
            updateRuleMutation.mutate({ id: editingRule.id, payload })
          }
        />
      )}
      <DeleteConfirmationModal
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={getStudentDeleteTitle(deleteTarget)}
        description={getStudentDeleteDescription(deleteTarget)}
        isPending={
          deleteStudentMutation.isPending ||
          deleteMembershipMutation.isPending ||
          deleteRuleMutation.isPending
        }
        onConfirm={() => {
          if (!deleteTarget) return;
          if (deleteTarget.type === "profile") {
            deleteStudentMutation.mutate(deleteTarget.item.id);
            return;
          }
          if (deleteTarget.type === "membership") {
            deleteMembershipMutation.mutate(deleteTarget.item.id);
            return;
          }
          deleteRuleMutation.mutate(deleteTarget.item.id);
        }}
      />
    </>
  );
}

function getStudentDeleteTitle(target: StudentDeleteTarget | null) {
  if (target?.type === "profile") return "Hapus Siswa?";
  if (target?.type === "membership") return "Hapus Penempatan Kelas?";
  if (target?.type === "rule") return "Hapus Aturan Absensi?";
  return "Konfirmasi Penghapusan";
}

function formatPasswordChangedAt(value?: string) {
  if (!value) return "Belum tercatat";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function formatPasswordStatus(mustChangePassword?: boolean) {
  if (mustChangePassword === true) return "Menunggu ganti password";
  if (mustChangePassword === false) return "Password pribadi sudah diatur";
  return "Belum tersedia";
}

function formatPasswordActor(name?: string, source?: string) {
  const sourceLabel =
    source === "SELF"
      ? "Siswa sendiri"
      : source === "ADMIN" || source === "INITIAL"
        ? "Admin"
        : source === "SYSTEM"
          ? "Sistem"
          : "Belum tersedia";
  return name ? `${sourceLabel}: ${name}` : sourceLabel;
}

function getStudentDeleteDescription(target: StudentDeleteTarget | null) {
  if (!target) return "Data ini akan dihapus permanen.";
  if (target.type === "profile") {
    return `Profil siswa "${target.item.name}" akan dihapus permanen.`;
  }
  if (target.type === "membership") {
    return `Penempatan kelas "${target.item.student_name}" di ${target.item.class_name} akan dihapus permanen.`;
  }
  return `Aturan absensi tahun ajaran "${target.item.school_year}" akan dihapus permanen.`;
}
