import axios from "axios";
import { useState } from "react";
import { apiBaseUrl, apiClient } from "../../shared/api.ts";

interface ApiState {
  message: string;
  isError: boolean;
}

export default function HealthCheck() {
  const [loading, setLoading] = useState<boolean>(false);
  const [apiState, setApiState] = useState<ApiState | null>(null);

  async function handleHealthCheck(): Promise<void> {
    setLoading(true);
    setApiState(null);

    try {
      const response = await apiClient.get("/health");
      setApiState({
        message: `API reachable (${response.status}) at ${apiBaseUrl}`,
        isError: false,
      });
    } catch (error: unknown) {
      const reason = axios.isAxiosError(error)
        ? error.message
        : error instanceof Error
          ? error.message
          : "Request failed";
      setApiState({
        message: `API offline at ${apiBaseUrl}: ${reason}`,
        isError: true,
      });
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
      {apiState && (
        <p className={apiState.isError ? "status status-error" : "status"}>
          {apiState.message}
        </p>
      )}
    </section>
  );
}
