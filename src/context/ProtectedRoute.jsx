import { Navigate } from 'react-router-dom';
import { UserAuth } from './AuthContext';

const ProtectedRoute = ({ children }) => {
  const { userData, loading } = UserAuth();

  if (loading) {
    // Show a loading indicator while user data is being initialized
    return <div>Loading...</div>;
  }

  if (!userData) {
    // Not logged in, redirect to login page
    return <Navigate to="/" />;
  }

  // Authorized, render children
  return children;
};

export default ProtectedRoute;
