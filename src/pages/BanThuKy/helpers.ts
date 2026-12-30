import { Swords, BicepsFlexed, Users } from "lucide-react";
import type { NumberedMatch } from "../../lib/domain/bracket";
import type { PerformanceOrderWire } from "../../lib/api/performanceOrderApi";
import { compareNhomTuoi } from "../../lib/utils/nhomTuoi";
import type { AthleteRecord, CompetitionEvent, LiveMatchState, LyDoKetThuc, Match } from "../../types";
import type { LyDoKetThucQuyen } from "../../types/liveQuyen";
import { serverNow } from "../../lib/realtime/serverClock";
import type { QuyenItem } from "./types";
import type { QuyenJudgeScoreWire } from "../../lib/api/quyenJudgeScoreApi";

export const LY_DO_OPTIONS: { value: LyDoKetThuc; label: string }[] = [
  { value: "thang_diem", label: "Thắng điểm" },
  { value: "diem_vang", label: "Điểm vàng" },
  { value: "boc_tham", label: "Bốc thăm" },
  { value: "can_hang_can", label: "Cân hạng cân" },
  { value: "bo_cuoc", label: "Bỏ cuộc" },
  { value: "xu_thua_canh_cao", label: "Xử thua do đủ 3 cảnh cáo" },
  { value: "cach_biet_10_diem", label: "Thắng cách biệt 10 điểm" },
  { value: "khong_tro_lai_sau_y_te", label: "Xử thua do không trở lại sau 60s y tế" },
  { value: "qua_so_lan_goi_y_te", label: "Xử thua do quá số lần gọi y tế" },
];

// Hai lý do này không nằm trong danh sách chọn: một cái có nút riêng, một cái do máy chủ tự ghi.
export function nhanLyDo(lyDo: LyDoKetThuc | undefined): string {
  if (lyDo === "hai_ben_bi_loai") return "Cả hai bị loại hoặc bỏ cuộc";
  if (lyDo === "khong_co_doi_thu") return "Không có đối thủ";
  return LY_DO_OPTIONS.find((o) => o.value === lyDo)?.label ?? lyDo ?? "—";
}

export const LY_DO_KET_THUC_QUYEN_OPTIONS: {
  value: LyDoKetThucQuyen;
  label: string;
}[] = [
  { value: "hoan_thanh", label: "Hoàn thành bình thường" },
  { value: "quen_bai", label: "Quên bài" },
  { value: "dung_bai", label: "Dừng bài giữa chừng" },
  { value: "roi_vu_khi", label: "Rơi vũ khí" },
  { value: "chan_thuong", label: "Chấn thương" },
  { value: "loi_may", label: "Mất điện / lỗi máy" },
];
export const LY_DO_KET_THUC_QUYEN_LABEL: Record<LyDoKetThucQuyen, string> =
  Object.fromEntries(
    LY_DO_KET_THUC_QUYEN_OPTIONS.map((o) => [o.value, o.label]),
  ) as Record<LyDoKetThucQuyen, string>;

export const DEFAULT_TONG_SO_HIEP = 2;
export const DEFAULT_THOI_GIAN_HIEP = 60;
export const DEFAULT_THOI_GIAN_NGHI = 30;
const DEFAULT_SO_TRONG_TAI = 5;

export function quyenKeyOf(
  eventId: string,
  athleteId: string | null,
  teamId: string | null,
): string {
  return `${eventId}::${athleteId ?? ""}::${teamId ?? ""}`;
}

export function scoreMatchesQuyenItem(
  s: QuyenJudgeScoreWire,
  item: Pick<QuyenItem, "event" | "athleteId" | "teamId">,
): boolean {
  return (
    s.eventId === item.event.id &&
    s.athleteId === item.athleteId &&
    s.teamId === item.teamId
  );
}

export function makeLiveState(
  courtId: string,
  eventTen: string,
  match: Match,
  tenDo: string,
  donViDo: string,
  anhDo: string | null,
  tenXanh: string,
  donViXanh: string,
  anhXanh: string | null,
  // Cài đặt riêng của sân này (số hiệp, thời gian hiệp/nghỉ) — đọc từ
  // /court-settings/{courtId}, đã lưu từ lần BTK chỉnh trước đó cho
  // ĐÚNG sân này (xem đúng comment ở Model CourtSettings.cs backend).
  // Bỏ trống thì dùng mặc định cứng như trước — chỉ xảy ra nếu sân đó
  // CHƯA TỪNG có cài đặt lưu nào (backend cũng tự trả về đúng bộ mặc
  // định này nếu chưa có, nên trong thực tế hầu như luôn có giá trị).
  caiDatSan?: {
    tongSoHiep: number;
    thoiGianHiepGiay: number;
    thoiGianNghiGiay: number;
  },
): LiveMatchState {
  const tongSoHiep = caiDatSan?.tongSoHiep ?? DEFAULT_TONG_SO_HIEP;
  const thoiGianHiepGiay = caiDatSan?.thoiGianHiepGiay ?? DEFAULT_THOI_GIAN_HIEP;
  const thoiGianNghiGiay = caiDatSan?.thoiGianNghiGiay ?? DEFAULT_THOI_GIAN_NGHI;
  return {
    matchId: match.id,
    courtId,
    tenNoiDung: eventTen,
    vong: match.vong,
    tenDo,
    donViDo,
    anhDo,
    tenXanh,
    donViXanh,
    anhXanh,
    trangThai: "cho_bat_dau",
    hiepHienTai: 0,
    tongSoHiep,
    thoiGianHiepGiay,
    thoiGianNghiGiay,
    thoiGianConLaiGiay: thoiGianHiepGiay,
    capNhatDongHoLuc: serverNow(),
    hetHiepLuc: 0,
    soTrongTaiCanCo: DEFAULT_SO_TRONG_TAI,
    diemChinhThucDo: 0,
    diemChinhThucXanh: 0,
    diemDaChinhTay: false,
    nhacNhoDo: 0,
    nhacNhoXanh: 0,
    soCanhCaoDo: 0,
    soCanhCaoXanh: 0,
    soCanhCaoHiepDo: 0,
    soCanhCaoHiepXanh: 0,
    dangGoiYTe: null,
    yTeBatDauLuc: 0,
    soLanYTeDo: 0,
    soLanYTeXanh: 0,
    soLanYTeHiepDo: 0,
    soLanYTeHiepXanh: 0,
    nguoiThang: null,
    capNhatLuc: Date.now(),
  };
}

export const TABS = [
  { id: "lich_dk", label: "Lịch thi đấu đối kháng", icon: Swords },
  { id: "lich_quyen", label: "Lịch thi đấu quyền", icon: BicepsFlexed },
  { id: "dieu_hanh_dk", label: "Điều hành đối kháng", icon: Swords },
  { id: "dieu_hanh_quyen", label: "Điều hành quyền", icon: BicepsFlexed },
  { id: "trong_tai", label: "Trọng tài", icon: Users },
] as const;
export type TabId = (typeof TABS)[number]["id"];


// Không lưu thêm một bản sao lịch theo đội/cá nhân trong React state.
export function buildQuyenSchedule(
  events: CompetitionEvent[], orders: PerformanceOrderWire[],
  athletes: Map<string, AthleteRecord>, teams: Map<string, string>,
): QuyenItem[] {
  const byEvent = new Map<string, PerformanceOrderWire[]>();
  for (const order of orders) {
    const list = byEvent.get(order.eventId) ?? [];
    list.push(order);
    byEvent.set(order.eventId, list);
  }
  const members = new Map<string, AthleteRecord[]>();
  for (const athlete of athletes.values()) {
    for (const id of new Set(athlete.eventIds)) {
      const key = id + "/" + athlete.teamId;
      const list = members.get(key) ?? [];
      list.push(athlete);
      members.set(key, list);
    }
  }

  const schedule: QuyenItem[] = [];
  const performances = events.filter(e => e.loai === "quyen")
    .sort((a, b) => compareNhomTuoi(a.nhomTuoi, b.nhomTuoi));
  for (const event of performances) {
    const entries = byEvent.get(event.id) ?? [];
    for (const order of entries.sort((a, b) => a.thuTu - b.thuTu)) {
      const so = schedule.length + 1;
      if (event.hinhThucThi === "doi") {
        if (!order.teamId) continue;
        const teamId = order.teamId;
        const team = members.get(event.id + "/" + teamId) ?? [];
        schedule.push({
          so, event, teamId, athleteId: null, isTeam: true,
          label: `Đội ${teams.get(teamId) ?? "—"}`, sub: `${team.length} VĐV`,
          thanhVien: team.map(a => ({
            hoTen: a.hoTen, gioiTinh: a.gioiTinh, anhDaiDien: a.anhDaiDien ?? null,
          })),
        });
      } else {
        const a = order.athleteId ? athletes.get(order.athleteId) : undefined;
        if (!a) continue;
        schedule.push({
          so, event, athleteId: a.id, teamId: null, isTeam: false,
          label: a.hoTen, sub: `${a.namSinh} - ${teams.get(a.teamId) ?? ""}`,
        });
      }
    }
  }
  return schedule;
}

// Người thắng và lý do đang có hiệu lực của trận, và chúng có khác lúc trận vừa dừng không.
export function ketQuaXemLai(match: Match, saved: LiveMatchState) {
  const nguoiThang: "do" | "xanh" | null = !match.nguoiThangId
    ? null
    : match.nguoiThangId === match.athleteRedId ? "do" : "xanh";
  const lyDo = match.lyDoKetThuc;
  return {
    nguoiThang,
    lyDo,
    daSua: nguoiThang !== (saved.nguoiThang ?? null) || lyDo !== (saved.lyDoKetThuc ?? "thang_diem"),
  };
}

// Sau khi thi xong một trận trên sân thì đi tiếp từ số đó. Vừa mở trang thì lấy trận
// chưa thi đầu tiên của phần sân. Không dựa vào số trận lớn nhất đã có kết quả, vì trận
// chốt nhanh khi VĐV bỏ cuộc có thể nằm tận cuối lịch.
export function nextCourtMatch(
  numbered: NumberedMatch[], courts: { id: string }[], courtId: string, lastFinished: number | null,
): NumberedMatch | undefined {
  const index = courts.findIndex(c => c.id === courtId);
  const assigned = (so: number) => index < 0 || (so - 1) % courts.length === index;
  return numbered.find(({ match, so }) =>
    match.trangThai === "cho_thi" && match.athleteRedId && match.athleteBlueId &&
    (lastFinished != null ? so > lastFinished : assigned(so)),
  );
}
