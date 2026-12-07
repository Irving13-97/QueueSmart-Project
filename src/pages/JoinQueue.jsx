import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { apiRequest, getCurrentUser } from '../api';
import { requestBrowserNotificationPermission } from '../notifications';
import '../App.css';

export default function JoinQueue() {
  const navigate = useNavigate();
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadServices() {
      try {
        const data = await apiRequest("/api/services");

        if (active) {
          setServices(data);
        }
      } catch (err) {
        if (active) {
          setError(err.message);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadServices();

    return () => {
      active = false;
    };
  }, []);

  // Identify the service with the shortest estimated wait time
  const minWait =
    services.length > 1
      ? Math.min(
          ...services.map((s) => s.estimatedNextWait ?? s.duration)
        )
      : null;

  const fastestServices =
    minWait !== null
      ? services.filter(
          (s) => (s.estimatedNextWait ?? s.duration) === minWait
        )
      : [];
  const handleJoin = async (service) => {
    setError("");

    const currentUser = getCurrentUser();

    if (!currentUser) {
      setError("Please log in before joining a queue.");
      return;
    }

    try {
      await requestBrowserNotificationPermission();

      const result = await apiRequest(
        `/api/queues/${service.id}/join`,
        {
          method: "POST",
          body: JSON.stringify({
            customerName:
              currentUser.name ||
              currentUser.fullName ||
              currentUser.email,
            ...(Number.isInteger(currentUser.id)
              ? { userId: currentUser.id }
              : {}),
          }),
        }
      );

      const calibratedMinutes =
        result.calibratedDuration ?? service.calibratedDuration ?? service.duration;

      const queueData = {
        serviceId: service.id,
        customerId: result.customer.id,
        serviceName: service.name,
        position: result.customer.position,
        waitTime: `${result.customer.estimatedWait ?? result.customer.position * calibratedMinutes} mins`,
      };

      localStorage.setItem(
        "queuesmart_active_queue",
        JSON.stringify(queueData)
      );

      alert(`Successfully joined queue for ${service.name}!`);
      navigate("/user-dashboard");
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <div>
        <h1>Join a Queue</h1>
        <p>Select an available service</p>
        <Link to="/user-dashboard">Back to Dashboard</Link>
      </div>

      {error && (
        <p role="alert" style={{ color: "red" }}>
          {error}
        </p>
      )}

      {loading ? (
        <p>Loading services...</p>
      ) : (
        <div>
          <h2>Available Services &amp; Smart Wait Estimates</h2>

          {fastestServices.length > 0 && (
            <div
              className="service-card"
              style={{
                border: "2px solid #2e7d32",
                margin: "1rem auto",
              }}
            >
              <strong>
                {fastestServices.length > 1
                  ? "Fastest Options Right Now:"
                  : "Fastest Option Right Now:"}
              </strong>{" "}
              {fastestServices.map((s) => s.name).join(" & ")} (~{minWait} mins
              estimated wait)
            </div>
          )}

          <p>Click "Join Queue" on your preferred service:</p>

          <div className="services-grid">
            {services.map((service) => {
              const displayDuration = service.calibratedDuration ?? service.duration;
              const nextWait = service.estimatedNextWait ?? displayDuration;

              return (
                <div className="service-card" key={service.id}>
                  <h3>{service.name}</h3>
                  <p>Currently Waiting: {service.waitingCount ?? 0}</p>
                  <p>
                    Service Pace: {displayDuration} mins{" "}
                    {service.isHistoricallyCalibrated
                      ? `(Historical avg from ${service.historicalSampleCount} served)`
                      : "(Base estimate)"}
                  </p>
                  <p>
                    <strong>Estimated Wait if Joining Now: {nextWait} mins</strong>
                  </p>
                  <button onClick={() => handleJoin(service)}>Join Queue</button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}