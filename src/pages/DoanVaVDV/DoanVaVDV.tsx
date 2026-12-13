/** @format */

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type FormEvent,
} from "react";
import {
  Plus,
  FileSpreadsheet,
  FileDown,
  Search,
  Pencil,
  Trash2,
  UsersRound,
  UserRound,
  ClipboardList,
  X,
} from "lucide-react";
import type { CompetitionEvent, GioiTinh } from "../../types";
import {
  apiGet,
  apiPost,
  apiPut,
  apiDelete,
  apiUpload,
} from "../../lib/api/api";
import { laAdmin } from "../../lib/api/adminAuth";
import { NHOM_TUOI_OPTIONS } from "../../lib/utils/nhomTuoi";
import Modal from "../../components/Modal/Modal";
import ImportExcelModal from "../../components/ImportExcelModal/ImportExcelModal";

import AthleteAvatar, {
  defaultPortrait,
} from "../../components/AthleteAvatar/AthleteAvatar";
import { fetchEvents } from "../../lib/api/eventsApi";
import { importRegistrationExcel } from "../../lib/api/registrationImportApi";
import { formatEventNhomTuoi } from "../../lib/utils/nhomTuoi";
import styles from "./DoanVaVDV.module.scss";

const CURRENT_YEAR = new Date().getFullYear();
const formatNhomTuoi = (n: number) => `${n}`;

interface Team {
  id: string;
  ten: string;
  soVdv: number;
  logoUrl?: string | null;
}

interface Athlete {
  id: string;
  hoTen: string;
  namSinh: number;
  gioiTinh: GioiTinh;
  nhomTuoi: number;
  teamId: string;
  eventIds: string[];
  anhDaiDien: string | null;
}

type AthleteFormState = Omit<Athlete, "id">;

const EMPTY_ATHLETE_FORM: AthleteFormState = {
  hoTen: "",
  namSinh: CURRENT_YEAR - 15,
  gioiTinh: "nam",
  nhomTuoi: NHOM_TUOI_OPTIONS[0],
  teamId: "",
  eventIds: [],
  anhDaiDien: null,
};

type PhotoFolder = "teams" | "athletes";
const acceptPhoto = "image/jpeg,image/png,image/webp";

async function uploadPhoto(folder: PhotoFolder, id: string, file: File) {
  const data = new FormData();
  data.append("file", file);
  const response = await apiUpload<{ path: string }>(
    `/dashboard/${folder}/${id}/photo`,
    data,
  );
  return response.path;
}

const PAGE_SIZE = 8;

export default function DoanVaVDV() {
  // Chỉ Admin được thêm/sửa/xoá — Bàn thư ký chỉ xem/tìm kiếm. Backend
  // cũng đã tự chặn (POST/PUT/DELETE các API đoàn & VĐV đều Admin-only),
  // đây chỉ để giao diện không hiện nút vô dụng.
  const coQuyenSua = laAdmin();
  const [events, setEvents] = useState<CompetitionEvent[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadAll = () =>
    Promise.all([
      fetchEvents(),
      apiGet<Team[]>("/dashboard/teams"),
      apiGet<Athlete[]>("/dashboard/athletes"),
    ]).then(([eventsData, teamsData, athletesData]) => {
      setEvents(eventsData);
      setTeams(teamsData);
      setAthletes(athletesData);
    });

  useEffect(() => {
    loadAll()
      .catch(() =>
        setLoadError("Không tải được dữ liệu — kiểm tra backend đã chạy chưa"),
      )
      .finally(() => setLoading(false));
  }, []);

  // Tải lại đúng teams + athletes sau mỗi lần sửa — để cột "số VĐV" mỗi
  // đoàn (soVdv, server tự đếm) luôn khớp thật, không phải tự cộng trừ
  // tay ở phía trình duyệt.
  const reloadTeamsAndAthletes = async () => {
    const [teamsData, athletesData] = await Promise.all([
      apiGet<Team[]>("/dashboard/teams"),
      apiGet<Athlete[]>("/dashboard/athletes"),
    ]);
    setTeams(teamsData);
    setAthletes(athletesData);
  };

  const [search, setSearch] = useState("");
  const [filterTeamId, setFilterTeamId] = useState<string>("all");
  const [page, setPage] = useState(1);

  const [showAddTeam, setShowAddTeam] = useState(false);
  const [editingTeamId, setEditingTeamId] = useState<string | null>(null);
  const [teamNameInput, setTeamNameInput] = useState("");
  const [submittingTeam, setSubmittingTeam] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [imageWarnings, setImageWarnings] = useState<string[]>([]);
  const [importing, setImporting] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [showAddAthlete, setShowAddAthlete] = useState(false);
  const [submittingAthlete, setSubmittingAthlete] = useState(false);
  const [athleteForm, setAthleteForm] =
    useState<AthleteFormState>(EMPTY_ATHLETE_FORM);

  const [formPhoto, setFormPhoto] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const target = useRef<{ folder: PhotoFolder; id: string } | null>(null);

  const photoButton = (
    folder: PhotoFolder,
    id: string,
    name: string,
    avatar: ReactNode,
  ) => {
    if (!coQuyenSua && folder === "athletes") return avatar;
    const label = !coQuyenSua
      ? `Lọc VĐV đoàn ${name}`
      : folder === "teams"
        ? `Đổi logo đoàn ${name}`
        : `Đổi ảnh VĐV ${name}`;
    return (
      <button
        type="button"
        title={label}
        aria-label={label}
        disabled={uploading}
        style={{
          display: "inline-flex",
          background: "transparent",
          border: 0,
          padding: 0,
          cursor: "pointer",
        }}
        onClick={() => {
          if (!coQuyenSua) {
            toggleTeamFilter(id);
            return;
          }
          target.current = { folder, id };
          picker.current?.click();
        }}>
        {avatar}
      </button>
    );
  };

  const changePhoto = async (file?: File) => {
    const selected = target.current;
    if (!selected || !file) return;
    if (file.size > 5 * 1024 * 1024) {
      window.alert("Ảnh vượt quá 5 MB.");
      return;
    }
    setUploading(true);
    try {
      const path = await uploadPhoto(selected.folder, selected.id, file);
      if (selected.folder === "teams")
        setTeams((rows) =>
          rows.map((row) =>
            row.id === selected.id ? { ...row, logoUrl: path } : row,
          ),
        );
      else
        setAthletes((rows) =>
          rows.map((row) =>
            row.id === selected.id ? { ...row, anhDaiDien: path } : row,
          ),
        );
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Chưa lưu được ảnh.");
    } finally {
      setUploading(false);
    }
  };

  const teamName = (teamId: string) =>
    teams.find((t) => t.id === teamId)?.ten ?? "—";
  const eventName = (eventId: string) =>
    events.find((e) => e.id === eventId)?.ten ?? "—";

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return athletes.filter((a) => {
      const matchTeam = filterTeamId === "all" || a.teamId === filterTeamId;
      if (!matchTeam) return false;
      if (!q) return true;

      const gioiTinhLabel = a.gioiTinh === "nam" ? "nam" : "nữ";
      const eventNames = a.eventIds.map(eventName).join(" ");
      const haystack = [
        a.hoTen,
        String(a.namSinh),
        gioiTinhLabel,
        formatNhomTuoi(a.nhomTuoi),
        teamName(a.teamId),
        eventNames,
      ]
        .join(" ")
        .toLowerCase();

      return haystack.includes(q);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [athletes, search, filterTeamId, teams, events]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const toggleTeamFilter = (teamId: string) => {
    setFilterTeamId((prev) => (prev === teamId ? "all" : teamId));
    setPage(1);
  };

  const openAddAthlete = () => {
    setFormPhoto(null);
    setEditingId(null);
    setAthleteForm(EMPTY_ATHLETE_FORM);
    setShowAddAthlete(true);
  };

  const openEditAthlete = (athlete: Athlete) => {
    setFormPhoto(null);
    setEditingId(athlete.id);
    setAthleteForm({
      hoTen: athlete.hoTen,
      namSinh: athlete.namSinh,
      gioiTinh: athlete.gioiTinh,
      nhomTuoi: athlete.nhomTuoi,
      teamId: athlete.teamId,
      eventIds: athlete.eventIds,
      anhDaiDien: athlete.anhDaiDien ?? null,
    });
    setShowAddAthlete(true);
  };

  const toggleEventIdInForm = (eventId: string) => {
    setAthleteForm((prev) => ({
      ...prev,
      eventIds: prev.eventIds.includes(eventId)
        ? prev.eventIds.filter((id) => id !== eventId)
        : [...prev.eventIds, eventId],
    }));
  };

  const submitAthlete = async (e: FormEvent) => {
    e.preventDefault();
    setSubmittingAthlete(true);
    try {
      let id = editingId;
      if (id) await apiPut(`/dashboard/athletes/${id}`, athleteForm);
      else id = (await apiPost<Athlete>("/dashboard/athletes", athleteForm)).id;
      if (formPhoto) {
        try {
          await uploadPhoto("athletes", id, formPhoto);
        } catch (err) {
          window.alert(
            "Đã lưu hồ sơ. Chưa lưu được ảnh. " +
              (err instanceof Error ? err.message : ""),
          );
        }
      }
      setShowAddAthlete(false);
      await reloadTeamsAndAthletes().catch(() =>
        window.alert("Đã lưu hồ sơ. Hãy tải lại trang để cập nhật danh sách."),
      );
    } catch (err) {
      window.alert(
        err instanceof Error
          ? err.message
          : "Lưu VĐV thất bại — kiểm tra backend đã chạy chưa",
      );
    } finally {
      setSubmittingAthlete(false);
    }
  };

  const deleteAthlete = async (a: Athlete) => {
    if (!window.confirm(`Xóa VĐV "${a.hoTen}"? Không thể hoàn tác.`)) return;
    try {
      await apiDelete(`/dashboard/athletes/${a.id}`);
      await reloadTeamsAndAthletes();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Xóa VĐV thất bại");
    }
  };

  const openAddTeam = () => {
    setFormPhoto(null);
    setEditingTeamId(null);
    setTeamNameInput("");
    setShowAddTeam(true);
  };

  const openEditTeam = (team: Team) => {
    setFormPhoto(null);
    setEditingTeamId(team.id);
    setTeamNameInput(team.ten);
    setShowAddTeam(true);
  };

  const submitTeam = async (e: FormEvent) => {
    e.preventDefault();
    const ten = teamNameInput.trim();
    if (!ten) return;
    setSubmittingTeam(true);
    try {
      let id = editingTeamId;
      if (id) await apiPut(`/dashboard/teams/${id}`, { ten });
      else id = (await apiPost<Team>("/dashboard/teams", { ten })).id;
      if (formPhoto) {
        try {
          await uploadPhoto("teams", id, formPhoto);
        } catch (err) {
          window.alert(
            "Đã lưu hồ sơ. Chưa lưu được ảnh. " +
              (err instanceof Error ? err.message : ""),
          );
        }
      }
      setShowAddTeam(false);
      await reloadTeamsAndAthletes().catch(() =>
        window.alert("Đã lưu hồ sơ. Hãy tải lại trang để cập nhật danh sách."),
      );
      setTeamNameInput("");
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Lưu đoàn thất bại");
    } finally {
      setSubmittingTeam(false);
    }
  };

  const deleteTeam = async (t: Team) => {
    if (t.soVdv > 0) {
      window.alert(
        `Không thể xóa "${t.ten}" — còn ${t.soVdv} VĐV thuộc đoàn này. Xóa hoặc chuyển đoàn cho các VĐV đó trước.`,
      );
      return;
    }
    if (!window.confirm(`Xóa đoàn "${t.ten}"? Không thể hoàn tác.`)) return;
    try {
      await apiDelete(`/dashboard/teams/${t.id}`);
      await reloadTeamsAndAthletes();
      if (filterTeamId === t.id) setFilterTeamId("all");
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Xóa đoàn thất bại");
    }
  };

  // Gửi nguyên workbook 3 sheet lên backend. Backend xử lý trong một lần:
  // Đơn vị + logo, VĐV + ảnh + nội dung và Cán bộ đoàn + ảnh.
  const handleImportConfirm = async (file: File, updateExisting: boolean) => {
    setImporting(true);
    try {
      const result = await importRegistrationExcel(file, updateExisting);
      const missingImages = result.canhBaoAnh ?? [];
      setImageWarnings(missingImages);
      setShowImportModal(false);
      let refreshNote = "";
      try {
        await reloadTeamsAndAthletes();
      } catch {
        refreshNote =
          "\nĐã lưu dữ liệu. Hãy tải lại trang để cập nhật danh sách.";
      }

      const warningPreview = result.canhBao.slice(0, 10);
      const warningText = warningPreview.length
        ? `\n\nCảnh báo:\n- ${warningPreview.join("\n- ")}${
            result.canhBao.length > warningPreview.length
              ? `\n... và ${result.canhBao.length - warningPreview.length} cảnh báo khác.`
              : ""
          }`
        : "";

      window.alert(
        `Import hoàn tất:\n` +
          `- Đơn vị: ${result.donVi} (${result.donViMoi} mới), logo: ${result.logoDonVi}\n` +
          `- VĐV mới: ${result.vdv}, cập nhật: ${result.vdvCapNhat}, ảnh VĐV: ${result.anhVdv}\n` +
          `- Cán bộ đoàn: ${result.canBo}, ảnh cán bộ: ${result.anhCanBo}\n` +
          `- Đăng ký thêm: ${result.dangKyNoiDung}\n` +
          `- Bỏ qua: ${result.boQua}` +
          (missingImages.length
            ? `\nCó ${missingImages.length} ảnh hoặc logo chưa tải được. Dữ liệu đã nhập. Xem chi tiết bên dưới.`
            : "") +
          warningText +
          refreshNote,
      );
    } catch (error) {
      window.alert(
        error instanceof Error
          ? `Import thất bại: ${error.message}`
          : "Import thất bại",
      );
    } finally {
      setImporting(false);
    }
  };

  const activeTeam =
    filterTeamId === "all" ? null : teams.find((t) => t.id === filterTeamId);
  const registeredAthletes = athletes.filter(
    (a) => a.eventIds.length > 0,
  ).length;
  const totalRegistrations = athletes.reduce(
    (sum, athlete) => sum + athlete.eventIds.length,
    0,
  );

  if (loading) {
    return (
      <div className={styles.page}>
        <p className={styles.hint}>Đang tải dữ liệu...</p>
      </div>
    );
  }
  if (loadError) {
    return (
      <div className={styles.page}>
        <p className={styles.hint}>{loadError}</p>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      {coQuyenSua && (
        <input
          ref={picker}
          type="file"
          hidden
          accept={acceptPhoto}
          onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = "";
            void changePhoto(file);
          }}
        />
      )}
      {uploading && <p role="status">Đang tải ảnh lên…</p>}
      <header className={styles.pageHeader}>
        <div className={styles.pageIntro}>
          <span className={styles.pageEyebrow}>Quản lý lực lượng tham dự</span>
          <h1 className={styles.title}>Đoàn & vận động viên</h1>
          <p className={styles.pageSubtitle}>
            Theo dõi đoàn tham dự, hồ sơ VĐV và các nội dung đã đăng ký trong
            một màn hình.
          </p>
        </div>

        <div className={styles.headerActions}>
          <button
            className={styles.btnGhost}
            onClick={() => window.open("/dashboard/in-the-vdv", "_blank")}>
            <FileDown size={17} /> In thẻ VĐV
          </button>
          <button
            className={styles.btnGhost}
            onClick={() =>
              window.open("/dashboard/in-the-can-bo-doan", "_blank")
            }>
            <FileDown size={17} /> In thẻ Trưởng đoàn/HLV
          </button>
          {coQuyenSua && (
            <>
              <button
                type="button"
                className={styles.btnGhost}
                disabled={importing}
                onClick={() => setShowImportModal(true)}>
                <FileSpreadsheet size={17} />
                {importing ? "Đang import..." : "Import Excel"}
              </button>
              <button className={styles.btnPrimary} onClick={openAddAthlete}>
                <Plus size={17} /> Thêm VĐV
              </button>
            </>
          )}
        </div>
      </header>

      {imageWarnings.length > 0 && (
        <details open>
          <summary>
            Đã nhập dữ liệu · {imageWarnings.length} ảnh hoặc logo cần kiểm tra
          </summary>
          <p>
            Bạn có thể bổ sung ảnh sau. Đơn vị đã có logo sẽ giữ logo hiện tại
            nếu link mới bị lỗi.
          </p>
          <ul>
            {imageWarnings.map((message, i) => (
              <li key={i}>{message}</li>
            ))}
          </ul>
        </details>
      )}

      <section className={styles.summaryGrid} aria-label="Tổng quan">
        <div className={styles.summaryCard}>
          <span className={styles.summaryIcon}>
            <UsersRound size={20} />
          </span>
          <div>
            <strong>{teams.length}</strong>
            <span>Đoàn tham dự</span>
          </div>
        </div>
        <div className={styles.summaryCard}>
          <span className={styles.summaryIcon}>
            <UserRound size={20} />
          </span>
          <div>
            <strong>{athletes.length}</strong>
            <span>Vận động viên</span>
          </div>
        </div>
        <div className={styles.summaryCard}>
          <span className={styles.summaryIcon}>
            <ClipboardList size={20} />
          </span>
          <div>
            <strong>{totalRegistrations}</strong>
            <span>Lượt đăng ký nội dung</span>
          </div>
        </div>
        <div className={styles.summaryCard}>
          <span className={styles.summaryIcon}>
            <ClipboardList size={20} />
          </span>
          <div>
            <strong>{registeredAthletes}</strong>
            <span>VĐV đã có nội dung</span>
          </div>
        </div>
      </section>

      <section className={styles.teamsCard}>
        <div className={styles.teamsHeader}>
          <div>
            <div className={styles.sectionTitleRow}>
              <h2 className={styles.teamsTitle}>Đoàn tham dự</h2>
              <span className={styles.teamsCount}>{teams.length} đoàn</span>
            </div>
            <p className={styles.sectionNote}>
              Bấm vào một đoàn để lọc nhanh danh sách VĐV bên dưới.
            </p>
          </div>
          {coQuyenSua && (
            <button className={styles.btnGhost} onClick={openAddTeam}>
              <Plus size={16} /> Thêm đoàn
            </button>
          )}
        </div>

        <div className={styles.teamsList}>
          {teams.map((t) => (
            <div
              key={t.id}
              className={`${styles.teamChip} ${
                filterTeamId === t.id ? styles.teamChipActive : ""
              }`}>
              {photoButton(
                "teams",
                t.id,
                t.ten,
                <span className={styles.teamInitial} aria-hidden="true">
                  {t.logoUrl ? (
                    <img className={styles.teamLogo} src={t.logoUrl} alt="" />
                  ) : (
                    t.ten.trim().charAt(0).toUpperCase()
                  )}
                </span>,
              )}
              <button
                type="button"
                className={styles.teamChipMain}
                onClick={() => toggleTeamFilter(t.id)}
                title="Bấm để lọc VĐV theo đoàn này">
                <span className={styles.teamChipText}>
                  <span className={styles.teamChipName}>{t.ten}</span>
                  <span className={styles.teamChipCount}>{t.soVdv} VĐV</span>
                </span>
              </button>
              {coQuyenSua && (
                <div className={styles.teamChipActions}>
                  <button
                    type="button"
                    className={styles.teamChipEdit}
                    onClick={() => openEditTeam(t)}
                    aria-label={`Sửa tên đoàn ${t.ten}`}
                    title="Sửa tên đoàn">
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    className={styles.teamChipDelete}
                    onClick={() => deleteTeam(t)}
                    aria-label={`Xóa đoàn ${t.ten}`}
                    title="Xóa đoàn">
                    <Trash2 size={14} />
                  </button>
                </div>
              )}
            </div>
          ))}
          {teams.length === 0 && (
            <div className={styles.teamsEmpty}>
              <UsersRound size={22} />
              <span>Chưa có đoàn nào</span>
            </div>
          )}
        </div>
      </section>

      <section className={styles.athleteSection}>
        <div className={styles.athleteSectionHead}>
          <div>
            <div className={styles.sectionTitleRow}>
              <h2>Danh sách vận động viên</h2>
              <span className={styles.resultBadge}>{filtered.length} VĐV</span>
            </div>
            <p className={styles.sectionNote}>
              {activeTeam
                ? `Đang lọc theo đoàn ${activeTeam.ten}.`
                : "Tìm theo tên, năm sinh, đơn vị hoặc nội dung đăng ký."}
            </p>
          </div>
          {activeTeam && (
            <button
              type="button"
              className={styles.clearTeamBtn}
              onClick={() => {
                setFilterTeamId("all");
                setPage(1);
              }}>
              <X size={15} /> Bỏ lọc đoàn
            </button>
          )}
        </div>

        <div className={styles.filters}>
          <label className={styles.searchBox}>
            <Search size={18} />
            <input
              placeholder="Tìm VĐV, năm sinh, nhóm tuổi, đơn vị, nội dung..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              aria-label="Tìm vận động viên"
            />
            {search && (
              <button
                type="button"
                className={styles.searchClear}
                onClick={() => {
                  setSearch("");
                  setPage(1);
                }}
                aria-label="Xóa từ khóa tìm kiếm">
                <X size={15} />
              </button>
            )}
          </label>
          <select
            className={styles.teamFilter}
            value={filterTeamId}
            onChange={(e) => {
              setFilterTeamId(e.target.value);
              setPage(1);
            }}>
            <option value="all">Tất cả đoàn</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.ten}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.card}>
          <div className={styles.tableScroll}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Vận động viên</th>
                  <th>Thông tin</th>
                  <th>Đoàn</th>
                  <th>Nội dung đăng ký</th>
                  <th className={styles.actionHead}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <div className={styles.athleteIdentity}>
                        {photoButton(
                          "athletes",
                          a.id,
                          a.hoTen,
                          <AthleteAvatar
                            name={a.hoTen}
                            photoUrl={a.anhDaiDien}
                            fallbackUrl={defaultPortrait(a.gioiTinh)}
                            size={72}
                          />,
                        )}
                        <div>
                          <strong className={styles.athleteName}>
                            {a.hoTen}
                          </strong>
                          <span className={styles.athleteYear}>
                            Sinh năm {a.namSinh}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className={styles.metaBadges}>
                        <span
                          className={`${styles.metaBadge} ${
                            a.gioiTinh === "nam"
                              ? styles.genderMale
                              : styles.genderFemale
                          }`}>
                          {a.gioiTinh === "nam" ? "Nam" : "Nữ"}
                        </span>
                        <span className={styles.metaBadge}>
                          Nhóm {formatNhomTuoi(a.nhomTuoi)}
                        </span>
                      </div>
                    </td>
                    <td>
                      <button
                        type="button"
                        className={styles.teamLink}
                        onClick={() => toggleTeamFilter(a.teamId)}
                        title="Lọc theo đoàn này">
                        {teamName(a.teamId)}
                      </button>
                    </td>
                    <td>
                      {a.eventIds.length > 0 ? (
                        <div className={styles.noiDungList}>
                          {a.eventIds.map((eid) => (
                            <span key={eid} className={styles.noiDungChip}>
                              {eventName(eid)}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className={styles.noEvent}>Chưa đăng ký</span>
                      )}
                    </td>
                    <td className={styles.rowActions}>
                      {coQuyenSua ? (
                        <>
                          <button
                            className={styles.editAction}
                            onClick={() => openEditAthlete(a)}
                            title={`Sửa ${a.hoTen}`}>
                            <Pencil size={15} />
                            <span>Sửa</span>
                          </button>
                          <button
                            onClick={() => deleteAthlete(a)}
                            className={styles.deleteAction}
                            title={`Xóa ${a.hoTen}`}>
                            <Trash2 size={15} />
                            <span>Xóa</span>
                          </button>
                        </>
                      ) : (
                        <span className={styles.readOnlyText}>Chỉ xem</span>
                      )}
                    </td>
                  </tr>
                ))}
                {pageItems.length === 0 && (
                  <tr>
                    <td colSpan={5} className={styles.empty}>
                      <div className={styles.emptyState}>
                        <Search size={24} />
                        <strong>Không có VĐV phù hợp</strong>
                        <span>Thử đổi từ khóa hoặc bỏ bộ lọc đoàn.</span>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className={styles.pagination}>
            <span>
              Hiển thị {pageItems.length ? (page - 1) * PAGE_SIZE + 1 : 0}–
              {(page - 1) * PAGE_SIZE + pageItems.length} của {filtered.length}
            </span>
            <div className={styles.pageBtns}>
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                aria-label="Trang trước">
                ‹
              </button>
              <span>
                Trang <strong>{page}</strong> / {totalPages}
              </span>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                aria-label="Trang sau">
                ›
              </button>
            </div>
          </div>
        </div>
      </section>
      {showAddTeam && (
        <Modal
          title={editingTeamId ? "Sửa tên đoàn" : "Thêm đoàn"}
          onClose={() => setShowAddTeam(false)}>
          <form onSubmit={submitTeam} className={styles.modalForm}>
            <label className={styles.field}>
              <span>Tên đoàn</span>
              <input
                value={teamNameInput}
                onChange={(e) => setTeamNameInput(e.target.value)}
                autoFocus
                required
              />
            </label>
            <label className={styles.field}>
              <span>Logo đoàn (JPG, PNG, WebP · tối đa 5 MB)</span>
              <input
                type="file"
                accept={acceptPhoto}
                onChange={(e) => {
                  const file = e.currentTarget.files?.[0];
                  if (file && file.size > 5 * 1024 * 1024) {
                    window.alert("Ảnh vượt quá 5 MB.");
                    e.currentTarget.value = "";
                    setFormPhoto(null);
                  } else setFormPhoto(file ?? null);
                }}
              />
            </label>
            <button
              type="submit"
              className={styles.btnPrimary}
              disabled={submittingTeam}>
              {submittingTeam ? "Đang lưu..." : editingTeamId ? "Lưu" : "Thêm"}
            </button>
          </form>
        </Modal>
      )}

      {showAddAthlete && (
        <Modal
          title={editingId ? "Sửa VĐV" : "Thêm VĐV"}
          onClose={() => setShowAddAthlete(false)}
          size="lg">
          <form onSubmit={submitAthlete} className={styles.modalForm}>
            <label className={styles.field}>
              <span>Họ tên</span>
              <input
                value={athleteForm.hoTen}
                onChange={(e) =>
                  setAthleteForm({ ...athleteForm, hoTen: e.target.value })
                }
                required
              />
            </label>
            <label className={styles.field}>
              <span>Năm sinh</span>
              <input
                type="number"
                min={1970}
                max={CURRENT_YEAR}
                value={athleteForm.namSinh}
                onChange={(e) =>
                  setAthleteForm({
                    ...athleteForm,
                    namSinh: Number(e.target.value),
                  })
                }
                required
              />
            </label>
            <label className={styles.field}>
              <span>Giới tính</span>
              <select
                value={athleteForm.gioiTinh}
                onChange={(e) =>
                  setAthleteForm({
                    ...athleteForm,
                    gioiTinh: e.target.value as GioiTinh,
                  })
                }>
                <option value="nam">Nam</option>
                <option value="nu">Nữ</option>
              </select>
            </label>
            <label className={styles.field}>
              <span>Nhóm tuổi</span>
              <select
                value={athleteForm.nhomTuoi}
                onChange={(e) =>
                  setAthleteForm({
                    ...athleteForm,
                    nhomTuoi: Number(e.target.value),
                  })
                }>
                {NHOM_TUOI_OPTIONS.map((nt) => (
                  <option key={nt} value={nt}>
                    {formatNhomTuoi(nt)}
                  </option>
                ))}
              </select>
            </label>
            <label className={styles.field}>
              <span>Ảnh VĐV (JPG, PNG, WebP · tối đa 5 MB)</span>
              <input
                type="file"
                accept={acceptPhoto}
                onChange={(e) => {
                  const file = e.currentTarget.files?.[0];
                  if (file && file.size > 5 * 1024 * 1024) {
                    window.alert("Ảnh vượt quá 5 MB.");
                    e.currentTarget.value = "";
                    setFormPhoto(null);
                  } else setFormPhoto(file ?? null);
                }}
              />
            </label>
            {editingId && athleteForm.anhDaiDien && !formPhoto && (
              <button
                type="button"
                className={styles.btnGhost}
                onClick={() =>
                  setAthleteForm((prev) => ({ ...prev, anhDaiDien: null }))
                }>
                Gỡ ảnh hiện tại khi lưu
              </button>
            )}
            <label className={styles.field}>
              <span>Đoàn</span>
              <select
                value={athleteForm.teamId}
                onChange={(e) =>
                  setAthleteForm({ ...athleteForm, teamId: e.target.value })
                }
                required>
                <option value="" disabled>
                  Chọn đoàn
                </option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.ten}
                  </option>
                ))}
              </select>
            </label>
            <label className={styles.field}>
              <span>Nội dung đăng ký</span>
              <div className={styles.eventPicker}>
                {events.map((ev) => (
                  <label key={ev.id} className={styles.eventCheckItem}>
                    <input
                      type="checkbox"
                      checked={athleteForm.eventIds.includes(ev.id)}
                      onChange={() => toggleEventIdInForm(ev.id)}
                    />
                    <span>{ev.ten}</span>
                    <span className={styles.eventCheckMeta}>
                      {formatEventNhomTuoi(ev.nhomTuoi)}
                    </span>
                  </label>
                ))}
              </div>
            </label>
            <button
              type="submit"
              className={styles.btnPrimary}
              disabled={submittingAthlete}>
              {submittingAthlete ? "Đang lưu..." : editingId ? "Lưu" : "Thêm"}
            </button>
          </form>
        </Modal>
      )}

      {showImportModal && (
        <ImportExcelModal
          existingTeamNames={teams.map((team) => team.ten)}
          events={events}
          existingAthletes={athletes.map((a) => ({
            hoTen: a.hoTen,
            namSinh: a.namSinh,
            donVi: teams.find((t) => t.id === a.teamId)?.ten ?? "",
          }))}
          importing={importing}
          onClose={() => !importing && setShowImportModal(false)}
          onConfirm={handleImportConfirm}
        />
      )}

      {importing && (
        <div className={styles.importingOverlay}>
          Đang import, vui lòng đợi...
        </div>
      )}
    </div>
  );
}
