import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import PageLoader from "@/components/layout/PageLoader";

/**
 * Hides staff-only screens from everyone else. This is a UX guard only: the API checks
 * the token and role on every request, so nothing here is relied on for security.
 */
const ProtectedRoute = ({ children, staffOnly = false }: { children: ReactNode; staffOnly?: boolean }) => {
  const { isAuthenticated, isStaff, isRestoring } = useAuth();
  const location = useLocation();

  if (isRestoring) return <PageLoader />;
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (staffOnly && !isStaff) return <Navigate to="/account" replace />;
  return <>{children}</>;
};

export default ProtectedRoute;
