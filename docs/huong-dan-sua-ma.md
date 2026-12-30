# Hướng dẫn sửa mã giao diện

Tài liệu cho người sửa mã nguồn. Phần tổng quan nằm ở [README](../README.md).

## Sửa theo màn hình

`src/App.tsx` khai báo đường dẫn và tải từng trang theo nhu cầu. `RequireAdmin` kiểm tra phiên đăng nhập, `RequireRole` giới hạn vai trò. Quyền truy cập API được thực thi ở backend.

| Đường dẫn trong `src/pages` | Nơi bắt đầu |
|---|---|
| `ThietLapGiai` | `hooks/useTournamentSettings.ts` giữ cấu hình giải, `hooks/useEventCatalog.ts` xử lý danh mục. Biểu mẫu, tài khoản và logo nằm trong `components`. |
| `DoanVaVDV` | `hooks` tách tải dữ liệu, lọc, sửa đoàn, sửa VĐV và chọn ảnh. Bảng, hộp thoại và biểu mẫu nằm trong `components`. |
| `NoiDungBocTham` | `participants.ts` chọn người tham dự, `useDraw.ts` xử lý bốc thăm. `components` chứa danh sách nội dung, chi tiết và nút bốc thăm. |
| `BanThuKy` | `hooks` xử lý sân và lịch. `tabs/doiKhang` và `tabs/quyen` chứa từng phần của màn hình điều hành. |
| `TrongTai`, `ManHinhCongKhai` | Chọn thiết bị, chọn sân, theo dõi trận. `CourtScreen.tsx` điều phối màn hình từng sân. `useCourtFullscreen.ts` xử lý toàn màn hình. |
| `KetQua` | `tabs` chứa kết quả đối kháng, quyền và tổng sắp. `components` chứa phần dùng chung giữa các tab. `export/reportData.ts` chuẩn bị báo cáo cho Word và PDF. |
| `InLichThiDauDoiKhang`, `InLichThiDauQuyen`, `InSoDoDoiKhang` | Tệp TSX cho bản xem trước, `exportSchedule.ts` hoặc `exportBrackets.ts` để tạo PDF. |
| `InTheVDV`, `InTheTrongTai`, `InTheCanBoDoan` | Từng trang giữ mẫu thẻ riêng và dùng chung điều khiển, ảnh, logo và cách ghép trang. |

## Phần dùng chung

- `src/lib/api` chứa các yêu cầu HTTP. `src/lib/realtime` giữ kết nối SignalR, dữ liệu trực tiếp, đồng hồ và đèn giám định.
- `src/lib/domain` xử lý sơ đồ, thứ tự quyền, tính điểm và lấy tổng sắp. Bốc thăm và in lịch quyền cùng dùng `performanceOrders.ts`.
- `src/components/ImportExcelDialog` là hộp thoại nhập Excel ở trang Đoàn & VĐV, nhập một lần cả nội dung thi, đoàn, VĐV và cán bộ: chọn tệp, xem trước rồi mới nhập. Máy chủ đọc tệp trong `Features/Registration/Import`. `src/lib/excel` tạo tệp mẫu.
- `useWebResultsStatus.ts` trong `src/lib/utils` hỏi máy chủ xem kết quả đã lên web chưa, dùng cho thẻ Kết quả trên web ở trang Thiết lập giải và lời nhắc trong menu. Máy chủ mới là nơi gửi, xem mục Kết quả trên web trong `docs/ky-thuat-va-van-hanh.md` của backend.
- Tên nội dung thi do máy chủ ghép sẵn. Dùng `tenDayDu`, hoặc `tenNgan` ở chỗ đã biết giới tính và nhóm tuổi. `ten` chỉ là tên bài quyền, đối kháng để trống.
- `src/components/CardPrinting` chứa điều khiển in, ảnh và logo. `src/lib/pdf/cards` tính kích thước và ghép thẻ A4. `src/lib/utils/printTitles.ts` định dạng tiêu đề sơ đồ và báo cáo.
- `src/styles` giữ kiểu chung: `_variables.scss` chứa màu, cỡ chữ và khoảng cách, `_admin-ui.scss` chứa mẫu giao diện của các trang quản trị. Tệp `*.module.scss` của từng màn hình lớn nạp các phần trong `styles` theo thứ tự. Khi sửa một phần, kiểm tra cả hiển thị trên máy tính và thiết bị trọng tài.
- `tests/fixtures/match.json` là tệp `match.json` từ dự án gốc, dùng để kiểm tra việc đánh số 330 trận. Dữ liệu này chỉ được đọc trong kiểm thử.

Giữ đúng chữ hoa và thường khi đặt tên tệp. Khi cập nhật từ ZIP, giải nén vào thư mục mới để tránh trộn tệp cũ.
