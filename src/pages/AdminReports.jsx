import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest, getAuthToken, getCurrentUser } from '../api';
import '../App.css';

export default function AdminReports() {
  const [summary, setSummary] = useState(null);
  const [customers, setCustomers] = useState({
    registeredUsers: [],
    participationHistory: [],
  });
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const user = getCurrentUser();

  async function downloadReport() {
  try {
    const response = await fetch('/api/reports/export', {
      headers: {
        Authorization: `Bearer ${getAuthToken()}`,
      },
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.error || 'Failed to download report.');
    }

    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = `QueueSmart-Report-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    window.URL.revokeObjectURL(url);
  } catch (err) {
    alert(err.message);
  }
}

  useEffect(() => {
    async function loadReports() {
      try {
        const [summaryData, customerData, serviceData] =
          await Promise.all([
            apiRequest('/api/reports/summary'),
            apiRequest('/api/reports/customers'),
            apiRequest('/api/reports/services'),
          ]);

        setSummary(summaryData);
        setCustomers(customerData);
        setServices(serviceData);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    if (user?.role === 'admin') {
        loadReports();
    }
  }, [user?.role]);

  if (user?.role !== 'admin') {
    return <p>Administrator access required.</p>;
  }

  return (
    <div className="reports-page">
      <Link to="/admin-dashboard">
        Back to Dashboard
      </Link>

      <h1>Administrator Reports</h1>
      <p>View customer history and service activity.</p>

    <button
        className="report-download-button"
        onClick={downloadReport}
        disabled={loading || Boolean(error)}
    >
        Download CSV Report
    </button>

      {loading && <p>Loading reports...</p>}
      {error && <p>{error}</p>}

      {!loading && !error && summary && (
    <section className="report-section">
        <h2>Usage Summary</h2>

        <div className="report-stats-grid">
        <div className="report-stat-card">
            <h3>Registered Customers</h3>
            <p>{summary.totalUsers}</p>
        </div>

        <div className="report-stat-card">
            <h3>Total Services</h3>
            <p>{summary.totalServices}</p>
        </div>

        <div className="report-stat-card">
            <h3>Total Queue Entries</h3>
            <p>{summary.totalQueueEntries}</p>
        </div>

        <div className="report-stat-card">
            <h3>Currently Waiting</h3>
            <p>{summary.totalWaiting}</p>
        </div>

        <div className="report-stat-card">
            <h3>Customers Served</h3>
            <p>{summary.totalServed}</p>
        </div>

        <div className="report-stat-card">
            <h3>Canceled Entries</h3>
            <p>{summary.totalCanceled}</p>
        </div>

        <div className="report-stat-card">
            <h3>Average Time Until Served</h3>
            <p>
            {summary.averageTimeUntilServed !== null
                ? `${summary.averageTimeUntilServed} min`
                : 'N/A'}
            </p>
        </div>
    </div>
</section>
)}

{!loading && !error && (
  <section className="report-section">
    <h2>Registered Customers</h2>

    {customers.registeredUsers.length === 0 ? (
      <p>No registered customers found.</p>
    ) : (
      <div className="report-table-wrapper">
        <table className="report-table">
          <thead>
            <tr>
              <th>User ID</th>
              <th>Customer Name</th>
              <th>Email</th>
            </tr>
          </thead>

          <tbody>
            {customers.registeredUsers.map((customer) => (
              <tr key={customer.userId}>
                <td>{customer.userId}</td>
                <td>{customer.name}</td>
                <td>{customer.email}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}
        </section>
    )}

    {!loading && !error && (
  <section className="report-section">
    <h2>Customer Participation History</h2>

    {customers.participationHistory.length === 0 ? (
      <p>No customer participation history found.</p>
    ) : (
      <div className="report-table-wrapper">
        <table className="report-table">
          <thead>
            <tr>
              <th>History ID</th>
              <th>Customer Name</th>
              <th>Service</th>
              <th>Status</th>
              <th>Join Time</th>
              <th>Completed At</th>
              <th>Elapsed Minutes</th>
            </tr>
          </thead>

          <tbody>
            {customers.participationHistory.map((entry) => (
              <tr key={entry.historyId}>
                <td>{entry.historyId}</td>
                <td>{entry.customerName}</td>
                <td>{entry.serviceName}</td>
                <td>{entry.status}</td>
                <td>{entry.joinTime || 'N/A'}</td>
                <td>{entry.completedAt || 'N/A'}</td>
                <td>{entry.elapsedMinutes ?? 'N/A'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}
  </section>
)}

    {!loading && !error && (
  <section className="report-section">
    <h2>Service Activity</h2>

    {services.length === 0 ? (
      <p>No services found.</p>
    ) : (
      <div className="report-table-wrapper">
        <table className="report-table">
          <thead>
            <tr>
              <th>Service ID</th>
              <th>Service Name</th>
              <th>Expected Duration</th>
              <th>Priority</th>
              <th>Total Entries</th>
              <th>Waiting</th>
              <th>Served</th>
              <th>Canceled</th>
              <th>Average Time Until Served</th>
            </tr>
          </thead>

          <tbody>
            {services.map((service) => (
              <tr key={service.serviceId}>
                <td>{service.serviceId}</td>
                <td>{service.serviceName}</td>
                <td>{service.expectedDuration} min</td>
                <td>{service.priority}</td>
                <td>{service.totalEntries}</td>
                <td>{service.waitingCustomers}</td>
                <td>{service.servedCustomers}</td>
                <td>{service.canceledCustomers}</td>
                <td>
                  {service.averageTimeUntilServed !== null
                    ? `${service.averageTimeUntilServed} min`
                    : 'N/A'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}
  </section>
)}


    </div>
  );
}