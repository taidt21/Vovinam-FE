import { useEffect, useState } from "react";
import sharedStyles from "../../styles/theCard.module.scss";
import { initialsOf } from "../../lib/utils/portrait";

export default function CardPhoto({
  name,
  photoUrl,
}: {
  name: string;
  photoUrl?: string | null;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [photoUrl]);

  if (photoUrl && !failed) {
    return (
      <img
        src={photoUrl}
        alt={name}
        className={sharedStyles.photoImg}
        onError={() => setFailed(true)}
        crossOrigin="anonymous"
      />
    );
  }

  return <div className={sharedStyles.photoFallback}>{initialsOf(name)}</div>;
}
