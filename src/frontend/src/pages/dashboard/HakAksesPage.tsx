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
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Lock, RotateCcw, Save, SlidersHorizontal, Undo2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { type AccessMap, type Level, api, roleLabel } from "../../api/client";

const LEVEL_LABEL: Record<Level, string> = {
  none: "Tidak ada akses",
  view: "Lihat saja",
  edit: "Kelola",
};
const LEVEL_STYLE: Record<Level, string> = {
  none: "text-muted-foreground",
  view: "text-amber-700",
  edit: "text-emerald-700 font-medium",
};

type Matrix = Record<string, AccessMap>;
const clone = (m: Matrix): Matrix => JSON.parse(JSON.stringify(m));

export default function HakAksesPage() {
  const qc = useQueryClient();
  const { data, isLoading, isError } = useQuery({
    queryKey: ["roleAccess"],
    queryFn: () => api.getRoleAccess(),
  });
  const [draft, setDraft] = useState<Matrix | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (data) setDraft(clone(data.access));
  }, [data]);

  const dirty = useMemo(
    () =>
      !!data &&
      !!draft &&
      JSON.stringify(data.access) !== JSON.stringify(draft),
    [data, draft],
  );

  if (isLoading || !draft || !data) {
    return isError ? (
      <p className="text-sm text-destructive">Gagal memuat pengaturan akses.</p>
    ) : (
      <div className="space-y-3">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  const roles = data.roles;
  const set = (role: string, mod: string, v: Level) =>
    setDraft((d) => (d ? { ...d, [role]: { ...d[role], [mod]: v } } : d));
  const changed = (role: string, mod: string) =>
    data.access[role][mod] !== draft[role][mod];
  const count = (role: string) =>
    Object.values(draft[role]).filter((v) => v !== "none").length;

  const save = async () => {
    setSaving(true);
    try {
      await api.setRoleAccess(draft);
      await qc.invalidateQueries({ queryKey: ["roleAccess"] });
      await qc.invalidateQueries({ queryKey: ["myAccess"] });
      toast.success(
        "Hak akses peran disimpan. Berlaku langsung untuk semua akun.",
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan");
    } finally {
      setSaving(false);
    }
  };
  const reset = async () => {
    setSaving(true);
    try {
      await api.resetRoleAccess();
      await qc.invalidateQueries({ queryKey: ["roleAccess"] });
      await qc.invalidateQueries({ queryKey: ["myAccess"] });
      toast.success("Hak akses dikembalikan ke pengaturan bawaan.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal mengatur ulang");
    } finally {
      setSaving(false);
      setConfirmReset(false);
    }
  };

  return (
    <div className="space-y-5" data-ocid="hak_akses.page">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-bricolage font-bold text-xl flex items-center gap-2">
            <SlidersHorizontal className="w-5 h-5 text-primary" />
            Peran & Hak Akses
          </h1>
          <p className="text-sm text-muted-foreground mt-1 max-w-2xl">
            Tentukan menu/modul yang dapat dibuka tiap peran akun pengurus.
            Perubahan berlaku langsung tanpa perlu login ulang. Admin selalu
            memiliki akses penuh.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setConfirmReset(true)}
            disabled={saving}
            data-ocid="hak_akses.reset_button"
          >
            <RotateCcw className="w-4 h-4 mr-1.5" />
            Kembalikan bawaan
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setDraft(clone(data.access))}
            disabled={!dirty || saving}
          >
            <Undo2 className="w-4 h-4 mr-1.5" />
            Batalkan
          </Button>
          <Button
            size="sm"
            onClick={save}
            disabled={!dirty || saving}
            data-ocid="hak_akses.save_button"
          >
            <Save className="w-4 h-4 mr-1.5" />
            {saving ? "Menyimpan..." : "Simpan perubahan"}
          </Button>
        </div>
      </div>

      <div className="rounded-xl border bg-card overflow-x-auto">
        <Table className="table-fixed min-w-[640px]">
          <TableHeader>
            <TableRow>
              <TableHead className="w-48">Menu / Modul</TableHead>
              {roles.map((r) => (
                <TableHead key={r} className="w-auto">
                  <div className="font-semibold text-foreground">
                    {roleLabel[r]}
                  </div>
                  <div className="text-xs font-normal text-muted-foreground">
                    {count(r)} dari {data.modules.length} modul
                  </div>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.modules.map((m) => (
              <TableRow key={m.id} data-ocid={`hak_akses.row.${m.id}`}>
                <TableCell className="font-medium">{m.label}</TableCell>
                {roles.map((r) => {
                  const v = draft[r][m.id];
                  const opts: Level[] = m.viewOnly
                    ? ["none", "view"]
                    : ["none", "view", "edit"];
                  return (
                    <TableCell
                      key={r}
                      className={changed(r, m.id) ? "bg-primary/5" : ""}
                    >
                      <Select
                        value={v}
                        onValueChange={(x) => set(r, m.id, x as Level)}
                      >
                        <SelectTrigger
                          className={`h-9 w-full ${LEVEL_STYLE[v]}`}
                          aria-label={`${m.label} untuk ${roleLabel[r]}`}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {opts.map((o) => (
                            <SelectItem key={o} value={o}>
                              {LEVEL_LABEL[o]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
            <TableRow className="bg-muted/40">
              <TableCell
                colSpan={roles.length + 1}
                className="text-xs text-muted-foreground"
              >
                <Lock className="w-3.5 h-3.5 inline mr-1.5 -mt-0.5" />
                Tetap untuk semua peran: Dashboard & Pengaturan akun (ganti
                password). <b>Akun Pengurus</b> hanya Admin dan Ketua, serta{" "}
                <b>Peran & Akses</b> (halaman ini) hanya Admin, agar tidak ada
                yang dapat menaikkan haknya sendiri. Backup & Restore tetap
                untuk Admin dan Ketua.
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>

      <div className="grid gap-3 sm:grid-cols-3 text-xs text-muted-foreground">
        <div className="rounded-lg border p-3">
          <b className="text-foreground">Tidak ada akses</b> — menu
          disembunyikan dan data tidak dapat dibuka.
        </div>
        <div className="rounded-lg border p-3">
          <b className="text-foreground">Lihat saja</b> — dapat membuka dan
          membaca, tanpa tombol tambah/ubah/hapus.
        </div>
        <div className="rounded-lg border p-3">
          <b className="text-foreground">Kelola</b> — dapat menambah, mengubah,
          dan menghapus data modul itu.
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Catatan: modul yang saling membutuhkan data tetap dapat membaca data
        terkait, misalnya Iuran membaca daftar Warga & KK, dan Laporan membaca
        ringkasan seluruh data.
      </p>

      <AlertDialog open={confirmReset} onOpenChange={setConfirmReset}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Kembalikan ke pengaturan bawaan?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Semua perubahan hak akses Ketua, Bendahara, dan Sekretaris akan
              dihapus dan kembali seperti semula.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={reset}>
              Ya, kembalikan
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
