import type { Athlete, CompetitionEvent, Match } from '../../types';
import { compareNhomTuoi } from '../utils/nhomTuoi';
import { generateGuid } from '../utils/guid';

// Đặt tên vòng theo khoảng cách THẬT tới chung kết — không theo số trận
// trong vòng nữa. 0 bước = Chung kết, 1 = Bán kết, 2 = Tứ kết, xa hơn
// thì theo số người thi đấu ở vòng đó (2^(khoảng cách + 1)).
function tenVong(distance: number): string {
  if (distance === 0) return 'Chung kết';
  if (distance === 1) return 'Bán kết';
  if (distance === 2) return 'Tứ kết';
  return `Vòng ${2 ** (distance + 1)}`;
}

export function shuffleArray<T>(arr: T[]): T[] {
  const shuffled = [...arr];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

type Entrant =
  | { kind: 'athlete'; athleteId: string }
  | { kind: 'pending'; matchId: string };

// Vị trí từ chung kết đến trận này. Nhánh đỏ đứng trước xanh như lúc tạo sơ đồ.
// Dữ liệu cũ có thể thiếu màu, khi đó dùng mã trận để phân biệt các vị trí trùng.
function bracketPath(match: Match, byId: Map<string, Match>): string | null {
  const visited = new Set<string>();
  let path = '';
  let current = match;
  while (current.nextMatchId) {
    if (visited.has(current.id)) return null;
    visited.add(current.id);
    path = (current.nextMatchSlot === 'do' ? '0' : current.nextMatchSlot === 'xanh' ? '1' : '2') + path;
    const next = byId.get(current.nextMatchId);
    if (!next) return null;
    current = next;
  }
  return path;
}

export function distanceFromFinal(match: Match, matchesInEvent: Match[]): number {
  return bracketPath(match, new Map(matchesInEvent.map(m => [m.id, m])))?.length ?? -1;
}

// Chấm 1 cặp nhánh gặp nhau ở vòng chính. Mỗi nhánh là 1 VĐV được miễn vòng
// sơ bộ, hoặc 2 VĐV phải đấu sơ bộ với nhau. Điểm phạt càng thấp càng tốt:
//   1000 — chắc chắn cùng đơn vị ngay trận đầu tiên.
//   1    — VĐV được miễn CÓ THỂ gặp người cùng đơn vị vừa thắng sơ bộ.
function phatCungDonVi(trai: Athlete[], phai: Athlete[]): number {
  const cung = (a: Athlete, b: Athlete) => !!a.teamId && a.teamId === b.teamId;
  let phat = 0;
  for (const nhanh of [trai, phai]) {
    if (nhanh.length === 2 && cung(nhanh[0], nhanh[1])) phat += 1000;
  }
  if (trai.length === 1 && phai.length === 1) {
    if (cung(trai[0], phai[0])) phat += 1000;
  } else if (trai.length !== phai.length) {
    for (const a of trai) for (const b of phai) if (cung(a, b)) phat += 1;
  }
  return phat;
}

/**
 * Xếp ngẫu nhiên VĐV vào các nhánh (kichThuoc[i] = 1 hoặc 2 người), rồi đổi
 * chỗ từng đôi để người cùng đơn vị không gặp nhau ở trận đầu tiên.
 *
 * Ai được miễn sơ bộ được bốc ngẫu nhiên TRƯỚC, sau đó ưu tiên chỉ đổi chỗ
 * trong cùng nhóm (miễn với miễn, sơ bộ với sơ bộ) để suất miễn không lệch
 * về đơn vị đông người. Chỉ đổi chéo 2 nhóm khi không còn cách nào khác để
 * bỏ 1 trận chắc chắn cùng đơn vị.
 *
 * Chỉ đổi khi giảm được điểm phạt nên luôn dừng. Khi không đổi được nữa thì
 * số trận cùng đơn vị còn lại là ít nhất có thể với sơ đồ đó (VD 1 đơn vị
 * chiếm quá nửa số VĐV) — vẫn bốc thăm được, không báo lỗi.
 */
function xepNhanhTachDonVi(athletes: Athlete[], kichThuoc: number[]): Athlete[][] {
  const hang = shuffleArray(athletes);
  const soNguoiSoBo = kichThuoc.filter((so) => so === 2).length * 2;
  const nhomSoBo = hang.slice(0, soNguoiSoBo);
  const nhomMien = hang.slice(soNguoiSoBo);

  let totNhat: Athlete[][] = [];
  let phatThapNhat = Infinity;

  // Xếp lại vài lần để giảm thêm các cặp chỉ "có thể" gặp nhau.
  for (let lan = 0; lan < 10 && phatThapNhat > 0; lan++) {
    const soBo = shuffleArray(nhomSoBo);
    const mien = shuffleArray(nhomMien);
    const nhanh = kichThuoc.map((so) => (so === 2 ? soBo : mien).splice(0, so));
    const phatCuaCap = (cap: number) => phatCungDonVi(nhanh[cap * 2], nhanh[cap * 2 + 1]);
    const ghe = shuffleArray(
      nhanh.flatMap((nguoi, n) => nguoi.map((_, viTri) => ({ n, viTri, cap: Math.floor(n / 2) }))),
    );

    // Đổi chỗ 1 đôi nếu giảm được phạt. Trả về false khi không còn đôi nào.
    const doiMotLuot = (choDoiCheo: boolean): boolean => {
      for (const a of ghe) {
        for (const b of ghe) {
          const doiCheo = nhanh[a.n].length !== nhanh[b.n].length;
          if (a.n === b.n || doiCheo !== choDoiCheo) continue;
          const tinh = () => phatCuaCap(a.cap) + (a.cap === b.cap ? 0 : phatCuaCap(b.cap));
          const doiCho = () => {
            const tam = nhanh[a.n][a.viTri];
            nhanh[a.n][a.viTri] = nhanh[b.n][b.viTri];
            nhanh[b.n][b.viTri] = tam;
          };
          const truoc = tinh();
          if (truoc === 0) continue;
          doiCho();
          // Đổi chéo phải bỏ được hẳn 1 trận chắc chắn cùng đơn vị (1000).
          if (truoc - tinh() > (choDoiCheo ? 500 : 0)) return true;
          doiCho();
        }
      }
      return false;
    };
    while (doiMotLuot(false) || doiMotLuot(true));

    let phat = 0;
    for (let cap = 0; cap < nhanh.length / 2; cap++) phat += phatCuaCap(cap);
    if (phat < phatThapNhat) {
      phatThapNhat = phat;
      totNhat = nhanh;
    }
  }
  return totNhat;
}

/**
 * Sinh bracket đúng theo sơ đồ Sigma: đưa số VĐV về lũy thừa 2 LỚN NHẤT
 * <= n bằng ĐÚNG 1 vòng sơ bộ duy nhất, không giãn bracket lên như trước.
 * Sau vòng sơ bộ, bracket sạch tuyệt đối — không còn ai miễn đấu thêm
 * vòng nào nữa, không ai phải đợi nhiều vòng liên tiếp.
 *
 * Hạn chế VĐV cùng đơn vị gặp nhau ở TRẬN ĐẦU TIÊN của mỗi người (xem
 * xepNhanhTachDonVi). Từ trận thứ hai trở đi thì không ràng buộc.
 *
 * Tên vòng KHÔNG còn gán "Sơ bộ" cứng cho vòng đầu nữa — toàn bộ cây
 * trận được dựng xong trước (giữ nguyên cấu trúc/nextMatchId như cũ),
 * rồi mới quét lại 1 lượt, đặt tên từng trận theo đúng khoảng cách thật
 * tới chung kết — để trận ngay trước bán kết luôn là tứ kết, bất kể n
 * lẻ hay có vòng sơ bộ hay không.
 */
export function generateBracket(athletes: Athlete[], eventId: string): Match[] {
  const n = athletes.length;
  if (n < 2) return [];

  let target = 1;
  while (target * 2 <= n) target *= 2; // lũy thừa 2 lớn nhất <= n, an toàn hơn Math.log2
  const soBoCount = n - target;

  // Mỗi nhánh của vòng chính: 2 = cặp đấu sơ bộ, 1 = được miễn sơ bộ.
  // Trộn vị trí để suất miễn rải ngẫu nhiên khắp sơ đồ.
  const kichThuoc = shuffleArray(
    Array.from({ length: target }, (_, i) => (i < soBoCount ? 2 : 1)),
  );

  const allMatches: Match[] = [];
  let entrants: Entrant[] = xepNhanhTachDonVi(athletes, kichThuoc).map((nhanh) => {
    if (nhanh.length === 1) return { kind: 'athlete', athleteId: nhanh[0].id };
    const m: Match = {
      id: generateGuid(),
      eventId,
      courtId: null,
      nextMatchId: null,
      nextMatchSlot: null,
      athleteRedId: nhanh[0].id,
      athleteBlueId: nhanh[1].id,
      vong: '', // gán thật ở bước cuối cùng, sau khi biết đủ cả cây trận
      trangThai: 'cho_thi',
    };
    allMatches.push(m);
    return { kind: 'pending', matchId: m.id };
  });

  // Từ đây bracket sạch — ghép tuần tự mỗi vòng tới khi còn 1 người, không còn khái niệm bye nữa
  while (entrants.length > 1) {
    const matchesInRound = entrants.length / 2;
    const roundMatches: Match[] = [];
    for (let i = 0; i < matchesInRound; i++) {
      const left = entrants[i * 2];
      const right = entrants[i * 2 + 1];
      const m: Match = {
        id: generateGuid(),
        eventId,
        courtId: null,
        nextMatchId: null,
        nextMatchSlot: null,
        athleteRedId: left.kind === 'athlete' ? left.athleteId : null,
        athleteBlueId: right.kind === 'athlete' ? right.athleteId : null,
        vong: '', // gán thật ở bước cuối cùng, sau khi biết đủ cả cây trận
        trangThai: 'cho_thi',
      };
      if (left.kind === 'pending') {
        const feeder = allMatches.find((x) => x.id === left.matchId)!;
        feeder.nextMatchId = m.id;
        feeder.nextMatchSlot = 'do';
      }
      if (right.kind === 'pending') {
        const feeder = allMatches.find((x) => x.id === right.matchId)!;
        feeder.nextMatchId = m.id;
        feeder.nextMatchSlot = 'xanh';
      }
      allMatches.push(m);
      roundMatches.push(m);
    }
    entrants = roundMatches.map((m) => ({ kind: 'pending', matchId: m.id }));
  }

  // Đặt tên vòng thật — chỉ làm được SAU khi đã dựng xong toàn bộ
  // nextMatchId, vì cần lần chuỗi tới chung kết mới biết khoảng cách.
  for (const m of allMatches) {
    m.vong = tenVong(distanceFromFinal(m, allMatches));
  }

  return allMatches;
}

export function groupByRound(matches: Match[]): Match[][] {
  const map = new Map<string, Match[]>();
  for (const m of matches) {
    if (!map.has(m.vong)) map.set(m.vong, []);
    map.get(m.vong)!.push(m);
  }

  // KHÔNG dựa vào thứ tự mảng đầu vào nữa — dữ liệu giờ có thể tới từ
  // database (không đảm bảo giữ nguyên thứ tự đã tạo ra ban đầu, khác hẳn
  // lúc còn nằm nguyên trong React state). Tự tính lại khoảng cách thật
  // tới chung kết cho từng nhóm, sắp xa nhất đứng trước.
  const distances = matches.map((m) => distanceFromFinal(m, matches));
  if (distances.includes(-1)) return [];
  const distanceById = new Map(matches.map((m, i) => [m.id, distances[i]]));
  const groups = Array.from(map.entries());
  groups.sort(([, matchesA], [, matchesB]) => {
    const distA = distanceById.get(matchesA[0].id)!;
    const distB = distanceById.get(matchesB[0].id)!;
    return distB - distA;
  });
  return groups.map(([, ms]) => ms);
}

/**
 * Đánh số THỨ TỰ TOÀN GIẢI cho mọi trận đối kháng (mọi nội dung, mọi vòng) —
 * dùng chung 1 nguồn cho cả tab "Lịch thi đấu" lẫn sơ đồ nhánh đấu từng nội
 * dung, để số trận không bao giờ lệch nhau giữa 2 nơi.
 *
 * TỪNG NHÓM TUỔI ĐI HẾT TRỌN VẸN rồi mới sang nhóm kế — đúng 4 tầng ưu
 * tiên, theo thứ tự:
 *   1. Nhóm tuổi nhỏ trước — hết SẠCH mọi trận của 1 nhóm tuổi (mọi vòng,
 *      mọi hạng cân) rồi mới bắt đầu nhóm tuổi kế tiếp.
 *   2. Cùng nhóm tuổi thì layer nhỏ trước (0 = vòng ngoài cùng của ĐÚNG
 *      bracket đó — TÍNH RIÊNG theo từng bracket, không so
 *      distanceFromFinal tuyệt đối giữa các bracket khác cỡ, để tứ kết
 *      của 1 bracket 8 người vẫn được coi ngang vòng ngoài cùng như vòng
 *      1/16 của bracket 32 người) — tức 32 → 16 → tứ kết → bán kết →
 *      chung kết theo đúng thứ tự tự nhiên.
 *   3. Cùng nhóm tuổi + cùng layer thì hạng cân nhỏ trước (so bằng số
 *      hangCan, không phải thứ tự khai báo).
 *   4. Cùng hạng cân thì phân biệt nội dung và vị trí nhánh theo các khóa
 *      cố định, để thứ tự dòng Firebird trả về không làm đổi số trận.
 *
 * Ràng buộc duy nhất khi chọn trận kế tiếp: 2 trận nuôi vào nó (nếu có)
 * phải đã được xếp số trước — đảm bảo trận nguồn luôn có số nhỏ hơn trận
 * nó nuôi vào. Không xét thời gian nghỉ ở bước này.
 */
export interface NumberedMatch {
  event: CompetitionEvent;
  match: Match;
  so: number;
}

export function numberDoiKhangMatches(
  events: CompetitionEvent[],
  bracketsByEvent: Record<string, Match[]>,
): NumberedMatch[] {
  interface Item {
    event: CompetitionEvent;
    match: Match;
    layer: number;
    path: string;
  }

  const allItems: Item[] = events
    .filter((e) => e.loai === 'doi_khang')
    .flatMap((e) => {
      const matches = bracketsByEvent[e.id];
      if (!matches || matches.length === 0) return [];
      const byId = new Map(matches.map(m => [m.id, m]));
      const paths = matches.map(m => bracketPath(m, byId));
      if (paths.includes(null)) return [];
      const maxDist = Math.max(...paths.map(path => path!.length));
      return matches.map((match, i) => ({
        event: e, match, path: paths[i]!, layer: maxDist - paths[i]!.length,
      }));
    });

  // Mỗi trận nguồn có layer nhỏ hơn trận kế tiếp đúng 1, nên luôn được xếp trước.
  const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
  allItems.sort((a, b) =>
    compareNhomTuoi(a.event.nhomTuoi, b.event.nhomTuoi) ||
    a.layer - b.layer ||
    (a.event.hangCan ?? 0) - (b.event.hangCan ?? 0) ||
    compare(a.event.gioiTinh, b.event.gioiTinh) ||
    compare(a.event.id, b.event.id) ||
    compare(a.path, b.path) ||
    compare(a.match.id, b.match.id),
  );
  return allItems.map((it, i) => ({ event: it.event, match: it.match, so: i + 1 }));
}

/**
 * Nhãn hiển thị cho 1 ô VĐV trong trận: tên VĐV nếu đã biết, hoặc
 * "Thắng trận N" nếu ô này còn chờ người thắng từ trận trước (N lấy từ
 * soByMatchId — xem numberDoiKhangMatches). "Chưa xác định" chỉ xuất hiện
 * khi thiếu dữ liệu (trường hợp không nên xảy ra trong luồng bình thường).
 * Trận trước đã xong mà không có người thắng thì ô này trống hẳn.
 */
export function winnerLabel(
  matchesInEvent: Match[],
  soByMatchId: Map<string, number>,
  targetMatchId: string,
  slot: 'do' | 'xanh',
): string {
  const feeder = matchesInEvent.find(
    (m) => m.nextMatchId === targetMatchId && m.nextMatchSlot === slot,
  );
  if (feeder && khongAiThang(feeder)) return 'Không có VĐV';
  const so = feeder ? soByMatchId.get(feeder.id) : undefined;
  return so ? `Thắng trận ${so}` : 'Chưa xác định';
}

const khongAiThang = (m: Match) => m.trangThai === 'da_hoan_thanh' && !m.nguoiThangId;

// Chốt trận này xong thì nội dung có xong luôn không. Vòng sau thiếu đối thủ sẽ tự xong,
// nên trận cuối cùng phải thi có thể không phải chung kết.
export function isLastMatch(match: Match, matchesInEvent: Match[], coNguoiThang: boolean): boolean {
  let current = match;
  let conNguoi = coNguoiThang;
  while (current.nextMatchId) {
    const next = matchesInEvent.find((m) => m.id === current.nextMatchId);
    if (!next) return false;
    const doiThu = current.nextMatchSlot === 'do' ? next.athleteBlueId : next.athleteRedId;
    const nhanhKia = matchesInEvent.find((m) => m.nextMatchId === next.id && m.id !== current.id);
    if (doiThu ? conNguoi : !nhanhKia || !khongAiThang(nhanhKia)) return false;
    conNguoi ||= !!doiThu;
    current = next;
  }
  return true;
}
