import { useEffect, useMemo, useRef, useState } from "react";
import { Plus, Search, Trash2, Upload, FileSpreadsheet } from "lucide-react";
import { apiGet, apiPost } from "../../lib/api/api";
import { normalizeVi } from "../../lib/utils/text";
import { parseStaffWorkbook } from "../../lib/excel/staffExcelImport";
import type { Team } from "../../types/tournament";
import {
  fetchCanBoDoan,
  createCanBoDoan,
  updateCanBoDoan,
  deleteCanBoDoan,
  uploadCanBoDoanAnh,
  type CanBoDoanWire,
} from "../../lib/api/canBoDoanApi";
import theTruongDoanBg from "../../assets/the-truong-doan.jpg";
import theHuanLuyenVienBg from "../../assets/the-huan-luyen-vien.jpg";
import FittedName from "../../components/FittedName/FittedName";
import sharedStyles from "../../styles/theCard.module.scss";
import styles from "./InTheCanBoDoan.module.scss";
import CardPrintControls from "../../components/CardPrinting/CardPrintControls";
import { useCardBranding } from "../../components/CardPrinting/useCardBranding";
import CardPhoto from "../../components/CardPrinting/CardPhoto";

const VAI_TRO_OPTIONS: { value: string; label: string }[] = [
  { value: "truong_doan", label: "Trưởng đoàn" },
  { value: "huan_luyen_vien", label: "Huấn luyện viên" },
];

function nhanVaiTro(vaiTro: string): string {
  return VAI_TRO_OPTIONS.find((o) => o.value === vaiTro)?.label ?? vaiTro;
}

export default function InTheCanBoDoan() {
  const [list, setList] = useState<CanBoDoanWire[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const { tieuDeThe, logos } = useCardBranding();

  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [hoTenMoi, setHoTenMoi] = useState("");
  const [vaiTroMoi, setVaiTroMoi] = useState(VAI_TRO_OPTIONS[0].value);
  const [teamIdMoi, setTeamIdMoi] = useState("");
  const [dangThem, setDangThem] = useState(false);
  const [dangImport, setDangImport] = useState(false);
  const [importLoi, setImportLoi] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    Promise.all([fetchCanBoDoan(), apiGet<Team[]>("/dashboard/teams")])
      .then(([canBo, teamList]) => {
        setList(canBo);
        setTeams(teamList);
        if (teamList[0]) setTeamIdMoi(teamList[0].id);
      })
      .catch(() => setLoadError("Không tải được dữ liệu — kiểm tra backend đã chạy chưa"))
      .finally(() => setLoading(false));
  }, []);

  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  const sorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...list]
      .filter(
        (c) => !q || c.hoTen.toLowerCase().includes(q) || c.teamTen.toLowerCase().includes(q),
      )
      .sort((a, b) => a.hoTen.localeCompare(b.hoTen, "vi"));
  }, [list, search]);

  const themMoi = async () => {
    if (!hoTenMoi.trim() || !teamIdMoi) return;
    setDangThem(true);
    try {
      const created = await createCanBoDoan({
        hoTen: hoTenMoi.trim(),
        vaiTro: vaiTroMoi,
        teamId: teamIdMoi,
      });
      const team = teams.find((t) => t.id === teamIdMoi);
      setList((prev) => [...prev, { ...created, teamTen: team?.ten ?? "" }]);
      setHoTenMoi("");
    } catch {
      window.alert("Thêm thất bại — thử lại.");
    } finally {
      setDangThem(false);
    }
  };

  const xoa = async (c: CanBoDoanWire) => {
    if (!window.confirm(`Xoá "${c.hoTen}" khỏi danh sách?`)) return;
    try {
      await deleteCanBoDoan(c.id);
      setList((prev) => prev.filter((x) => x.id !== c.id));
    } catch {
      window.alert("Xoá thất bại — thử lại.");
    }
  };

  const doiTeam = async (c: CanBoDoanWire, teamId: string) => {
    const team = teams.find((t) => t.id === teamId);
    if (!team) return;
    setList((prev) =>
      prev.map((x) => (x.id === c.id ? { ...x, teamId, teamTen: team.ten } : x)),
    );
    try {
      await updateCanBoDoan(c.id, { hoTen: c.hoTen, vaiTro: c.vaiTro, teamId });
    } catch {
      window.alert("Đổi đơn vị thất bại — thử lại.");
    }
  };

  const chonAnh = async (c: CanBoDoanWire, file: File) => {
    setUploadingId(c.id);
    try {
      const updated = await uploadCanBoDoanAnh(c.id, file);
      setList((prev) => prev.map((x) => (x.id === c.id ? updated : x)));
    } catch {
      window.alert("Tải ảnh thất bại — thử lại.");
    } finally {
      setUploadingId(null);
    }
  };

  // Hỗ trợ cả file cán bộ riêng và workbook 3 sheet do WordPress xuất.
  // Đọc theo tên cột thay vì vị trí để hai định dạng dùng chung importer.
  const nhapExcel = async (file: File) => {
    setDangImport(true);
    setImportLoi(null);
    try {
      const buffer = await file.arrayBuffer();
      const parsed = parseStaffWorkbook(buffer);
      if (parsed.fileError) {
        setImportLoi(parsed.fileError);
        return;
      }

      const idByTeamName = new Map(teams.map((t) => [normalizeVi(t.ten), t.id] as const));
      let listMoi = [...list];
      let soLoi = 0;

      for (const row of parsed.rows) {
        if (row.errors.length > 0 || !row.vaiTro) {
          soLoi++;
          continue;
        }

        const { hoTen, vaiTro, donVi } = row;

        let teamId = idByTeamName.get(normalizeVi(donVi));
        if (!teamId) {
          // Chưa có đơn vị này — tạo mới, y hệt cách VĐV đang làm.
          const created = await apiPost<Team>("/dashboard/teams", {
            ten: donVi,
          });
          teamId = created.id;
          idByTeamName.set(normalizeVi(donVi), teamId);
          setTeams((prev) => [...prev, created]);
        }

        const created = await createCanBoDoan({
          hoTen,
          vaiTro,
          teamId,
          anhDaiDien: row.anhDaiDien || null,
        });
        listMoi = [...listMoi, { ...created, teamTen: donVi }];
      }

      setList(listMoi);
      if (soLoi > 0) {
        setImportLoi(
          `Đã import xong, nhưng ${soLoi} dòng thiếu dữ liệu hoặc có vai trò không hợp lệ — bị bỏ qua.`,
        );
      }
    } catch (err) {
      setImportLoi(err instanceof Error ? `Import lỗi: ${err.message}` : "Import thất bại.");
    } finally {
      setDangImport(false);
    }
  };

  if (loading)
    return (
      <div className={sharedStyles.page}>
        <p className={sharedStyles.hint}>Đang tải dữ liệu...</p>
      </div>
    );
  if (loadError)
    return (
      <div className={sharedStyles.page}>
        <p className={sharedStyles.hint}>{loadError}</p>
      </div>
    );

  return (
    <div className={sharedStyles.page}>
      <div className={sharedStyles.toolbar}>
        <div className={sharedStyles.addBox}>
          <input
            placeholder="Họ và tên..."
            value={hoTenMoi}
            onChange={(e) => setHoTenMoi(e.target.value)}
          />
          <select value={vaiTroMoi} onChange={(e) => setVaiTroMoi(e.target.value)}>
            {VAI_TRO_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <select value={teamIdMoi} onChange={(e) => setTeamIdMoi(e.target.value)}>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.ten}
              </option>
            ))}
          </select>
          <button
            className={sharedStyles.btnPrimary}
            onClick={themMoi}
            disabled={dangThem || !hoTenMoi.trim() || !teamIdMoi}
          >
            <Plus size={16} /> {dangThem ? "Đang thêm..." : "Thêm"}
          </button>
        </div>

        <button
          className={styles.importBtn}
          onClick={() => fileInputRef.current?.click()}
          disabled={dangImport}
        >
          <FileSpreadsheet size={16} />
          {dangImport ? "Đang import..." : "Import Excel"}
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) nhapExcel(file);
            }}
          />
        </button>

        <div className={sharedStyles.searchBox}>
          <Search size={14} />
          <input
            placeholder="Tìm theo tên hoặc đơn vị..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <CardPrintControls
          sorted={sorted}
          cardRefs={cardRefs}
          filename="the-truong-doan-hlv.pdf"
          errorMessage="Xuất PDF thất bại — thử lại."
        />

        {importLoi && <p className={sharedStyles.exportLoi}>{importLoi}</p>}
      </div>

      {sorted.length === 0 && (
        <p className={sharedStyles.hint}>
          Chưa có Trưởng đoàn/HLV nào — thêm tay ở trên hoặc Import Excel.
        </p>
      )}

      <div className={sharedStyles.cardGrid}>
        {sorted.map((c) => {
          const laTruongDoan = c.vaiTro === "truong_doan";
          const bg = laTruongDoan ? theTruongDoanBg : theHuanLuyenVienBg;
          const fieldHoTen = laTruongDoan
            ? styles.fieldHoTenTruongDoan
            : styles.fieldHoTenHlv;
          const fieldDonVi = laTruongDoan
            ? styles.fieldDonViTruongDoan
            : styles.fieldDonViHlv;

          return (
            <div key={c.id} className={sharedStyles.cardWrap}>
              <div
                ref={(el) => {
                  if (el) cardRefs.current.set(c.id, el);
                }}
                className={sharedStyles.card}
              >
                <img src={bg} alt="" className={sharedStyles.cardBg} />
                {tieuDeThe.trim() && <div className={sharedStyles.tieuDe}>{tieuDeThe}</div>}
                {logos.length > 0 && (
                  <div className={sharedStyles.logoRow}>
                    {logos.map((logo) => (
                      <img
                        key={logo.id}
                        src={logo.duongDan}
                        alt=""
                        className={sharedStyles.logoAnh}
                      />
                    ))}
                  </div>
                )}
                <div className={styles.photoBox}>
                  <CardPhoto name={c.hoTen} photoUrl={c.anhDaiDien} />
                </div>
                <FittedName
                  name={c.hoTen}
                  className={`${sharedStyles.field} ${fieldHoTen}`}
                />
                <FittedName
                  name={c.teamTen}
                  className={`${sharedStyles.field} ${fieldDonVi}`}
                />
              </div>

              <span className={styles.roleBadge}>{nhanVaiTro(c.vaiTro)}</span>

              <select
                className={sharedStyles.textInput}
                value={c.teamId}
                onChange={(e) => doiTeam(c, e.target.value)}
              >
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.ten}
                  </option>
                ))}
              </select>

              <div className={sharedStyles.cardActions}>
                <label className={sharedStyles.uploadAnhBtn}>
                  <Upload size={13} />
                  {uploadingId === c.id ? "Đang tải..." : "Đổi ảnh"}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    hidden
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (file) chonAnh(c, file);
                    }}
                  />
                </label>
                <button
                  className={sharedStyles.deleteBtn}
                  onClick={() => xoa(c)}
                  aria-label={`Xoá ${c.hoTen}`}
                  title={`Xoá ${c.hoTen}`}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
