import { AsyncButton } from "@/components/ui/async-button";
import {
  Avatar,
  AvatarBadge,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
} from "@/components/ui/avatar";
import { BackButton } from "@/components/ui/back-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { ComboboxField } from "@/components/ui/combobox-field";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { ExportImportActions } from "@/components/ui/export-import-actions";
import { FieldError } from "@/components/ui/field-error";
import {
  FormField,
  formTextareaFieldClassName,
} from "@/components/ui/form-field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { RadixSelectField } from "@/components/ui/radix-select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { AdminShell } from "@/features/admin/shell/shell";
import { SearchFilterBar } from "@/features/admin/management/shared/section-ui";
import {
  Bell,
  Check,
  CircleHelp,
  Download,
  Layers3,
  Search,
  Sparkles,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";

const componentNames = [
  "Avatar",
  "Badge",
  "BackButton",
  "Button",
  "AsyncButton",
  "ExportImportActions",
  "Input",
  "Textarea",
  "InputGroup",
  "Label",
  "FormField",
  "FieldError",
  "Checkbox",
  "RadixSelectField",
  "ComboboxField",
  "Calendar",
  "Card",
  "EmptyState",
  "Skeleton",
  "Dialog",
  "Sheet",
  "Popover",
  "Command",
  "Tabs",
];

const peopleOptions = [
  {
    value: "walas",
    label: "Wali kelas",
    description: "Kelola kelas perwalian",
  },
  { value: "guru", label: "Guru", description: "Akses pembelajaran" },
  { value: "admin", label: "Administrator", description: "Kelola sistem" },
];

const componentGroupCount = 6;

const componentSearchAliases: Record<string, string> = {
  Input: "form field teks",
  Textarea: "form teks panjang",
  InputGroup: "form prefix suffix pencarian",
  Label: "form label",
  FormField: "form field label hint",
  FieldError: "form validasi error",
  Checkbox: "form pilihan",
  RadixSelectField: "form dropdown pilihan",
  ComboboxField: "form dropdown pencarian",
  Calendar: "form tanggal date picker",
  EmptyState: "feedback status kosong",
  Skeleton: "feedback loading memuat",
  Dialog: "overlay modal",
  Sheet: "overlay panel samping drawer",
  Popover: "overlay pop up kontekstual",
  Command: "overlay pencarian perintah",
  Tabs: "navigasi tab",
};

export function AdminComponentSystemPage() {
  const [search, setSearch] = useState("");
  const normalizedSearch = search.trim().toLowerCase();
  const visible = (name: string) =>
    !normalizedSearch ||
    `${name} ${componentSearchAliases[name] ?? ""}`
      .toLowerCase()
      .includes(normalizedSearch);
  const hasVisible = (names: string[]) => names.some(visible);
  const visibleCount = componentNames.filter(visible).length;

  return (
    <AdminShell>
      {() => (
        <div className="space-y-5 pb-10">
          <header className="relative overflow-hidden rounded-[30px] border border-white/80 bg-[linear-gradient(135deg,rgba(255,255,255,0.97)_0%,rgba(240,250,245,0.94)_60%,rgba(232,244,250,0.94)_100%)] p-5 shadow-[0_20px_48px_rgba(15,23,42,0.05)] dark:border-slate-700 dark:bg-[linear-gradient(135deg,#172433_0%,#132435_60%,#182839_100%)] dark:shadow-none sm:p-7">
            <div className="pointer-events-none absolute -right-16 -top-24 size-64 rounded-full bg-emerald-300/20 blur-3xl dark:bg-emerald-400/10" />
            <div className="relative flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
              <div className="max-w-3xl">
                <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300/70 bg-emerald-50/90 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-emerald-800 dark:border-emerald-700/60 dark:bg-emerald-950/45 dark:text-emerald-200">
                  <Layers3 className="size-3.5" aria-hidden="true" /> UI
                  Foundation
                </div>
                <h2 className="mt-4 text-3xl font-semibold tracking-tight text-slate-950 dark:text-white sm:text-4xl">
                  Component System
                </h2>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-300 sm:text-base sm:leading-7">
                  Galeri visual untuk meninjau bentuk, varian, dan interaksi
                  komponen bersama yang dipakai di aplikasi.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <SummaryChip
                  value={String(componentNames.length)}
                  label="komponen bersama"
                  icon={Layers3}
                />
                <SummaryChip
                  value={String(componentGroupCount)}
                  label="kelompok"
                  icon={Sparkles}
                />
              </div>
            </div>
            <div className="relative mt-6 grid gap-3 border-t border-slate-200/80 pt-5 dark:border-slate-700 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <div className="space-y-2">
                <SearchFilterBar
                  value={search}
                  onChange={setSearch}
                  placeholder="Cari komponen, misalnya Button atau Dialog"
                />
                {search ? (
                  <p className="pl-1 text-xs text-muted-foreground">
                    {visibleCount} komponen ditemukan
                  </p>
                ) : null}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Gunakan tombol tema di header untuk membandingkan light dan dark
                mode.
              </p>
            </div>
          </header>

          <div className="space-y-8">
            {visible("Badge") || visible("Avatar") ? (
              <GallerySection
                id="foundations"
                number="01"
                title="Fondasi visual"
                description="Identitas komponen, warna semantik, dan elemen dasar yang membangun bahasa visual aplikasi."
              >
                {visible("Badge") ? (
                  <Specimen
                    name="Badge"
                    source="components/ui/badge.tsx"
                    description="Label ringkas untuk status, kategori, atau penanda konteks."
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge>Default</Badge>
                      <Badge variant="secondary">Sekunder</Badge>
                      <Badge variant="outline">Outline</Badge>
                      <Badge variant="destructive">Perhatian</Badge>
                      <Badge className="border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
                        Berhasil
                      </Badge>
                    </div>
                  </Specimen>
                ) : null}
                {visible("Avatar") ? (
                  <Specimen
                    name="Avatar"
                    source="components/ui/avatar.tsx"
                    description="Identitas pengguna dengan fallback dan indikator kehadiran."
                  >
                    <div className="flex flex-wrap items-center gap-6">
                      <Avatar size="sm">
                        <AvatarFallback>RP</AvatarFallback>
                        <AvatarBadge />
                      </Avatar>
                      <Avatar>
                        <AvatarFallback>AZ</AvatarFallback>
                        <AvatarBadge className="bg-emerald-500" />
                      </Avatar>
                      <Avatar size="lg">
                        <AvatarFallback>CN</AvatarFallback>
                        <AvatarBadge className="size-3 bg-amber-500" />
                      </Avatar>
                      <AvatarGroup>
                        <Avatar>
                          <AvatarFallback>RP</AvatarFallback>
                        </Avatar>
                        <Avatar>
                          <AvatarFallback>AZ</AvatarFallback>
                        </Avatar>
                        <Avatar>
                          <AvatarFallback>DS</AvatarFallback>
                        </Avatar>
                        <AvatarGroupCount>+4</AvatarGroupCount>
                      </AvatarGroup>
                    </div>
                  </Specimen>
                ) : null}
                {!normalizedSearch ? (
                  <Specimen
                    name="Token warna"
                    source="index.css · semantic theme tokens"
                    description="Warna berasal dari token semantik sehingga ikut menyesuaikan tema."
                  >
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                      <ColorToken
                        label="Background"
                        className="bg-background text-foreground"
                      />
                      <ColorToken
                        label="Card"
                        className="bg-card text-card-foreground"
                      />
                      <ColorToken
                        label="Primary"
                        className="bg-primary text-primary-foreground"
                      />
                      <ColorToken
                        label="Secondary"
                        className="bg-secondary text-secondary-foreground"
                      />
                      <ColorToken
                        label="Muted"
                        className="bg-muted text-muted-foreground"
                      />
                      <ColorToken
                        label="Destructive"
                        className="bg-destructive text-white"
                      />
                    </div>
                  </Specimen>
                ) : null}
              </GallerySection>
            ) : null}

            {visible("Button") ||
            visible("AsyncButton") ||
            visible("BackButton") ||
            visible("ExportImportActions") ? (
              <GallerySection
                id="actions"
                number="02"
                title="Aksi"
                description="Tombol utama, sekunder, outline, destructive, dan pola aksi yang sering dipakai."
              >
                {visible("Button") ? (
                  <Specimen
                    name="Button"
                    source="components/ui/button.tsx"
                    description="Varian warna dan ukuran menggunakan satu primitive yang sama."
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <Button variant="default">Primary</Button>
                      <Button variant="success">
                        <Check /> Sukses
                      </Button>
                      <Button variant="secondary">Secondary</Button>
                      <Button variant="outline">Outline</Button>
                      <Button variant="ghost">Ghost</Button>
                      <Button variant="destructive">Destructive</Button>
                      <Button variant="link">Link</Button>
                    </div>
                    <div className="my-4 h-px bg-border" />
                    <div className="flex flex-wrap items-center gap-2">
                      <Button size="xs">Extra small</Button>
                      <Button size="sm">Small</Button>
                      <Button size="default">Default</Button>
                      <Button size="lg">Large</Button>
                      <Button size="pill">Pill</Button>
                      <Button size="icon" aria-label="Notifikasi">
                        <Bell />
                      </Button>
                      <Button disabled>Disabled</Button>
                    </div>
                  </Specimen>
                ) : null}
                {visible("AsyncButton") ? <AsyncButtonShowcase /> : null}
                {visible("BackButton") ? (
                  <Specimen
                    name="BackButton"
                    source="components/ui/back-button.tsx"
                    description="Navigasi kembali dengan ukuran yang nyaman disentuh."
                  >
                    <BackButton
                      href="#"
                      fixed={false}
                      onClick={(event) => event.preventDefault()}
                      label="Kembali ke daftar"
                    />
                  </Specimen>
                ) : null}
                {visible("ExportImportActions") ? (
                  <Specimen
                    name="ExportImportActions"
                    source="components/ui/export-import-actions.tsx"
                    description="Aksi ekspor dan impor dengan state proses yang dapat dikontrol."
                  >
                    <ExportImportActions
                      exportAction={{
                        label: "Ekspor contoh",
                        onClick: () =>
                          toast.info("Demo saja · tidak mengunduh data."),
                      }}
                      importAction={{
                        label: "Impor contoh",
                        onClick: () =>
                          toast.info("Demo saja · tidak mengunggah data."),
                      }}
                    />
                  </Specimen>
                ) : null}
              </GallerySection>
            ) : null}

            {hasVisible([
              "Input",
              "Textarea",
              "InputGroup",
              "Label",
              "FormField",
              "FieldError",
              "Checkbox",
              "RadixSelectField",
              "ComboboxField",
              "Calendar",
            ]) ? (
              <GallerySection
                id="forms"
                number="03"
                title="Form & input"
                description="Input teks, pilihan, dan validasi. Semua contoh aman dan hanya mengubah state lokal."
              >
                {visible("Input") || visible("Label") ? (
                  <Specimen
                    name="Input · Label"
                    source="components/ui/input.tsx · label.tsx"
                    description="Input dasar dengan label, placeholder, dan state disabled."
                  >
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="grid gap-2">
                        <Label htmlFor="demo-input-name">Nama komponen</Label>
                        <Input
                          id="demo-input-name"
                          placeholder="Contoh: Tombol simpan"
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="demo-input-disabled">Disabled</Label>
                        <Input
                          id="demo-input-disabled"
                          value="Tidak dapat diubah"
                          disabled
                          readOnly
                        />
                      </div>
                    </div>
                  </Specimen>
                ) : null}
                {visible("Textarea") ? (
                  <Specimen
                    name="Textarea"
                    source="components/ui/textarea.tsx"
                    description="Teks panjang dengan fokus dan hover sesuai tema."
                  >
                    <Textarea
                      rows={6}
                      placeholder="Tulis isi pengumuman yang ingin disampaikan…"
                      className={formTextareaFieldClassName}
                    />
                  </Specimen>
                ) : null}
                {visible("InputGroup") ? (
                  <Specimen
                    name="InputGroup"
                    source="components/ui/input-group.tsx"
                    description="Kontrol gabungan untuk ikon, prefix, suffix, atau aksi cepat."
                  >
                    <div className="grid gap-3 sm:grid-cols-2">
                      <InputGroup className="h-12 rounded-2xl">
                        <InputGroupAddon>
                          <Search className="size-4" />
                        </InputGroupAddon>
                        <InputGroupInput
                          placeholder="Cari data"
                          aria-label="Cari data"
                        />
                      </InputGroup>
                      <InputGroup className="h-12 rounded-2xl">
                        <InputGroupInput
                          placeholder="Alamat email"
                          aria-label="Alamat email"
                        />
                        <InputGroupAddon align="inline-end">
                          <InputGroupText>@sekolah.id</InputGroupText>
                        </InputGroupAddon>
                      </InputGroup>
                    </div>
                  </Specimen>
                ) : null}
                {visible("FormField") ? <FormFieldShowcase /> : null}
                {visible("FieldError") ? (
                  <Specimen
                    name="FieldError"
                    source="components/ui/field-error.tsx"
                    description="Pesan validasi yang ditampilkan dekat dengan field terkait."
                  >
                    <div className="max-w-lg">
                      <Label htmlFor="demo-error-field">Kode kelas</Label>
                      <Input
                        id="demo-error-field"
                        aria-invalid="true"
                        placeholder="Contoh: XI PPLG 1"
                      />
                      <FieldError message="Kode kelas belum dipilih." />
                    </div>
                  </Specimen>
                ) : null}
                {visible("Checkbox") ? (
                  <Specimen
                    name="Checkbox"
                    source="components/ui/checkbox.tsx"
                    description="Kontrol pilihan yang mendukung keyboard, fokus, dan state terpilih."
                  >
                    <ChoiceControls />
                  </Specimen>
                ) : null}
                {visible("RadixSelectField") ? <RadixSelectShowcase /> : null}
                {visible("ComboboxField") ? <ComboboxShowcase /> : null}
                {visible("Calendar") ? <CalendarShowcase /> : null}
              </GallerySection>
            ) : null}

            {hasVisible(["EmptyState", "Skeleton"]) ? (
              <GallerySection
                id="feedback"
                number="04"
                title="Status & feedback"
                description="Komponen yang menjelaskan keadaan halaman tanpa membuat alur terasa buntu."
              >
                {visible("EmptyState") ? (
                  <Specimen
                    name="EmptyState"
                    source="components/ui/empty-state.tsx"
                    description="Keadaan kosong dengan ikon, pesan, dan aksi yang relevan."
                  >
                    <EmptyState
                      icon={CircleHelp}
                      title="Belum ada data"
                      description="Data yang kamu tambahkan akan tampil di sini."
                      action={
                        <Button size="sm" variant="secondary">
                          Tambah data
                        </Button>
                      }
                    />
                  </Specimen>
                ) : null}
                {visible("Skeleton") ? (
                  <Specimen
                    name="Skeleton"
                    source="components/ui/skeleton.tsx"
                    description="Placeholder saat konten sedang dimuat."
                  >
                    <div className="flex max-w-lg items-center gap-4 rounded-2xl border border-border bg-card p-4">
                      <Skeleton className="size-12 rounded-full" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-2/5" />
                        <Skeleton className="h-3 w-4/5" />
                        <Skeleton className="h-3 w-3/5" />
                      </div>
                    </div>
                  </Specimen>
                ) : null}
              </GallerySection>
            ) : null}

            {hasVisible([
              "Card",
              "Popover",
              "Dialog",
              "Sheet",
              "Command",
            ]) ? (
              <GallerySection
                id="surfaces"
                number="05"
                title="Surface & overlay"
                description="Kartu, menu, tooltip, dan panel yang muncul sesuai kebutuhan interaksi."
              >
                {visible("Card") ? (
                  <Specimen
                    name="Card"
                    source="components/ui/card.tsx"
                    description="Surface komposabel untuk konten dan aksi yang saling terkait."
                  >
                    <Card className="max-w-lg rounded-2xl">
                      <CardHeader>
                        <CardTitle>Ringkasan kehadiran</CardTitle>
                        <CardDescription>
                          Periode berjalan · Semester 1
                        </CardDescription>
                        <CardAction>
                          <Badge variant="secondary">Aktif</Badge>
                        </CardAction>
                      </CardHeader>
                      <CardContent>
                        <p className="text-3xl font-semibold">96%</p>
                        <p className="text-sm text-muted-foreground">
                          Persentase kehadiran kelas
                        </p>
                      </CardContent>
                      <CardFooter className="justify-between">
                        <span className="text-xs text-muted-foreground">
                          Diperbarui hari ini
                        </span>
                        <Button size="sm" variant="outline">
                          Lihat detail
                        </Button>
                      </CardFooter>
                    </Card>
                  </Specimen>
                ) : null}
                {visible("Popover") ? (
                  <Specimen
                    name="Popover"
                    source="components/ui/popover.tsx"
                    description="Konten kontekstual kecil yang terikat ke pemicu."
                  >
                    <Popover>
                      <PopoverTrigger
                        render={
                          <Button variant="outline">Detail komponen</Button>
                        }
                      />
                      <PopoverContent className="w-72 rounded-2xl">
                        <PopoverHeader>
                          <PopoverTitle>Button · Pill</PopoverTitle>
                          <PopoverDescription>
                            Ukuran untuk aksi utama dengan label singkat.
                          </PopoverDescription>
                        </PopoverHeader>
                        <p className="text-xs text-muted-foreground">
                          Tinggi 44 px · radius penuh
                        </p>
                      </PopoverContent>
                    </Popover>
                  </Specimen>
                ) : null}
                {visible("Dialog") ? <DialogShowcase /> : null}
                {visible("Sheet") ? <SheetShowcase /> : null}
                {visible("Command") ? (
                  <Specimen
                    name="Command"
                    source="components/ui/command.tsx"
                    description="Daftar perintah dengan pencarian, pengelompokan, dan navigasi keyboard."
                  >
                    <Command className="max-w-md border border-border shadow-sm">
                      <CommandInput placeholder="Cari komponen…" />
                      <CommandList>
                        <CommandEmpty>Komponen tidak ditemukan.</CommandEmpty>
                        <CommandGroup heading="Sering dipakai">
                          <CommandItem value="button">
                            <Check /> Button
                            <CommandShortcut>⌘ B</CommandShortcut>
                          </CommandItem>
                          <CommandItem value="dialog">
                            Dialog<CommandShortcut>⌘ D</CommandShortcut>
                          </CommandItem>
                          <CommandItem value="form">Form</CommandItem>
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </Specimen>
                ) : null}
              </GallerySection>
            ) : null}

            {hasVisible(["Tabs"]) ? (
              <GallerySection
                id="navigation"
                number="06"
                title="Navigasi & data"
                description="Pola perpindahan konteks dan penyajian data yang tetap terbaca di layar sempit."
              >
                {visible("Tabs") ? <TabsShowcase /> : null}
              </GallerySection>
            ) : null}
          </div>

          {visibleCount === 0 ? (
            <div className="rounded-3xl border border-dashed border-border bg-card px-6 py-14 text-center">
              <Search className="mx-auto size-6 text-muted-foreground" />
              <p className="mt-3 font-semibold">Komponen tidak ditemukan</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Coba kata kunci lain, misalnya “form”, “button”, atau “dialog”.
              </p>
            </div>
          ) : null}
        </div>
      )}
    </AdminShell>
  );
}

function GallerySection({
  id,
  number,
  title,
  description,
  children,
}: {
  id: string;
  number: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-36 space-y-4">
      <header className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-xs font-bold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
          {number}
        </span>
        <div>
          <h3 className="text-xl font-semibold tracking-tight text-slate-950 dark:text-white">
            {title}
          </h3>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-muted-foreground">
            {description}
          </p>
        </div>
      </header>
      <div className="grid items-start gap-3 xl:grid-cols-2">{children}</div>
    </section>
  );
}

function Specimen({
  name,
  source,
  description,
  children,
}: {
  name: string;
  source: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <article className="min-w-0 rounded-2xl border border-slate-200/80 bg-card p-4 shadow-[0_12px_28px_rgba(15,23,42,0.035)] dark:border-slate-700 dark:shadow-none sm:p-5">
      <header className="mb-4 space-y-3">
        <div className="min-w-0">
          <h4 className="font-semibold text-card-foreground">{name}</h4>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            {description}
          </p>
        </div>
        <code className="inline-flex max-w-full whitespace-normal break-all rounded-lg bg-muted px-2.5 py-1.5 font-mono text-[10px] leading-4 text-muted-foreground">
          {source}
        </code>
      </header>
      <div className="min-w-0">{children}</div>
    </article>
  );
}

function SummaryChip({
  value,
  label,
  icon: Icon,
}: {
  value: string;
  label: string;
  icon: typeof Layers3;
}) {
  return (
    <div className="inline-flex min-h-12 items-center gap-2.5 rounded-2xl border border-slate-200/80 bg-white/80 px-3.5 dark:border-slate-700 dark:bg-slate-900/60">
      <span className="flex size-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200">
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <span>
        <span className="block text-sm font-bold leading-tight">{value}</span>
        <span className="text-[11px] text-muted-foreground">{label}</span>
      </span>
    </div>
  );
}

function ColorToken({
  label,
  className,
}: {
  label: string;
  className: string;
}) {
  return (
    <div
      className={`flex min-h-16 items-end rounded-2xl border border-border p-3 text-xs font-semibold shadow-sm ${className}`}
    >
      <span>{label}</span>
    </div>
  );
}

function ChoiceControls() {
  const [checked, setChecked] = useState(true);
  return (
    <div className="space-y-3">
      <label className="flex cursor-pointer items-center gap-3 text-sm">
        <Checkbox
          checked={checked}
          onCheckedChange={(value) => setChecked(value === true)}
        />{" "}
        Notifikasi email <Badge variant="secondary">Aktif</Badge>
      </label>
      <label className="flex cursor-not-allowed items-center gap-3 text-sm opacity-55">
        <Checkbox disabled /> Pilihan nonaktif
      </label>
    </div>
  );
}

function AsyncButtonShowcase() {
  const [isPending, setIsPending] = useState(false);
  return (
    <Specimen
      name="AsyncButton"
      source="components/ui/async-button.tsx"
      description="Memberi feedback pemrosesan dan mencegah klik berulang."
    >
      <AsyncButton
        isPending={isPending}
        icon={Download}
        onClick={() => {
          setIsPending(true);
          window.setTimeout(() => setIsPending(false), 900);
        }}
      >
        Simpan perubahan
      </AsyncButton>
    </Specimen>
  );
}

function FormFieldShowcase() {
  const [role, setRole] = useState("walas");
  return (
    <Specimen
      name="FormField"
      source="components/ui/form-field.tsx"
      description="Pola label, kontrol, dan hint dengan jarak konsisten."
    >
      <div className="max-w-lg">
        <FormField
          label="Peran pengguna"
          hint="Pilih peran yang sesuai dengan akses akun."
        >
          <RadixSelectField
            value={role}
            onValueChange={setRole}
            placeholder="Pilih peran"
            options={peopleOptions}
          />
        </FormField>
      </div>
    </Specimen>
  );
}

function RadixSelectShowcase() {
  const [role, setRole] = useState("guru");
  return (
    <Specimen
      name="RadixSelectField"
      source="components/ui/radix-select.tsx"
      description="Dropdown dengan opsi deskripsi dan pemilihan ber-keyboard."
    >
      <div className="max-w-md">
        <RadixSelectField
          value={role}
          onValueChange={setRole}
          placeholder="Pilih peran"
          options={peopleOptions}
        />
      </div>
    </Specimen>
  );
}

function ComboboxShowcase() {
  const [role, setRole] = useState("");
  return (
    <Specimen
      name="ComboboxField"
      source="components/ui/combobox-field.tsx"
      description="Dropdown yang dapat dicari untuk daftar panjang."
    >
      <div className="max-w-md">
        <ComboboxField
          value={role}
          onValueChange={setRole}
          placeholder="Cari peran…"
          searchPlaceholder="Ketik nama peran"
          options={peopleOptions}
        />
      </div>
    </Specimen>
  );
}

function CalendarShowcase() {
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(
    new Date(2026, 11, 12),
  );
  return (
    <Specimen
      name="Calendar"
      source="components/ui/calendar.tsx"
      description="Pemilih tanggal dengan navigasi kalender yang dapat diklik."
    >
      <div className="w-fit rounded-2xl border border-border bg-card p-2">
        <Calendar
          mode="single"
          selected={selectedDate}
          onSelect={setSelectedDate}
        />
      </div>
    </Specimen>
  );
}

function DialogShowcase() {
  const [open, setOpen] = useState(false);
  return (
    <Specimen
      name="Dialog"
      source="components/ui/dialog.tsx"
      description="Dialog untuk alur fokus yang perlu diselesaikan sebelum kembali ke halaman."
    >
      <Button variant="outline" onClick={() => setOpen(true)}>
        Buka dialog
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="rounded-3xl sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Pratinjau pengaturan</DialogTitle>
            <DialogDescription>
              Contoh dialog menggunakan komponen asli. Tidak ada data yang
              disimpan.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-2xl border border-border bg-muted/50 p-4 text-sm">
            Isi dialog dan ringkasan tindakan.
          </div>
          <DialogFooter>
            <Button
              variant="secondary"
              size="pill"
              onClick={() => setOpen(false)}
            >
              Tutup
            </Button>
            <Button
              variant="success"
              size="pill"
              onClick={() => setOpen(false)}
            >
              Selesai
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Specimen>
  );
}

function SheetShowcase() {
  const [open, setOpen] = useState(false);
  return (
    <Specimen
      name="Sheet"
      source="components/ui/sheet.tsx"
      description="Panel samping untuk detail atau kontrol tambahan."
    >
      <Button variant="outline" onClick={() => setOpen(true)}>
        Buka panel samping
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="w-[min(88vw,24rem)] gap-0 p-0">
          <SheetHeader className="border-b border-border">
            <SheetTitle>Detail komponen</SheetTitle>
            <SheetDescription>
              Panel samping responsif dari primitive Sheet.
            </SheetDescription>
          </SheetHeader>
          <div className="p-4 text-sm text-muted-foreground">
            Konten panel dapat digulir dan tetap memiliki area aksi.
          </div>
          <SheetFooter className="border-t border-border">
            <Button variant="success" onClick={() => setOpen(false)}>
              Selesai
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </Specimen>
  );
}

function TabsShowcase() {
  const [tab, setTab] = useState("ringkasan");
  return (
    <Specimen
      name="Tabs"
      source="components/ui/tabs.tsx"
      description="Tab untuk berpindah di antara tampilan yang setara tanpa meninggalkan halaman."
    >
      <Tabs value={tab} onValueChange={(value) => setTab(String(value))}>
        <TabsList>
          <TabsTrigger value="ringkasan">Ringkasan</TabsTrigger>
          <TabsTrigger value="riwayat">Riwayat</TabsTrigger>
          <TabsTrigger value="pengaturan">Pengaturan</TabsTrigger>
        </TabsList>
        <TabsContent
          value="ringkasan"
          className="mt-3 rounded-xl border border-border bg-card p-4"
        >
          Ringkasan aktivitas tampil di area ini.
        </TabsContent>
        <TabsContent
          value="riwayat"
          className="mt-3 rounded-xl border border-border bg-card p-4"
        >
          Daftar riwayat tampil di area ini.
        </TabsContent>
        <TabsContent
          value="pengaturan"
          className="mt-3 rounded-xl border border-border bg-card p-4"
        >
          Kontrol pengaturan tampil di area ini.
        </TabsContent>
      </Tabs>
    </Specimen>
  );
}
