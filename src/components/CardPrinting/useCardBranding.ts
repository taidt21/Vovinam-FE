import { useState, useEffect } from "react";
import { apiGet } from "../../lib/api/api";
import { fetchTheVdvLogos, type TheVdvLogoWire } from "../../lib/api/theVdvLogosApi";

export function useCardBranding() {
  const [tieuDeThe, setTieuDeThe] = useState("");
  const [logos, setLogos] = useState<TheVdvLogoWire[]>([]);

  // Tiêu đề + logo lấy riêng, không chung Promise.all với dữ liệu chính
  // bên dưới — lỗi ở đây (backend cũ chưa có bảng logo chẳng hạn) không
  // được phép chặn mất chức năng chính (in thẻ).
  useEffect(() => {
    apiGet<{ tieuDeThe: string }>("/tournament")
      .then((t) => setTieuDeThe(t.tieuDeThe ?? ""))
      .catch(() => {});
    fetchTheVdvLogos()
      .then(setLogos)
      .catch(() => {});
  }, []);

  return { tieuDeThe, logos };
}
