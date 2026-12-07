import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { getNotifications } from '../notifications';
import { apiRequest, clearCurrentUser } from '../api';
import '../App.css';

export default function UserDashboard() {
  const [notifications, setNotifications] = useState([]);
  const [notificationError, setNotificationError] = useState('');
  const [activeQueue, setActiveQueue] = useState(() => {
    const saved = localStorage.getItem('queuesmart_active_queue');
    return saved ? JSON.parse(saved) : null;
  });

  const navigate = useNavigate();

  useEffect(() => {
    function loadNotifications() {
      getNotifications()
        .then(setNotifications)
        .catch((err) => setNotificationError(err.message));
    }

    loadNotifications();
    const intervalId = setInterval(loadNotifications, 3000);

    return () => clearInterval(intervalId);
  }, []);


useEffect(() => {
  if (!activeQueue?.serviceId || !activeQueue?.customerId) return;

  let active = true;

  async function refreshActiveQueue() {
    try {
      const data = await apiRequest(
        `/api/queues/${activeQueue.serviceId}`
      );

      if (!active) return;

      const customer = data.customers.find(
        (person) => person.id === activeQueue.customerId
      );

      if (customer) {
        const updatedQueue = {
          ...activeQueue,
          serviceName: data.serviceName,
          position: customer.position,
          waitTime: `${customer.estimatedWait} mins`,
        };

        setActiveQueue(updatedQueue);

        localStorage.setItem(
          'queuesmart_active_queue',
          JSON.stringify(updatedQueue)
        );
      } else {
        localStorage.removeItem('queuesmart_active_queue');
        setActiveQueue(null);
      }
    } catch (err) {
      if (active) console.error('Queue refresh failed:', err);
    }
  }

  refreshActiveQueue();

  const intervalId = setInterval(refreshActiveQueue, 3000);

  return () => {
    active = false;
    clearInterval(intervalId);
  };
}, [activeQueue?.serviceId, activeQueue?.customerId]);


  const handleLogout = () => {
    clearCurrentUser();
    navigate('/');
  };
  const handleLeaveQueue = async () => {
    if (!activeQueue) return;
  
    try {
      await apiRequest(
        `/api/queues/${activeQueue.serviceId}/leave/${activeQueue.customerId}`,
        {
          method: 'DELETE',
        }
      );
  
      localStorage.removeItem('queuesmart_active_queue');
      setActiveQueue(null);
  
      alert('You have successfully left the queue.');
  
    } catch (err) {
      alert('Error leaving queue: ' + err.message);
    }
  };

  return (
    <div>
      <div>
        <h1>Customer Dashboard</h1>
        <p>Welcome back to UH Express Software Engineers! Check your status, history, or join a new queue below.</p>
        <Link to="/queue-status">Queue Status</Link>{' '}
        <Link to="/history">History</Link>{' '}
        <button onClick={handleLogout}>Log Out</button>
      </div>
  
      <div>
        <h2>Notifications</h2>
        {notificationError ? (
          <p>{notificationError}</p>
        ) : notifications.length === 0 ? (
          <p>You have no notifications</p>
        ) : (
          notifications.slice(0, 3).map((note) => (
            <div key={note.id} className="service-card">
              <p>{note.message}</p>
            </div>
          ))
        )}
      </div>

      <div>
        <h2>Active Queue</h2>
        {activeQueue ? ( 
          <div className="service-card"> 
          <h3>{activeQueue.serviceName}</h3>
          <p>Postion: #{activeQueue.position}</p>
          <p>Estimate Wait: {activeQueue.waitTime}</p>
          <Link to="/queue-status">View Queue Status</Link>
          <button onClick={handleLeaveQueue}>Leave Queue</button>
          </div>
        ) : (
          <div> 
            <p>You are not currently in a queue</p>
            <Link to="/join-queue">Join Queue</Link>
          </div>
        )}

      
      </div>

      <div>
        <h2>Active Services Summary</h2>
        <p>
          UH Express Software Engineers currently offers express oil
          packages, and complete multi-point inspections.
        </p>
        <Link to="/join-queue">View All Available Services →</Link>
      </div>
    </div>
  );
}