import { useEffect, useState, type FormEvent } from "react";
import type { CompetitionEvent, EventForm, EventKind } from "../../../types";
import { apiDelete } from "../../../lib/api/api";
import { fetchEvents, createEvent, updateEvent } from "../../../lib/api/eventsApi";
import { gioiTinhLabel } from "../../../lib/utils/eventLabels";
import { formatEventNhomTuoi, compareNhomTuoi } from "../../../lib/utils/nhomTuoi";
import { khopTuKhoa } from "../../../lib/utils/text";
import { hinhThucLabel } from "../eventLabels";

const EMPTY_EVENT_FORM: EventForm = {
  ten: "",
  loai: "doi_khang",
  gioiTinh: "nam",
  nhomTuoi: 1,
  hinhThucThi: "ca_nhan",
  kieuHangCan: "dung",
};

export function useEventCatalog(setLoadError: (message: string) => void) {
  const [events, setEvents] = useState<CompetitionEvent[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [showEventModal, setShowEventModal] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [submittingEvent, setSubmittingEvent] = useState(false);
  const [eventForm, setEventForm] = useState<EventForm>(EMPTY_EVENT_FORM);
  const [showImportEventsModal, setShowImportEventsModal] = useState(false);

  const [activeEventTab, setActiveEventTab] = useState<EventKind>("doi_khang");
  const [eventSearch, setEventSearch] = useState("");
  const [nhomTuoiFilter, setNhomTuoiFilter] = useState("all");
  const [gioiTinhFilter, setGioiTinhFilter] = useState("all");
  // Tên hiển thị do máy chủ ghép, nên sau mỗi lần ghi đều tải lại danh sách.
  const reloadEvents = () => fetchEvents().then(setEvents);
  useEffect(() => {
    fetchEvents()
      .then(setEvents)
      .catch(() =>
        setLoadError("Không tải được danh sách nội dung — kiểm tra backend đã chạy chưa"),
      )
      .finally(() => setLoadingEvents(false));
  }, [setLoadError]);
  const openAddEvent = () => {
    setEditingEventId(null);
    setEventForm({ ...EMPTY_EVENT_FORM, loai: activeEventTab });
    setShowEventModal(true);
  };

  const openEditEvent = (ev: CompetitionEvent) => {
    setEditingEventId(ev.id);
    setEventForm({
      ten: ev.ten,
      loai: ev.loai,
      gioiTinh: ev.gioiTinh,
      nhomTuoi: ev.nhomTuoi,
      hinhThucThi: ev.hinhThucThi,
      kieuHangCan: ev.kieuHangCan,
      hangCan: ev.hangCan,
      canTu: ev.canTu,
      thoiGianBaiGiay: ev.thoiGianBaiGiay,
      soNguoiToiThieu: ev.soNguoiToiThieu,
      soNguoiToiDa: ev.soNguoiToiDa,
    });
    setShowEventModal(true);
  };

  const submitEvent = async (e: FormEvent) => {
    e.preventDefault();
    setSubmittingEvent(true);
    try {
      if (editingEventId) await updateEvent(editingEventId, eventForm);
      else await createEvent(eventForm);
      setActiveEventTab(eventForm.loai);
      setShowEventModal(false);
      await reloadEvents().catch(() =>
        setLoadError("Đã lưu nội dung nhưng chưa tải lại được danh sách. Hãy tải lại trang."),
      );
    } catch (err) {
      window.alert(
        err instanceof Error
          ? err.message
          : "Lưu nội dung thất bại — kiểm tra backend đã chạy chưa",
      );
    } finally {
      setSubmittingEvent(false);
    }
  };

  const deleteEvent = async (ev: CompetitionEvent) => {
    if (
      !window.confirm(
        `Xóa nội dung "${ev.tenDayDu}"? Các đoàn đã đăng ký VĐV vào nội dung này sẽ không còn thấy được nữa. Không thể hoàn tác.`,
      )
    )
      return;
    try {
      await apiDelete(`/events/${ev.id}`);
      setEvents((prev) => prev.filter((x) => x.id !== ev.id));
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Xóa nội dung thất bại.");
    }
  };

  const quyenEvents = [...events]
    .filter((e) => e.loai === "quyen")
    .sort(
      (a, b) =>
        compareNhomTuoi(a.nhomTuoi, b.nhomTuoi) ||
        a.ten.localeCompare(b.ten, "vi") ||
        a.tenDayDu.localeCompare(b.tenDayDu, "vi"),
    );
  const doiKhangEvents = [...events]
    .filter((e) => e.loai === "doi_khang")
    .sort(
      (a, b) =>
        compareNhomTuoi(a.nhomTuoi, b.nhomTuoi) || (a.hangCan ?? 0) - (b.hangCan ?? 0),
    );

  const nhomTuoiFilters = Array.from(new Set(events.map((e) => e.nhomTuoi))).sort(
    compareNhomTuoi,
  );
  const activeEvents = activeEventTab === "doi_khang" ? doiKhangEvents : quyenEvents;
  const filteredEvents = activeEvents.filter((ev) => {
    if (nhomTuoiFilter !== "all" && String(ev.nhomTuoi) !== nhomTuoiFilter) return false;
    if (gioiTinhFilter !== "all" && ev.gioiTinh !== gioiTinhFilter) return false;
    const searchable = [
      ev.tenDayDu,
      formatEventNhomTuoi(ev.nhomTuoi),
      gioiTinhLabel(ev.gioiTinh),
      hinhThucLabel(ev.hinhThucThi),
    ].join(" ");
    return khopTuKhoa(searchable, eventSearch);
  });

  const hasEventFilters =
    eventSearch.trim() !== "" || nhomTuoiFilter !== "all" || gioiTinhFilter !== "all";

  const clearEventFilters = () => {
    setEventSearch("");
    setNhomTuoiFilter("all");
    setGioiTinhFilter("all");
  };
  return {
    events,
    loadingEvents,
    setShowImportEventsModal,
    activeEventTab,
    setActiveEventTab,
    eventSearch,
    setEventSearch,
    nhomTuoiFilter,
    setNhomTuoiFilter,
    gioiTinhFilter,
    setGioiTinhFilter,
    openAddEvent,
    openEditEvent,
    deleteEvent,
    quyenEvents,
    doiKhangEvents,
    nhomTuoiFilters,
    activeEvents,
    filteredEvents,
    hasEventFilters,
    clearEventFilters,
    setShowEventModal,
    editingEventId,
    submittingEvent,
    eventForm,
    setEventForm,
    submitEvent,
    showEventModal,
    showImportEventsModal,
    reloadEvents,
  };
}

export type EventCatalog = ReturnType<typeof useEventCatalog>;
