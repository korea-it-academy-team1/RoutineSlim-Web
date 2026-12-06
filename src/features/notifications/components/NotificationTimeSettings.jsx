import React, { useState } from "react";
import { apiRequest } from "../../../shared/api/apiClient";
import { Status } from "../../../shared/components/PagePrimitives";
import { useApiResource } from "../../../shared/hooks/useApiResource";

const path = "/api/v1/settings/notification-time";

export default function NotificationTimeSettings() {
  const resource = useApiResource(path, { live: true });
  const [time, setTime] = useState(null);
  const [saved, setSaved] = useState(false);
  async function save(event) {
    event.preventDefault();
    await resource.run(async () => {
      resource.setData(await apiRequest(path, { method: "PUT", body: { time } }));
      setTime(null);
      setSaved(true);
    });
  }

  return (
    <section className="panel">
      <h2>결제 알림 시간</h2>
      <Status resource={resource} />
      <form className="reminder-form" onSubmit={save}>
        <label>
          알림 시간 (한국 시간)
          <input
            type="time"
            required
            value={time ?? resource.data?.time ?? ""}
            disabled={!resource.data || resource.busy}
            onChange={(event) => {
              setTime(event.target.value);
              setSaved(false);
            }}
          />
        </label>
        <button className="primary" disabled={!time || resource.busy}>
          알림 시간 저장
        </button>
      </form>
      {saved && <p role="status">알림 시간을 저장했습니다.</p>}
    </section>
  );
}
