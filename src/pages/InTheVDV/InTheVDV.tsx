import AthleteAvatar from "../../components/AthleteAvatar/AthleteAvatar";
import { defaultPortrait } from "../../lib/utils/portrait";
import { useEffect, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";
import type { AthleteRecord } from "../../types";
import { apiGet } from "../../lib/api/api";
import theVdvBg from "../../assets/the-vdv.jpg";
import FittedName from "../../components/FittedName/FittedName";
import sharedStyles from "../../styles/theCard.module.scss";
import styles from "./InTheVDV.module.scss";
import CardPrintControls from "../../components/CardPrinting/CardPrintControls";
import { useCardBranding } from "../../components/CardPrinting/useCardBranding";

interface TeamLite {
  id: string;
  ten: string;
}

// "Nhóm 1"/"Nhóm 2"... — đúng cách DoanVaVDV đang hiện nhóm tuổi, để
// khớp với chữ "Lứa tuổi:" đã in sẵn trên thẻ.
function formatNhom(n: number) {
  return `Nhóm ${n}`;
}

export default function InTheVDV() {
  const [athletes, setAthletes] = useState<AthleteRecord[]>([]);
  const [teams, setTeams] = useState<TeamLite[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const { tieuDeThe, logos } = useCardBranding();

  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  useEffect(() => {
    Promise.all([
      apiGet<AthleteRecord[]>("/dashboard/athletes"),
      apiGet<TeamLite[]>("/dashboard/teams"),
    ])
      .then(([athletesData, teamsData]) => {
        setAthletes(athletesData);
        setTeams(teamsData);
      })
      .catch(() => setLoadError("Không tải được dữ liệu — kiểm tra backend đã chạy chưa"))
      .finally(() => setLoading(false));
  }, []);

  const teamNameOf = useMemo(() => {
    const map = new Map(teams.map((t) => [t.id, t.ten]));
    return (teamId: string) => map.get(teamId) ?? "—";
  }, [teams]);

  // Xếp theo đơn vị rồi tên — để in xong chia chồng thẻ theo từng đoàn
  // luôn, khỏi phải lọc lại bằng tay.
  const sorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...athletes]
      .filter((a) => !q || a.hoTen.toLowerCase().includes(q))
      .sort(
        (a, b) =>
          teamNameOf(a.teamId).localeCompare(teamNameOf(b.teamId), "vi") ||
          a.hoTen.localeCompare(b.hoTen, "vi"),
      );
  }, [athletes, search, teamNameOf]);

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
        <div className={sharedStyles.searchBox}>
          <Search size={14} />
          <input
            placeholder="Tìm theo tên VĐV..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <CardPrintControls
          sorted={sorted}
          cardRefs={cardRefs}
          filename="the-vdv.pdf"
          background={theVdvBg}
        />
      </div>

      {sorted.length === 0 && <p className={sharedStyles.hint}>Không có VĐV nào khớp.</p>}

      <div className={sharedStyles.cardGrid}>
        {sorted.map((a) => (
          <div key={a.id} className={sharedStyles.cardWrap}>
            <div
              ref={(el) => {
                if (el) cardRefs.current.set(a.id, el);
              }}
              className={sharedStyles.card}
            >
              <img src={theVdvBg} alt="" className={sharedStyles.cardBg} />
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
                <AthleteAvatar
                  name={a.hoTen}
                  photoUrl={a.anhDaiDien}
                  fallbackUrl={defaultPortrait(a.gioiTinh)}
                  fill
                />
              </div>
              <FittedName
                name={a.hoTen}
                className={`${sharedStyles.field} ${styles.fieldHoTen}`}
              />
              <div className={`${sharedStyles.field} ${styles.fieldNhomTuoi}`}>
                {formatNhom(a.nhomTuoi)}
              </div>
              <FittedName
                name={teamNameOf(a.teamId)}
                className={`${sharedStyles.field} ${styles.fieldDonVi}`}
              />
            </div>
            <p className={sharedStyles.cardCaption}>{a.hoTen}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
