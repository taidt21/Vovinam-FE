import { useEffect, useMemo, useRef, useState } from "react";
import { Plus, Search, Trash2, Upload } from "lucide-react";
import { apiGet } from "../../lib/api/api";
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
    } catch (err) {
      setList((prev) =>
        prev.map((x) => (x.id === c.id ? { ...x, teamId: c.teamId, teamTen: c.teamTen } : x)),
      );
      window.alert(
        `Chưa đổi được đơn vị của ${c.hoTen}, vẫn giữ "${c.teamTen}". ${err instanceof Error ? err.message : ""}`,
      );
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
      </div>

      {sorted.length === 0 && (
        <p className={sharedStyles.hint}>
          {list.length === 0
            ? "Chưa có Trưởng đoàn/HLV nào. Hãy nhập file Excel ở trang Đoàn & VĐV, hoặc thêm tay ở trên."
            : "Không tìm thấy ai theo từ khóa này."}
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
