/** @format */

import { useEffect, useState, type FormEvent } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import Modal from "../../../components/Modal/Modal";
import {
  fetchBanThuKyAccounts,
  createBanThuKyAccount,
  updateBanThuKyAccount,
  deleteBanThuKyAccount,
  type BanThuKyAccountWire,
} from "../../../lib/api/banThuKyAccountApi";
import styles from "../ThietLapGiai.module.scss";

const EMPTY_FORM = { username: "", password: "", tenHienThi: "", courtId: "" };

export default function BanThuKyAccountsSection({ soSan }: { soSan: number }) {
  const [accounts, setAccounts] = useState<BanThuKyAccountWire[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);

  const loadAccounts = () =>
    fetchBanThuKyAccounts()
      .then((list) => {
        setAccounts(list);
        setLoadFailed(false);
      })
      .catch(() => setLoadFailed(true))
      .finally(() => setLoading(false));

  useEffect(() => {
    loadAccounts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setShowModal(true);
  };

  const openEdit = (a: BanThuKyAccountWire) => {
    setEditingId(a.id);
    setForm({
      username: a.username,
      password: "",
      tenHienThi: a.tenHienThi,
      courtId: a.courtId ?? "",
    });
    setShowModal(true);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editingId) {
        await updateBanThuKyAccount(editingId, {
          tenHienThi: form.tenHienThi,
          courtId: form.courtId,
          passwordMoi: form.password || undefined,
        });
      } else {
        await createBanThuKyAccount({
          username: form.username,
          password: form.password,
          tenHienThi: form.tenHienThi,
          courtId: form.courtId,
        });
      }
      setShowModal(false);
      await loadAccounts();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Lưu tài khoản thất bại");
    } finally {
      setSubmitting(false);
    }
  };

  const doDelete = async (a: BanThuKyAccountWire) => {
    if (
      !window.confirm(`Xoá tài khoản "${a.tenHienThi}" (@${a.username})? Không thể hoàn tác.`)
    )
      return;
    try {
      await deleteBanThuKyAccount(a.id);
      setAccounts((prev) => prev.filter((x) => x.id !== a.id));
    } catch {
      window.alert("Xoá tài khoản thất bại");
    }
  };

  const courtOptions = Array.from({ length: Math.max(1, soSan) }, (_, i) => `c${i + 1}`);
  const tenSan = (id: string) => `Sân ${id.replace("c", "")}`;

  return (
    <section className={styles.card}>
      <div className={styles.cardHead}>
        <div>
          <div className={styles.cardTitleRow}>
            <h2 className={styles.cardTitle}>Tài khoản Bàn thư ký</h2>
            {!loading && !loadFailed && (
              <span className={styles.countBadge}>{accounts.length} tài khoản</span>
            )}
          </div>
          <p className={styles.hint}>
            Mỗi tài khoản gán đúng một sân, đăng nhập là vào thẳng sân đó.
          </p>
        </div>
        <div className={styles.actions}>
          <button type="button" className={styles.btnPrimary} onClick={openAdd}>
            <Plus size={16} /> Thêm tài khoản
          </button>
        </div>
      </div>

      {loading ? (
        <div className={styles.emptyState}>Đang tải...</div>
      ) : loadFailed ? (
        <div className={styles.emptyState} role="alert">
          <strong>Không tải được danh sách tài khoản</strong>
          <span>Các tài khoản đã tạo vẫn còn. Kiểm tra kết nối với máy chủ rồi thử lại.</span>
          <button type="button" className={styles.btnGhost} onClick={loadAccounts}>
            Thử lại
          </button>
        </div>
      ) : accounts.length === 0 ? (
        <div className={styles.emptyState}>
          <strong>Chưa có tài khoản Bàn thư ký nào</strong>
          <span>Tạo cho mỗi sân một tài khoản để thư ký đăng nhập từ máy khác.</span>
        </div>
      ) : (
        <div className={styles.accountList}>
          {accounts.map((a) => (
            <div key={a.id} className={styles.accountRow}>
              <strong>{a.tenHienThi}</strong>
              <span>@{a.username}</span>
              {a.courtId ? (
                <span className={styles.courtBadge}>{tenSan(a.courtId)}</span>
              ) : (
                <span className={styles.courtMissing}>Chưa gán sân, không đăng nhập được</span>
              )}
              <div className={styles.rowActions}>
                <button
                  type="button"
                  onClick={() => openEdit(a)}
                  aria-label={`Sửa tài khoản ${a.username}`}
                  title="Sửa"
                >
                  <Pencil size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => doDelete(a)}
                  aria-label={`Xóa tài khoản ${a.username}`}
                  title="Xóa"
                  className={styles.dangerBtn}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <Modal
          title={editingId ? "Sửa tài khoản Bàn thư ký" : "Thêm tài khoản Bàn thư ký"}
          onClose={() => setShowModal(false)}
        >
          <form className={styles.modalForm} onSubmit={submit}>
            <label className={styles.field}>
              <span>
                Tên đăng nhập {!editingId && <span className={styles.required}>*</span>}
              </span>
              <input
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                required={!editingId}
                disabled={!!editingId}
                placeholder="VD: banthuky-san2"
              />
              {editingId && (
                <span className={styles.fieldHint}>
                  Không đổi được tên đăng nhập sau khi tạo.
                </span>
              )}
            </label>
            <label className={styles.field}>
              <span>
                {editingId ? "Mật khẩu mới (để trống nếu giữ nguyên)" : "Mật khẩu"}{" "}
                {!editingId && <span className={styles.required}>*</span>}
              </span>
              <input
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required={!editingId}
                minLength={8}
                placeholder="Ít nhất 8 ký tự"
              />
            </label>
            <label className={styles.field}>
              <span>
                Tên hiển thị <span className={styles.required}>*</span>
              </span>
              <input
                value={form.tenHienThi}
                onChange={(e) => setForm({ ...form, tenHienThi: e.target.value })}
                required
                placeholder="VD: Cô Lan - Sân 2"
              />
            </label>
            <label className={styles.field}>
              <span>
                Gán sân <span className={styles.required}>*</span>
              </span>
              <select
                required
                value={form.courtId}
                onChange={(e) => setForm({ ...form, courtId: e.target.value })}
              >
                <option value="">— Chọn sân —</option>
                {courtOptions.map((id) => (
                  <option key={id} value={id}>
                    {tenSan(id)}
                  </option>
                ))}
              </select>
            </label>
            <div className={styles.modalActions}>
              <button type="button" className={styles.btnGhost} onClick={() => setShowModal(false)}>
                Hủy
              </button>
              <button type="submit" className={styles.btnPrimary} disabled={submitting}>
                {submitting ? "Đang lưu..." : editingId ? "Lưu" : "Thêm"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </section>
  );
}
