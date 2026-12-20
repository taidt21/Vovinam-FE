import { useEffect } from "react";

export function useCourtFullscreen(autoFullscreen: boolean) {
  useEffect(() => {
    const enterFullscreen = async () => {
      if (document.fullscreenElement) return;
      try {
        await document.documentElement.requestFullscreen({
          navigationUI: "hide",
        });
      } catch {
        // Chrome có thể chặn request tự động; double-click vẫn dùng được.
      }
    };

    const toggleFullscreen = () => {
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      } else {
        enterFullscreen();
      }
    };

    document.addEventListener("dblclick", toggleFullscreen);
    if (autoFullscreen) enterFullscreen();

    return () => document.removeEventListener("dblclick", toggleFullscreen);
  }, [autoFullscreen]);
}
