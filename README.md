# Phần mềm quản lý giải Vovinam: Frontend

Giao diện web của phần mềm tổ chức và chấm điểm giải Vovinam, dùng cho Ban tổ chức, Bàn thư ký, giám định và màn hình khán giả. Máy chủ và cơ sở dữ liệu nằm ở kho [Vovinam-BE](https://github.com/taidt21/Vovinam-BE).

## Tổng quan

Phần mềm chạy trong mạng LAN tại nơi thi đấu. Mỗi máy chỉ cần trình duyệt. Điểm, đồng hồ và trạng thái sân được cập nhật tức thời giữa các màn hình.

| Màn hình | Đường dẫn | Chức năng |
|---|---|---|
| Thiết lập giải | `/dashboard/thiet-lap-giai` | Thông tin giải, luật thi, nội dung, tài khoản Bàn thư ký, logo thẻ, đưa kết quả lên web, tải và nhập dữ liệu giải |
| Đoàn & VĐV | `/dashboard/doan-vdv` | Hồ sơ đoàn, vận động viên, đăng ký nội dung, nhập tệp Excel của trang đăng ký |
| Nội dung & bốc thăm | `/dashboard/noi-dung-boc-tham` | Bốc thăm sơ đồ đối kháng, xếp thứ tự thi quyền |
| Bàn thư ký | `/dashboard/ban-thu-ky` | Lịch thi, điều hành đối kháng và quyền, phân công giám định |
| Kết quả & báo cáo | `/dashboard/ket-qua` | Kết quả từng nội dung, tổng sắp huy chương, xuất Word và PDF |
| Trọng tài | `/trong-tai` | Giám định chấm điểm trên điện thoại |
| Màn hình công khai | `/man-hinh-cong-khai` | Điểm, đồng hồ và kết quả cho khán giả |

Ngoài ra có các trang xuất PDF lịch thi đấu, sơ đồ đối kháng và in thẻ cho vận động viên, trọng tài, trưởng đoàn, huấn luyện viên.

Trang Thiết lập giải chỉ dành cho Ban tổ chức. Tài khoản Bàn thư ký chỉ điều hành sân được gán. Các trang dùng được trên máy tính, máy tính bảng và điện thoại.

## Công nghệ

| Thành phần | Công nghệ |
|---|---|
| Giao diện | React 19, TypeScript 6 |
| Công cụ phát triển và build | Vite 8 |
| Điều hướng | React Router 7 |
| Định dạng | SCSS Modules, bộ màu và thành phần dùng chung trong `src/styles` |
| Biểu tượng | Lucide |
| Thời gian thực | SignalR client |
| Xuất PDF | jsPDF, jspdf-autotable, html2canvas |
| Xuất Word | docx |
| Đọc và ghi Excel | SheetJS (`xlsx`) |
| Kiểm tra mã và kiểm thử | Oxlint, bộ kiểm thử có sẵn của Node.js |

## Chạy khi phát triển

Cần Node.js 22.12 trở lên. Khởi động backend ở cổng 2004 trước, theo README của kho Vovinam-BE, rồi chạy:

```shell
npm ci
npm run dev
```

Mở `http://localhost:5173`. Vite tự chuyển các yêu cầu API, SignalR và ảnh sang backend. Nếu đổi cổng backend, sửa `vite.config.ts`.

| Lệnh | Mục đích |
|---|---|
| `npm run lint` | Kiểm tra mã bằng Oxlint |
| `npm test` | Kiểm thử thuật toán và định dạng |
| `npm run test:integration` | Dựng backend tạm rồi kiểm tra API, Firebird và SignalR |
| `npm run build` | Kiểm tra kiểu và tạo bản build trong `dist` |
| `npm run check` | Chạy toàn bộ các bước trên |

Kiểm thử tích hợp cần Windows, .NET SDK 8 và thư mục `vovinam-backend` đặt cạnh thư mục này.

Chạy riêng `npm run test:archive-large` để kiểm tra xuất và nhập lại tệp JSON vượt 1.000.000.000 byte. Phép thử dùng 144 tệp ảnh giả lập, đối chiếu từng byte sau khi khôi phục và cần tối thiểu 3 GiB trống trên ổ tạm. Lệnh này chạy độc lập với `npm run check`.

Bản cài đặt cho máy thi đấu được đóng gói từ backend bằng `build-publish.bat`. Script tự build giao diện và đưa vào cùng máy chủ.

## Cấu trúc mã nguồn

| Đường dẫn | Nội dung |
|---|---|
| `src/App.tsx` | Khai báo đường dẫn và quyền vào từng trang |
| `src/pages` | Mỗi thư mục là một màn hình, gồm thành phần, xử lý và kiểu riêng |
| `src/components`, `src/layouts` | Thành phần dùng chung và khung menu |
| `src/lib/api` | Gọi API của backend |
| `src/lib/realtime` | Kết nối SignalR, dữ liệu trực tiếp, đồng hồ, đèn giám định |
| `src/lib/domain` | Sơ đồ thi đấu, thứ tự quyền, tính điểm |
| `src/lib/excel`, `src/lib/pdf` | Xử lý Excel và PDF |
| `src/styles` | Màu, cỡ chữ, khoảng cách và mẫu giao diện dùng chung |
| `tests` | Kiểm thử thuật toán và kiểm thử tích hợp |

Khi thêm hoặc sửa màn hình, dùng biến trong `src/styles/_variables.scss` và mẫu trong `src/styles/_admin-ui.scss` để giữ giao diện đồng nhất.

## Tài liệu khác

- [Hướng dẫn sửa mã theo từng màn hình](docs/huong-dan-sua-ma.md)
- [Xử lý lỗi điện thoại không vào được phần mềm qua mạng LAN](huong-dan-xu-ly-loi-mang-lan.md)
- [Quy tắc chấm điểm, sao lưu và phục hồi](https://github.com/taidt21/Vovinam-BE/blob/HEAD/docs/ky-thuat-va-van-hanh.md)
