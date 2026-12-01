import { useState, useEffect } from 'react';
import { apiRequest, getCurrentUser } from '../api';
import { Link } from 'react-router-dom';
import '../App.css';

function getStatus(position) {
  if (position <= 0) return 'Served';
  if (position <= 2) return 'Almost ready';
  return 'Waiting';
}

export default function QueueStatus() {
  const [queue, setQueue] = useState(() => {
    const saved = localStorage.getItem('queuesmart_active_queue');
    return saved ? JSON.parse(saved) : null;
  });
  const [smartRecommendation, setSmartRecommendation] = useState(null);
  const [calibrationInfo, setCalibrationInfo] = useState(null);
  const [switching, setSwitching] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!queue?.serviceId || !queue?.customerId) return;

    let active = true;

    async function loadQueueStatus() {
      try {
        const data = await apiRequest(`/api/queues/${queue.serviceId}`);

        const customer = data.customers.find(
          (person) => person.id === queue.customerId
        );

        if (!active) return;

        if (customer) {
          const updatedQueue = {
            ...queue,
            customerName: customer.customerName,
            serviceName: data.serviceName,
            position: customer.position,
            waitTime: `${customer.estimatedWait} mins`,
          };

          setQueue(updatedQueue);
          setSmartRecommendation(data.smartRecommendation ?? null);
          setCalibrationInfo({
            isHistoricallyCalibrated: Boolean(data.isHistoricallyCalibrated),
            calibratedDuration: data.calibratedDuration,
            historicalSampleCount: data.historicalSampleCount ?? 0,
          });

          localStorage.setItem(
            'queuesmart_active_queue',
            JSON.stringify(updatedQueue)
          );
        } else {
          localStorage.removeItem('queuesmart_active_queue');
          setQueue(null);
          setSmartRecommendation(null);
          setNotice('You are no longer in this queue.');
        }
      } catch (err) {
        if (active) setError(err.message);
      }
    }


loadQueueStatus();

// Automatically refresh queue status every 10 seconds
const intervalId = setInterval(loadQueueStatus, 10000);

return () => {
  active = false;
  clearInterval(intervalId);
};

}, [queue?.serviceId, queue?.customerId]);

  const handleLeave = async () => {
    if (!queue) return;

    setError('');
    setNotice('');

    try {
      const result = await apiRequest(
        `/api/queues/${queue.serviceId}/leave/${queue.customerId}`,
        {
          method: 'DELETE',
        }
      );


      localStorage.removeItem('queuesmart_active_queue');

      setQueue(null);
      setSmartRecommendation(null);
      setNotice(result.message);

    } catch (err) {
      setError(err.message);
    }
  };

  const handleSwitchQueue = async (targetOption) => {
    if (!queue || !targetOption) return;

    const currentUser = getCurrentUser();
    const resolvedName =
      queue.customerName ||
      currentUser?.name ||
      currentUser?.fullName ||
      currentUser?.email ||
      'Customer';

    setSwitching(true);
    setError('');
    setNotice('');

    try {
      // 1. Leave current queue
      await apiRequest(
        `/api/queues/${queue.serviceId}/leave/${queue.customerId}`,
        { method: 'DELETE' }
      );

      // 2. Join chosen faster queue
      const joinResult = await apiRequest(
        `/api/queues/${targetOption.recommendedServiceId}/join`,
        {
          method: 'POST',
          body: JSON.stringify({
            customerName: resolvedName,
            ...(Number.isInteger(currentUser?.id)
              ? { userId: currentUser.id }
              : {}),
          }),
        }
      );

      const newQueue = {
        serviceId: targetOption.recommendedServiceId,
        customerId: joinResult.customer.id,
        customerName: resolvedName,
        serviceName: targetOption.recommendedServiceName,
        position: joinResult.customer.position,
        waitTime: `${joinResult.customer.estimatedWait} mins`,
      };

      localStorage.setItem(
        'queuesmart_active_queue',
        JSON.stringify(newQueue)
      );

      setSmartRecommendation(null);
      setQueue(newQueue);
      setNotice(
        `Switched to ${targetOption.recommendedServiceName} (saved ~${targetOption.timeSaved} mins)!`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSwitching(false);
    }
  };

  const alternatives =
    smartRecommendation?.alternatives?.length > 0
      ? smartRecommendation.alternatives
      : smartRecommendation
      ? [smartRecommendation]
      : [];

  return (
    <div>
      <h1>Queue Status</h1>
      <Link to="/user-dashboard">Back to Dashboard</Link>
      {notice && <p style={{ color: 'green', fontWeight: 'bold' }}>{notice}</p>}

      {error && (
        <p style={{ color: "red" }} role="alert">
          {error}
        </p>
      )}

      {queue ? (
        <div>
          <p>Service: {queue.serviceName}</p>
          <p>
            Current Position:{' '}
            {queue.position > 0 ? `#${queue.position}` : 'None (you have been served)'}
          </p>
          <p>
            Estimated Wait Time: {queue.position > 0 ? queue.waitTime : '0 mins'}
            {calibrationInfo?.isHistoricallyCalibrated
              ? ` (Calibrated from ${calibrationInfo.historicalSampleCount} completed visits)`
              : ' (Based on expected service duration)'}
          </p>
          <p>Status: {getStatus(queue.position)}</p>

          {alternatives.length > 0 && queue.position > 0 && (
            <div
              className="service-card"
              style={{
                border: '2px solid #1565c0',
                margin: '1rem auto',
              }}
            >
              <h3>Smart Suggestion: Shorter Wait Available</h3>
              {alternatives.map((option) => (
                <div key={option.recommendedServiceId} style={{ marginBottom: '0.75rem' }}>
                  <p>
                    <strong>{option.recommendedServiceName}</strong> currently has an estimated wait of{' '}
                    <strong>{option.recommendedWait} mins</strong> compared to{' '}
                    <strong>{option.currentWait} mins</strong> here (saves ~
                    {option.timeSaved} mins).
                  </p>
                  <button
                    type="button"
                    onClick={() => handleSwitchQueue(option)}
                    disabled={switching}
                  >
                    {switching
                      ? 'Switching...'
                      : `Switch to ${option.recommendedServiceName}`}
                  </button>
                </div>
              ))}
            </div>
          )}

          {queue.position > 0 && (
            <>
              <button type="button" onClick={handleLeave} disabled={switching}>
                Leave Queue
              </button>
              <button type="button" onClick={() => window.location.reload()} disabled={switching}>
                Refresh Status
              </button>
            </>
          )}
        </div>
      ) : (
        <div>
          <p>You are currently not checked into any queues.</p>
          <Link to="/join-queue">Go to Join Queue</Link>
        </div>
      )}
    </div>
  );
}