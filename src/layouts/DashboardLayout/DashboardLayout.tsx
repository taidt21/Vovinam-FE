/** @format */

import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router";
import {
  LayoutGrid,
  Users,
  ClipboardList,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  CloudOff,
  Shuffle,
  LogOut,
} from "lucide-react";
import { adminLogout, getVaiTro } from "../../lib/api/adminAuth";
import { useWebResultsStatus } from "../../lib/utils/useWebResultsStatus";
import styles from "./DashboardLayout.module.scss";

const NAV_ITEMS = [
  { to: "thiet-lap-giai", label: "Thiết lập giải", ngan: "Thiết lập", icon: LayoutGrid },
  { to: "doan-vdv", label: "Đoàn & VĐV", ngan: "Đoàn", icon: Users },
  { to: "noi-dung-boc-tham", label: "Nội dung & bốc thăm", ngan: "Bốc thăm", icon: Shuffle },
  { to: "ban-thu-ky", label: "Bàn thư ký", ngan: "Thư ký", icon: ClipboardList },
  { to: "ket-qua", label: "Kết quả & báo cáo", ngan: "Kết quả", icon: BarChart3 },
];

export default function DashboardLayout() {
  const navigate = useNavigate();
  const vaiTro = getVaiTro();
  const currentRole = vaiTro === "Admin" ? "Ban tổ chức" : "Bàn thư ký";
  const [collapsed, setCollapsed] = useState(false);
  const { status: web } = useWebResultsStatus(30_000, vaiTro === "Admin");

  const dangXuat = () => {
    adminLogout();
    navigate("/admin-dang-nhap", { replace: true });
  };

  return (
    <div className={styles.shell}>
      <aside
        className={`${styles.sidebar} ${collapsed ? styles.sidebarCollapsed : ""}`}>
        <div className={styles.brand}>
          <span className={styles.brandMark}>
            <img src="/favicon.svg" alt="Vovinam" />
          </span>
          {!collapsed && <span className={styles.brandName}>Vector Sport</span>}
        </div>
        <nav className={styles.nav}>
          {NAV_ITEMS.map(({ to, label, ngan, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              title={collapsed ? label : undefined}
              className={({ isActive }) =>
                isActive
                  ? `${styles.navItem} ${styles.navItemActive}`
                  : styles.navItem
              }>
              <Icon size={18} strokeWidth={1.75} />
              {!collapsed && <span>{label}</span>}
              <small>{ngan}</small>
            </NavLink>
          ))}
          {/* Nằm ở menu để không đẩy lệch nút trên trang đang điều hành trận. */}
          {web?.canhBao && (
            <Link
              to="thiet-lap-giai?muc=du-lieu"
              title={web.loi ?? undefined}
              className={`${styles.navItem} ${styles.navItemWarning}`}>
              <CloudOff size={18} strokeWidth={1.75} />
              {!collapsed && <span>Chưa gửi lên web</span>}
              <small>Lỗi web</small>
            </Link>
          )}
        </nav>
        <button
          type="button"
          className={styles.logoutBtn}
          onClick={dangXuat}
          title={collapsed ? "Đăng xuất" : undefined}>
          <LogOut size={18} strokeWidth={1.75} />
          {!collapsed && <span>Đăng xuất</span>}
          <small>Thoát</small>
        </button>
        <button
          type="button"
          className={styles.collapseBtn}
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? "Mở rộng sidebar" : "Thu gọn sidebar"}>
          {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          {!collapsed && <span>Thu gọn</span>}
        </button>
      </aside>
      <div className={styles.main}>
        <header className={styles.topbar}>
          <span className={styles.roleBadge}>Vai trò: {currentRole}</span>
        </header>
        <div className={styles.content}>
          <Outlet />
        </div>
      </div>
    </div>
  );
}
