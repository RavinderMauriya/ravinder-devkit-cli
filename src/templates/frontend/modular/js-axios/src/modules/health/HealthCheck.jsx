import { useState } from "react";
import { apiBaseUrl, apiClient } from "../../shared/api.js";

export default function HealthCheck() {
  const [loading, setLoading] = useState(false);
  const [apiMessage, setApiMessage] = useState("");
  const [isError, setIsError] = useState(false);

  async function handleHealthCheck() {
    setLoading(true);
    setApiMessage("");
    setIsError(false);

    try {
      const response = await apiClient.get("/health");
      setApiMessage(`API reachable (${response.status}) at ${apiBaseUrl}`);
    } catch (error) {
      setIsError(true);
      const reason = error instanceof Error ? error.message : "Request failed";
      setApiMessage(`API offline at ${apiBaseUrl}: ${reason}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="feature">
      <h2>API Health</h2>
      <div className="actions">
        <button type="button" onClick={handleHealthCheck} disabled={loading}>
          {loading ? "Checking API..." : "Check API"}
        </button>
      </div>
      {apiMessage && (
        <p className={isError ? "status status-error" : "status"}>
          {apiMessage}
        </p>
      )}
    </section>
  );
}
