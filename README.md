# Frontend Vovinam

Giao diện dùng React 19, TypeScript, Vite và SCSS Modules. Khởi động backend ở cổng 2004 theo README của `vovinam-backend`, hai thư mục đặt cạnh nhau.

## Lệnh trong thư mục này

| Lệnh | Mục đích |
|---|---|
| `npm ci` | Cài các phiên bản trong package-lock.json |
| `npm run dev` | Chạy giao diện Vite, mặc định ở cổng 5173 |
| `npm run lint` | Kiểm tra mã bằng Oxlint |
| `npm test` | Chạy các bài kiểm thử thuật toán và định dạng |
| `npm run test:integration` | Dựng backend tạm rồi kiểm tra API, Firebird và SignalR |
| `npm run build` | Kiểm tra kiểu và tạo giao diện trong `dist` |
| `npm run check` | Chạy lint, kiểm thử nghiệp vụ, build và kiểm thử tích hợp |

Nên dùng Node.js 22.12 trở lên. Kiểm thử tích hợp cần .NET SDK 8. Vite chuyển tiếp `/api`, `/hubs`, `/uploads` và hai ảnh VĐV mặc định. Khi đổi cổng backend, đối chiếu `vite.config.ts`.

## Sửa theo màn hình

`src/App.tsx` khai báo đường dẫn và tải từng trang theo nhu cầu. `RequireAdmin` kiểm tra phiên đăng nhập, `RequireRole` giới hạn vai trò. Quyền truy cập API được thực thi ở backend.

| Đường dẫn trong `src/pages` | Nơi bắt đầu |
|---|---|
| `ThietLapGiai` | `hooks/useTournamentSettings.ts` giữ cấu hình giải, `hooks/useEventCatalog.ts` xử lý danh mục. Biểu mẫu, tài khoản, logo và hộp thoại Excel nằm trong `components`. |
| `DoanVaVDV` | `hooks` tách tải dữ liệu, lọc, sửa đoàn, sửa VĐV, chọn ảnh và nhập đăng ký. Bảng, hộp thoại và biểu mẫu nằm trong `components`. |
| `NoiDungBocTham` | `participants.ts` chọn người tham dự, `useDraw.ts` xử lý bốc thăm. `components` chứa bảng và nút thao tác. |
| `BanThuKy` | `hooks` xử lý sân và lịch. `tabs/doiKhang` và `tabs/quyen` chứa từng phần của màn hình điều hành. |
| `TrongTai`, `ManHinhCongKhai` | Chọn thiết bị, chọn sân, theo dõi trận. `CourtScreen.tsx` điều phối màn hình từng sân. `useCourtFullscreen.ts` xử lý toàn màn hình. |
| `KetQua` | `tabs` hiển thị bảng. `export/reportData.ts` chuẩn bị báo cáo cho Word và PDF. |
| `InLichThiDauDoiKhang`, `InLichThiDauQuyen`, `InSoDoDoiKhang` | Tệp TSX cho bản xem trước, `exportSchedule.ts` hoặc `exportBrackets.ts` để tạo PDF. |
| `InTheVDV`, `InTheTrongTai`, `InTheCanBoDoan` | Từng trang giữ mẫu thẻ riêng và dùng chung điều khiển, ảnh, logo và cách ghép trang. |

## Phần dùng chung

- `src/lib/api` chứa các yêu cầu HTTP. `src/lib/realtime` giữ kết nối SignalR, dữ liệu trực tiếp, đồng hồ và đèn giám định.
- `src/lib/domain` xử lý sơ đồ, thứ tự quyền, tính điểm và lấy tổng sắp. Bốc thăm và in lịch quyền cùng dùng `performanceOrders.ts`.
- `src/lib/excel` xử lý tệp Excel phía trình duyệt. Workbook đăng ký ba sheet được chuyển tới `Features/Registration/Import` ở backend.
- `src/components/CardPrinting` chứa điều khiển in, ảnh và logo. `src/lib/pdf/cards` tính kích thước và ghép thẻ A4. `src/lib/utils/printTitles.ts` định dạng tiêu đề sơ đồ và báo cáo.
- `src/styles` giữ kiểu chung. Tệp `*.module.scss` của từng màn hình lớn nạp các phần trong `styles` theo thứ tự. Khi sửa một phần, kiểm tra cả hiển thị trên máy tính và thiết bị trọng tài.
- `tests/fixtures/match.json` là tệp `match.json` từ dự án gốc, dùng để kiểm tra việc đánh số 330 trận. Dữ liệu này chỉ được đọc trong kiểm thử.

Giữ đúng chữ hoa và thường khi đặt tên tệp. Các đường dẫn cũ viết sai đã được sửa thành `tabs/doiKhang/CombatCorner.tsx` và `tabs/quyen/QuyenTeamStrip.tsx`. Khi cập nhật từ ZIP, giải nén vào thư mục mới để tránh trộn tệp cũ.
