import { useEffect, useState, type FormEvent } from "react";
import type { CompetitionEvent, EventKind } from "../../../types";
import { apiDelete } from "../../../lib/api/api";
import { fetchEvents, createEvent, updateEvent } from "../../../lib/api/eventsApi";
import {
  EVENT_NHOM_TUOI_OPTIONS,
  formatEventNhomTuoi,
  compareNhomTuoi,
} from "../../../lib/utils/nhomTuoi";
import type { EventImportRow } from "../../../lib/excel/eventExcelImport";
import { gioiTinhLabel, hinhThucLabel } from "../eventLabels";

type EventFormState = Omit<CompetitionEvent, "id" | "tournamentId">;
const EMPTY_EVENT_FORM: EventFormState = {
  ten: "",
  loai: "doi_khang",
  gioiTinh: "nam",
  nhomTuoi: EVENT_NHOM_TUOI_OPTIONS[0],
  hinhThucThi: "ca_nhan",
  hangCan: undefined,
  loaiHangCan: "dung_can",
  thoiGianBaiGiay: undefined,
};

export function useEventCatalog(setLoadError: (message: string) => void) {
  const [events, setEvents] = useState<CompetitionEvent[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [showEventModal, setShowEventModal] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [submittingEvent, setSubmittingEvent] = useState(false);
  const [eventForm, setEventForm] = useState<EventFormState>(EMPTY_EVENT_FORM);
  const [showImportEventsModal, setShowImportEventsModal] = useState(false);
  const [importingEvents, setImportingEvents] = useState(false);

  const [activeEventTab, setActiveEventTab] = useState<EventKind>("doi_khang");
  const [eventSearch, setEventSearch] = useState("");
  const [nhomTuoiFilter, setNhomTuoiFilter] = useState("all");
  const [gioiTinhFilter, setGioiTinhFilter] = useState("all");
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
    setEventForm({
      ...EMPTY_EVENT_FORM,
      loai: activeEventTab,
      hangCan: activeEventTab === "doi_khang" ? EMPTY_EVENT_FORM.hangCan : undefined,
      thoiGianBaiGiay:
        activeEventTab === "quyen" ? EMPTY_EVENT_FORM.thoiGianBaiGiay : undefined,
    });
    setShowEventModal(true);
  };

  const openEditEvent = (ev: CompetitionEvent) => {
    setEditingEventId(ev.id);
    setEventForm({
      ten: ev.ten,
      loai: ev.loai,
      gioiTinh: ev.gioiTinh,
      nhomTuoi: ev.nhomTuoi,
      hinhThucThi: ev.loai === "doi_khang" ? "ca_nhan" : ev.hinhThucThi,
      hangCan: ev.hangCan,
      loaiHangCan: ev.loaiHangCan ?? "dung_can",
      thoiGianBaiGiay: ev.thoiGianBaiGiay,
    });
    setShowEventModal(true);
  };

  const submitEvent = async (e: FormEvent) => {
    e.preventDefault();
    setSubmittingEvent(true);
    try {
      if (editingEventId) {
        await updateEvent(editingEventId, eventForm);
        setEvents((prev) =>
          prev.map((ev) => (ev.id === editingEventId ? { ...ev, ...eventForm } : ev)),
        );
      } else {
        const created = await createEvent(eventForm);
        setEvents((prev) => [created, ...prev]);
      }
      setActiveEventTab(eventForm.loai);
      setShowEventModal(false);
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
        `Xóa nội dung "${ev.ten}"? Các đoàn đã đăng ký VĐV vào nội dung này sẽ không còn thấy được nữa. Không thể hoàn tác.`,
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

  const handleImportEventsConfirm = async (validRows: EventImportRow[]) => {
    setImportingEvents(true);
    try {
      for (const r of validRows) {
        const created = await createEvent({
          ten: r.ten,
          loai: r.loai!,
          gioiTinh: r.gioiTinh!,
          hinhThucThi: r.hinhThucThi,
          nhomTuoi: r.nhomTuoi!,
          hangCan: r.hangCan ?? undefined,
          thoiGianBaiGiay: r.thoiGianBaiGiay ?? undefined,
        });
        setEvents((prev) => [created, ...prev]);
      }
      setShowImportEventsModal(false);
    } catch (err) {
      window.alert(
        err instanceof Error
          ? `Import gặp lỗi giữa chừng: ${err.message} — 1 số dòng có thể đã được tạo, kiểm tra lại danh sách trước khi import lại.`
          : "Import thất bại",
      );
    } finally {
      setImportingEvents(false);
    }
  };

  const quyenEvents = [...events]
    .filter((e) => e.loai === "quyen")
    .sort(
      (a, b) => compareNhomTuoi(a.nhomTuoi, b.nhomTuoi) || a.ten.localeCompare(b.ten, "vi"),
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
  const normalizedSearch = eventSearch.trim().toLocaleLowerCase("vi");
  const filteredEvents = activeEvents.filter((ev) => {
    if (nhomTuoiFilter !== "all" && String(ev.nhomTuoi) !== nhomTuoiFilter) return false;
    if (gioiTinhFilter !== "all" && ev.gioiTinh !== gioiTinhFilter) return false;
    if (!normalizedSearch) return true;

    const searchable = [
      ev.ten,
      formatEventNhomTuoi(ev.nhomTuoi),
      gioiTinhLabel(ev.gioiTinh),
      hinhThucLabel(ev.hinhThucThi),
      ev.hangCan ? `${ev.hangCan}kg` : "",
      ev.thoiGianBaiGiay ? `${ev.thoiGianBaiGiay}s` : "",
    ]
      .join(" ")
      .toLocaleLowerCase("vi");
    return searchable.includes(normalizedSearch);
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
    importingEvents,
    handleImportEventsConfirm,
  };
}

export type EventCatalog = ReturnType<typeof useEventCatalog>;
